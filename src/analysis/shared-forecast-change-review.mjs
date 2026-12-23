// D9-C7: compare revisions of the same declared forecast series, not rolling targets.
// No importance threshold, actual notice, forecast verification or inferred cause.
import {readForecastReview} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
// Only common dates strictly after both records can describe a forward revision.
function revisionPath(a,b){
 const cutoff=new Date(instant(b.recordedAt)).toISOString().slice(0,10);
 const old=new Map(a.points.filter(p=>p.date>cutoff).map(p=>[p.date,p.value]));
 const current=b.points.filter(p=>p.date>cutoff);
 const result={cutoff,common:0,changed:0,flips:0,previousOnly:0,currentOnly:0,largest:null};
 for(const p of current){
  if(!old.has(p.date))continue;
  result.common++;
  const previous=old.get(p.date),delta=p.value-previous;
  if(!delta)continue;
  result.changed++;
  if(Math.sign(previous-b.baseClose)*Math.sign(p.value-b.baseClose)<0)result.flips++;
  if(!result.largest||Math.abs(delta)>Math.abs(result.largest.delta)){
   result.largest={date:p.date,previous,current:p.value,delta,deltaPctPoints:100*delta/b.baseClose};
  }
 }
 result.previousOnly=old.size-result.common;
 result.currentOnly=current.length-result.common;
 return result;
}
// Notes accompany, but never rewrite, the canonical forecast packet.
function declaredNotes(notes,data,cutoff){
 req(Array.isArray(notes)&&notes.length<=2000,'변경 설명 목록 확인');
 const revisions=new Map(data.series.flatMap(series=>series.slice(1).map(x=>[x.seriesId+'|'+x.version,x])));
 const result=new Map();
 for(const n of notes){
  const fields=['seriesId','version','recordedAt','inputHash','notedAt','importance','reason'];
  req(n&&typeof n==='object'&&Object.keys(n).length===fields.length&&fields.every(k=>Object.hasOwn(n,k))
   &&typeof n.seriesId==='string'&&Number.isInteger(n.version),'변경 설명 형식 확인');
  const key=n.seriesId+'|'+n.version,b=revisions.get(key);
  req(b&&n.inputHash===b.inputHash&&instant(n.recordedAt)===instant(b.recordedAt),'변경 판본 불일치');
  const t=instant(n.notedAt);
  req(t!==null&&t>=instant(b.recordedAt)&&['important','routine'].includes(n.importance)
   &&typeof n.reason==='string'&&n.reason.trim()&&n.reason.length<=500,'변경 근거와 작성 시각 확인');
  if(t>cutoff)continue;
  req(!result.has(key),'동일 판본 변경 설명 중복');
  result.set(key,n);
 }
 return result;
}
export function reviewForecastChanges(packet,{asOf,consent=false,days=7,limit=30}={}){
 req(instant(asOf)!==null&&[7,30,90].includes(days)&&Number.isInteger(limit)&&limit>=1&&limit<=100,'전망 변경 검토 조건 오류');
 const wrapped=packet?.format==='INVESTLAB_CHANGE_REVIEW_LOCAL_V1';
 if(wrapped)req(Object.keys(packet).length===3&&Object.hasOwn(packet,'forecast')&&Object.hasOwn(packet,'notes'),'설명 파일 확인');
 const data=readForecastReview(wrapped?packet.forecast:packet,{asOf,consent}),cutoff=instant(asOf),start=cutoff-days*86400000,rows=[],excluded=[];
 const notes=declaredNotes(wrapped?packet.notes:[],data,cutoff);
 for(const series of data.series)for(let i=1;i<series.length;i++){
  const a=series[i-1],b=series[i],at=instant(b.recordedAt);
  if(at<start||at>cutoff)continue;
  const key=b.seriesId+'|'+b.version;
  if(b.mode!=='declared-issued'||[a,b].some(x=>new Date(instant(x.recordedAt)).toISOString().slice(0,10)>=x.targetDate||new Date(instant(x.issuedAt)).toISOString().slice(0,10)>=x.points[0].date||new Date(instant(x.recordedAt)).toISOString().slice(0,10)>=x.points[0].date)){
   excluded.push({key,reason:b.mode!=='declared-issued'?'simulation':'late-record'});continue;
  }
  const note=notes.get(key);
  const old=a.points.at(-1).value,current=b.points.at(-1).value;
  rows.push({path:revisionPath(a,b),key,ticker:b.ticker,seriesId:b.seriesId,modelId:b.modelId,baseDate:b.baseDate,baseClose:b.baseClose,targetDate:b.targetDate,previousVersion:a.version,version:b.version,previousModelVersion:a.modelVersion,modelVersion:b.modelVersion,previousIssuedAt:a.issuedAt,issuedAt:b.issuedAt,previousRecordedAt:a.recordedAt,recordedAt:b.recordedAt,previousTarget:old,currentTarget:current,changePoints:current-old,changeReturnPctPoints:100*(current-old)/b.baseClose,modelConfigurationChanged:a.modelVersion!==b.modelVersion||a.parametersHash!==b.parametersHash,inputHashChanged:a.inputHash!==b.inputHash,changeReason:note?.reason.trim()??null,importance:note?.importance??null,notedAt:note?.notedAt??null,sourceVerified:false,actualNoticeEligible:false});
 }
 rows.sort((a,b)=>Number(b.importance==='important')-Number(a.importance==='important')||instant(b.recordedAt)-instant(a.recordedAt)||a.key.localeCompare(b.key));
 return {asOf,days,importantCount:rows.filter(r=>r.importance==='important').length,rows:rows.slice(0,limit),total:rows.length,omittedCount:Math.max(0,rows.length-limit),excluded,actualAlertsEnabled:false,popupEligible:false,modelEligible:false,notices:[]};
}
