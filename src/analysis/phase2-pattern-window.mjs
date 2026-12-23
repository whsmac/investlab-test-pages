import {boundedSessions,scheduledDay} from './phase2-bounded-sessions.mjs';
import {frozenPathEpisodes} from './phase2-pattern-tracking.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {readInstitutionPacket,inspectInstitutionStatements} from './phase2-institution-outlook.mjs';
import {readEventRiskPacket} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
// D3 interactive range contract. Observed sessions, not calendar approximations.
export const PATTERN_PERIODS=Object.freeze([5,10,20,60,120,240]);
export const PATTERN_CASE_COUNTS=Object.freeze([3,5,10,20]);
export const PATTERN_COLORS=Object.freeze(['#e9b66e','#61d7a8','#c5a2f5','#f38b9e','#79d8ec','#f2d383','#a5b5d0','#ff9d76','#9bcf65','#b6a0ef','#df8cb6','#7ec5a9','#dfc3a1','#8fb1eb','#d1a8e5','#c6cc8a','#f3b5a1','#83c9d4','#b5c7a1','#ddb3dc']);
const req=(x,m)=>{if(!x)throw Error(m);};
export function patternWindow(rows,{endIndex=rows.length-1,length=20}={}){
 req(Array.isArray(rows)&&Number.isInteger(length)&&length>=3&&length<=240&&Number.isInteger(endIndex)&&endIndex>=length-1&&endIndex<rows.length,'관측 구간 오류 (3~240 관측 거래일)');
 return {startIndex:endIndex-length+1,endIndex,length,start:rows[endIndex-length+1].date,end:rows[endIndex].date,latest:endIndex===rows.length-1};
}
export function patternPeriod(rows,endIndex,length){
 req(PATTERN_PERIODS.includes(length),'기간 선택 오류');
 req(endIndex>=length-1,'적용된 종료일까지 관측일이 부족합니다.');
 return patternWindow(rows,{endIndex,length});
}
export function patternDayLabel(date){
 if(!calendarDay(date))return '';
 return {outside:'예정표 범위 밖',weekend:'주말',closed:'휴장 예정일',early:'조기 종료일',scheduled:'거래 예정일'}[scheduledDay(date)]??'';
}
// Describe only the selected input span. Never round dates or fill prices.
export function patternSessionCoverage(rows,range){
 const {start,end,startIndex,endIndex}=range;
 req(calendarDay(start)&&calendarDay(end)&&start<=end&&rows[startIndex]?.date===start&&rows[endIndex]?.date===end,'적용 구간과 관측일 불일치');
 const first=start<boundedSessions.from?boundedSessions.from:start;
 const last=end>boundedSessions.to?boundedSessions.to:end;
 if(first>last)return null;
 const supplied=new Set(rows.slice(startIndex,endIndex+1).map(r=>r.date));
 const missing=[],conflicts=[];
 let expected=0;
 for(let t=Date.parse(first);t<=Date.parse(last);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  if(['closed','weekend'].includes(scheduledDay(date))){
   if(supplied.has(date))conflicts.push(date);
  }else{
   expected++;
   if(!supplied.has(date))missing.push(date);
  }
 }
 return {first,last,partial:first!==start||last!==end,expected,missing,conflicts,calendarVerified:false};
}
export function patternWindowByDates(rows,start,end){
 req(calendarDay(start)&&calendarDay(end),'시작일과 종료일을 정확히 입력하세요.');
 req(start<=end,'종료일이 시작일보다 빠릅니다.');
 const exact=(date,label)=>{
  const i=rows.findIndex(r=>r.date>=date);
  if(i>=0&&rows[i].date===date)return i;
  const before=i<0?rows.at(-1):rows[i-1],after=rows[i];
  const nearby=[before?.date,after?.date].filter(Boolean);
  throw Error(label+' '+date+'에 관측값이 없습니다.'+(nearby.length?' 가까운 관측일 '+nearby.join(' / '):''));
 };
 const a=exact(start,'시작일'),b=exact(end,'종료일');
 return patternWindow(rows,{endIndex:b,length:b-a+1});
}
export function patternSearchFrom(end,years){
 req([5,10,20,40].includes(years),'검색 기간 오류');
 const d=new Date(end+'T00:00:00Z');req(Number.isFinite(+d),'기준일 오류');const month=d.getUTCMonth(),date=d.getUTCDate();d.setUTCDate(1);d.setUTCFullYear(d.getUTCFullYear()-years);const last=new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate();d.setUTCDate(Math.min(date,last));
 return [d.toISOString().slice(0,10),'2000-01-01'].sort().at(-1);
}
export function revealPatternOutcome(rows,result){
 req(result?.queryEnd&&Number.isInteger(result.horizon)&&result.horizon>0&&result.matches?.every(m=>m.outcomeEnd<result.queryStart),'완료된 과거 연구 필요');
 const i=rows.findIndex(r=>r.date===result.queryEnd);req(i>=0,'기준일 미확보');
 const after=rows.slice(i+1,i+1+result.horizon);
 if(after.length!==result.horizon||after.some((r,j)=>!Number.isFinite(r.close)||r.close<=0||Date.parse(r.date)-Date.parse(j?after[j-1].date:rows[i].date)>7*86400000))return null;
 const base=rows[i].close;req(Number.isFinite(base)&&base>0,'기준 종가 오류');
 return [{date:rows[i].date,actual:0},...after.map(r=>({date:r.date,actual:100*(r.close/base-1)}))];
}
export function overlayBounds(rows,series){
 const nums=rows.flatMap(r=>series.map(s=>r[s.key])).filter(Number.isFinite);
 if(!nums.length)return null;const lo=Math.min(...nums),hi=Math.max(...nums),pad=Math.max((hi-lo)*.05,.1);return [lo-pad,hi+pad];
}

// Boundary interaction uses observed indices and never moves the opposite boundary.
export function resizePatternWindow(rows,range,edge,index){
 req(range&&['start','end'].includes(edge)&&Number.isInteger(index),'분석 경계 오류');
 const original=patternWindow(rows,{endIndex:range.endIndex,length:range.length});req(original.start===range.start&&original.end===range.end,'현재 구간 불일치');
 const a=edge==='start'?Math.max(0,original.endIndex-239,Math.min(original.endIndex-2,index)):original.startIndex;
 const b=edge==='end'?Math.min(rows.length-1,original.startIndex+239,Math.max(original.startIndex+2,index)):original.endIndex;
 return patternWindow(rows,{endIndex:b,length:b-a+1});
}

// Residual 89: descriptive observed calendar boundaries, never institutional intent or verified exchange sessions.
const calendarDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const gapDays=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const calendarMean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const calendarMedian=a=>{if(!a.length)return null;const s=[...a].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
export function reviewPatternCalendar(rows,{ticker,start,end,searchFrom}={}){
 req(['NDX','SPX'].includes(ticker)&&[start,end,searchFrom].every(calendarDay)&&searchFrom>='2000-01-01'&&searchFrom<=start&&start<=end&&Array.isArray(rows)&&rows.length<=12000,'경영주기 연구 기준 오류');
 const history=rows.filter(r=>r.date<=end);
 let prev='';for(const r of history){req(calendarDay(r.date)&&r.date>prev&&Number.isFinite(r.close)&&r.close>0,'관측 날짜/종가 오류');prev=r.date;}
 req(history.some(r=>r.date===start)&&history.at(-1)?.date===end,'선택 구간 자료 미확보');
 const groups=[['month-start','월초'],['month-end','월말'],['quarter-end','분기말'],['year-end','연말']];
 const classify=(input,from,to)=>{
  const a=[];let excluded=0;
  for(let i=0;i<input.length;i++){
   const r=input[i];if(r.date<from||r.date>to)continue;
   const p=input[i-1],n=input[i+1];
   // Need both neighboring observations in this as-of slice; no future row used to confirm period end.
   if(!p||!n||gapDays(p.date,r.date)>7||gapDays(r.date,n.date)>7){excluded++;continue;}
   const m=r.date.slice(0,7),mo=Number(r.date.slice(5,7)),flags=[];
   const monthIndex=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7));
   if(monthIndex(m)-monthIndex(p.date)===1)flags.push('month-start');
   if(monthIndex(n.date)-monthIndex(m)===1){flags.push('month-end');if(mo%3===0)flags.push('quarter-end');if(mo===12)flags.push('year-end');}
   const ret=100*(r.close/p.close-1);if(!Number.isFinite(ret)){excluded++;continue;}
   a.push({date:r.date,returnPct:ret,flags});
  }
  return {a,excluded};
 };
 // Reference data stops strictly before current window, including boundary confirmation.
 // A reference return must not consume a closing price before the selected research floor.
 const past=history.filter(r=>r.date>=searchFrom&&r.date<start),ref=classify(past,searchFrom,start),cur=classify(history.filter(r=>r.date>=searchFrom),start,end);
 const ordinary=ref.a.filter(x=>!x.flags.length),stats=a=>({count:a.length,meanPct:calendarMean(a.map(x=>x.returnPct)),medianPct:calendarMedian(a.map(x=>x.returnPct)),upCount:a.filter(x=>x.returnPct>0).length});
 const base=stats(ordinary);
 return {ticker,start,end,searchFrom,periods:completedPeriods(history.filter(r=>r.date>=searchFrom)),referenceEnd:past.at(-1)?.date??null,referenceCount:ref.a.length,referenceExcluded:ref.excluded,currentCount:cur.a.length,currentExcluded:cur.excluded,ordinary:base,groups:groups.map(([id,label])=>{const s=stats(ref.a.filter(x=>x.flags.includes(id))),c=stats(cur.a.filter(x=>x.flags.includes(id)));return {id,label,reference:s,current:c,medianDifferencePctPoints:s.count>=10&&base.count>=10?s.medianPct-base.medianPct:null};}),currentBoundaries:cur.a.filter(x=>x.flags.length),overlappingGroups:true,calendarVerified:false,firstAvailableVerified:false,institutionalIntentVerified:false,causality:null,modelEligible:false};
}

// Residual 90: contextual evidence linked to one selected historical match and current window.
// Date-only price data cannot establish intraday availability: cutoffs are UTC day start.
export const PATTERN_CONTEXT_FORMAT='INVESTLAB_PATTERN_CONTEXT_LOCAL_V1';
const exactContext=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
function validContextKeys(packet){
 const keys=['format','ticker','institution','availability','risk'];
 return exactContext(packet,keys)||exactContext(packet,[...keys,'publicPlans']);
}
function readPublicPlans(packet,byId){
 if(!Object.hasOwn(packet,'publicPlans'))return [];
 const text=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=1000;
 req(Array.isArray(packet.publicPlans)&&packet.publicPlans.length<=500,'공개 투자계획 목록 확인');
 const seen=new Set();
 return packet.publicPlans.map(p=>{
  req(exactContext(p,['statementId','groupId','ticker','plan','sourceUrl','publishedAt','availableAt']),'공개 투자계획 형식 확인');
  const record=byId.get(p.statementId);
  const pub=parseResearchInstant(p.publishedAt),available=parseResearchInstant(p.availableAt);
  let url;
  if(text(p.sourceUrl))try{url=new URL(p.sourceUrl);}catch{}
  req(record&&record.groupId===p.groupId&&p.ticker===record.ticker&&!seen.has(p.statementId)&&
   text(p.plan)&&url?.protocol==='https:'&&!url.username&&!url.password&&
   pub!==null&&pub>=Date.UTC(2000,0,1)&&available!==null&&available>=pub,'공개 투자계획의 기관·지수·출처·공개시각 확인');
  seen.add(p.statementId);
  return {...p};
 });
}
export function reviewPatternContext(packet,result,{ticker,caseIndex=0,asOf,consent=false}={}){
 req(consent===true&&parseResearchInstant(asOf)!==null&&['NDX','SPX'].includes(ticker)&&validContextKeys(packet)&&packet.format===PATTERN_CONTEXT_FORMAT&&packet.ticker===ticker,'패턴 연구자료 및 이용조건 확인');
 req(result&&calendarDay(result.queryStart)&&calendarDay(result.queryEnd)&&result.queryStart<=result.queryEnd&&Date.parse(result.queryEnd+'T00:00:00Z')<=parseResearchInstant(asOf)&&Array.isArray(result.matches)&&Number.isInteger(caseIndex)&&caseIndex>=0&&caseIndex<result.matches.length,'분석 및 선택 사례 확인');
 const c=result.matches[caseIndex];
 req([c.start,c.end,c.outcomeEnd].every(calendarDay)&&c.start<=c.end&&c.end<c.outcomeEnd&&c.outcomeEnd<result.queryStart,'과거 사례 및 후속 기간 분리 오류');
 const roles=[['historical-start',c.start],['historical-end',c.end],['historical-followup',c.outcomeEnd],['current-start',result.queryStart],['current-end',result.queryEnd]];
 const snapshots=patternContextSnapshots(packet,ticker,roles);
 // Pair matching endpoints only. Historical follow-up is retrospective.
 const aligned=[compareContext(snapshots[0],snapshots[3]),compareContext(snapshots[1],snapshots[4])];
 return {ticker,caseIndex,snapshots,aligned,comparisons:[compareContext(snapshots[0],snapshots[1]),compareContext(snapshots[1],snapshots[2]),compareContext(snapshots[3],snapshots[4])],sourceVerified:false,calendarVerified:false,causality:null,actualDeviationVerified:false,modelEligible:false};
}

function patternContextSnapshots(packet,ticker,roles){
 const statements=readInstitutionPacket(packet.institution,{consent:true}),risk=readEventRiskPacket(packet.risk,{consent:true});
 req(statements.every(r=>r.ticker===ticker)&&Array.isArray(packet.availability)&&packet.availability.length===statements.length,'동일 지수 기관자료 가용시점 필요');
 const byId=new Map(statements.map(r=>[r.id,r])),available=new Map();
 for(const v of packet.availability){req(exactContext(v,['id','availableAt','evidenceRef'])&&byId.has(v.id)&&!available.has(v.id)&&typeof v.evidenceRef==='string'&&v.evidenceRef.trim().length>0&&v.evidenceRef.length<=500&&parseResearchInstant(v.availableAt)!==null&&parseResearchInstant(v.availableAt)>=parseResearchInstant(byId.get(v.id).publishedAt),'기관자료 가용시점/근거 오류');available.set(v.id,v);}
 const plans=readPublicPlans(packet,byId);
 const checkpoints=[...new Set(roles.map(x=>x[1]))].sort().map(d=>({label:d,asOf:d+'T00:00:00Z'}));
 const t=buildRiskTimeline(risk.records,{bindings:risk.bindings,checkpoints}),snapshots=roles.map(([role,date])=>{
  const asOf=date+'T00:00:00Z',cutoff=parseResearchInstant(asOf),s=t.snapshots.find(x=>x.label===date);
  const rows=statements.filter(r=>parseResearchInstant(available.get(r.id).availableAt)<=cutoff);
  const latest=['index_points','return_pct','qualitative'].flatMap(unit=>inspectInstitutionStatements(rows,{asOf,ticker,unit}).latest).map(x=>({...x,availability:available.get(x.record.id)}));
  const linkedPlans=plans.filter(p=>parseResearchInstant(p.availableAt)<=cutoff&&
   parseResearchInstant(available.get(p.statementId).availableAt)<=cutoff).map(p=>{
    const statement=byId.get(p.statementId);
    const match=latest.find(x=>x.currentStatementIds.includes(p.statementId));
    return {...p,institution:statement.institution,reportUrl:statement.sourceUrl,reportPublishedAt:statement.publishedAt,
     reportAvailableAt:available.get(p.statementId).availableAt,
     status:!match?'historical':match.currentStatementIds.length>1?'conflict':'current'};
   });
  return {role,date,asOf,statementCount:rows.length,latest,linkedPlans,domains:s.domains,indicators:s.indicators.map(i=>({id:i.id,domainId:i.domainId,label:i.label,status:i.status,sourceId:i.sourceId,unit:i.unit,value:i.status==='available-for-review'?i.latest.value:null,rawDirection:i.status==='available-for-review'?i.rawDirection:null,observationDate:i.latest?.observationDate??i.latestObservationDate??null,evidenceRef:i.latest?.evidenceRef??null,publishedAt:i.latest?.publishedAt??null,availableAt:i.latest?.availableAt??null,versionId:i.latest?.versionId??null,ageDays:i.ageDays??null}))};
 });
 return snapshots;
}
// Reusing one observation at several checkpoints does not establish a new move.
function compareContext(a,b){
 const other=new Map(b.indicators.map(v=>[v.id,v]));
 const indicators=a.indicators.map(x=>{
  const y=other.get(x.id);
  let basis;
  if(x.value===null||y.value===null)basis='missing';
  else if(x.sourceId!==y.sourceId||x.unit!==y.unit)basis='incompatible';
  else if(y.observationDate>x.observationDate)basis='new-observation';
  else if(y.observationDate<x.observationDate)basis='older-observation';
  else if(y.versionId!==x.versionId)basis='revision';
  else if(y.value!==x.value||y.evidenceRef!==x.evidenceRef)basis='conflict';
  else basis='reused';
  const delta=y.value-x.value;
  const change=basis==='new-observation'&&Number.isFinite(delta)?delta:null;
  const revision=basis==='revision'&&Number.isFinite(delta)?delta:null;
  return {id:x.id,domainId:x.domainId,label:x.label,from:x.value,to:y.value,basis,change,revision,unit:x.unit===y.unit?x.unit:null};
 });
 return {from:a.role,to:b.role,indicators};
}

 // Link only dated contextual evidence to an observed episode; do not infer a cause.
// These are review prompts, not causal scores. Domains can overlap across questions.
const episodeQuestions=[
 ['경제환경',['R02','R04','R06','R10','R14'],'금리·신용·고용 또는 달러 여건에 변화가 있었나요?'],
 ['기관 전략',['R09','R11'],'기관 발표와 포지션 변화를 구분하세요. 매매 의도는 미확인입니다.'],
 ['기업 실적',['R05','R07'],'기업 실적과 자산 평가 수준의 변화를 구분하세요. 고평가 지표만으로 실적 악화를 판단할 수 없습니다.'],
 ['유동성',['R01','R12','R13'],'통화량·은행 자금·단기 조달 여건이 달라졌나요?'],
 ['강제 청산',['R03','R08','R09','R11'],'변동성과 수급은 간접 자료입니다. 강제 청산 여부는 미확인입니다.'],
 ['돌발사건',['R15','R16'],'원자재·공급망·지정학 지표와 실제 사건 시각을 구분하세요.']
];
function episodeTopics(comparison){
 return episodeQuestions.map(([label,ids,question])=>{
  const items=comparison.indicators.filter(i=>ids.includes(i.domainId));
  return {label,question,domainIds:[...ids],available:items.filter(i=>i.to!==null).length,total:items.length,
   moved:items.filter(i=>i.basis==='new-observation'&&i.change!==null&&i.change!==0),
   revised:items.filter(i=>i.basis==='revision')};
 });
}
// Compare only distinct checkpoints. Later evidence never feeds the opening snapshot.
function checkpointChanges(a,b){
 const prev=new Map(a.indicators.map(i=>[i.id,i])),current=new Map(b.indicators.map(i=>[i.id,i]));
 const changes=compareContext(a,b).indicators.map(i=>{
  const x=prev.get(i.id),y=current.get(i.id);
  let kind=i.basis;
  if(kind==='missing')kind=x.value===null?(y.value===null?'absent':'gained'):'lost';
  return {...i,kind,previous:x,current:y};
 });
 const count=k=>changes.filter(i=>i.kind===k).length;
 return {from:a.date,to:b.date,releases:b.statementCount-a.statementCount,
  newCount:count('new-observation'),revised:count('revision'),reused:count('reused'),
  gained:count('gained'),lost:count('lost'),absent:count('absent'),
  domains:b.domains.map(d=>({id:d.id,label:d.label,items:changes.filter(i=>i.domainId===d.id)}))};
}
function episodeEvidence(snapshots){
 const [baseline,start,...rest]=snapshots;
 const dates=new Map();
 for(const s of rest){
  if(s.date===start.date)continue;
  if(!dates.has(s.date))dates.set(s.date,{snapshot:s,roles:[]});
  dates.get(s.date).roles.push(s.role);
 }
 const describe=(a,b,roles,previous=a)=>{
  const comparison=compareContext(a,b);
  const domains=b.domains.map(d=>{
   const items=comparison.indicators.filter(i=>i.domainId===d.id);
   const count=basis=>items.filter(i=>i.basis===basis).length;
   return {id:d.id,label:d.label,available:d.availableForReview,total:d.expected,
    newObservations:count('new-observation'),revisions:count('revision'),reused:count('reused'),
    newlyAvailable:items.filter(i=>i.from===null&&i.to!==null).length,
    missing:items.filter(i=>i.to===null).length,
    blocked:items.filter(i=>['incompatible','conflict','older-observation'].includes(i.basis)).length};
  });
  return {from:a.date,to:b.date,roles,domains,comparison,interval:checkpointChanges(previous,b),topics:episodeTopics(comparison),releases:b.statementCount-a.statementCount};
 };
 return {opening:describe(baseline,start,[start.role]),
  later:[...dates.values()].sort((a,b)=>a.snapshot.date.localeCompare(b.snapshot.date))
   .map(({snapshot,roles},i,list)=>describe(start,snapshot,roles,i?list[i-1].snapshot:start))};
}
export function reviewPatternEpisodeContext(packet,baseline,prices,{ticker,priceBasis,source,asOf,episodeIndex=0,consent=false}={}){
 req(consent===true&&['NDX','SPX'].includes(ticker)&&validContextKeys(packet)&&packet.format===PATTERN_CONTEXT_FORMAT&&packet.ticker===ticker,'패턴 연구자료 및 이용조건 확인');
 const review=frozenPathEpisodes(baseline,prices,{ticker,priceBasis,source,asOf});
 req(Number.isInteger(episodeIndex)&&episodeIndex>=0&&episodeIndex<review.episodes.length,'선택 가능한 이탈 구간 없음');
 const e=review.episodes[episodeIndex],roles=[['baseline',review.baselineEnd],['episode-start',e.start],['episode-maximum',e.maxExcursionDate],['episode-last-outside',e.lastOutsideDate]];
 if(e.nextObservedDate)roles.push(['next-observation',e.nextObservedDate]);
 req(roles.every(([,date])=>calendarDay(date)&&date<=asOf),'관측 기준일 초과');
 const snapshots=patternContextSnapshots(packet,ticker,roles),first=snapshots[0];
 return {ticker,asOf,episodeIndex,episode:e,snapshots,evidence:episodeEvidence(snapshots),comparisons:snapshots.slice(1).map(s=>compareContext(first,s)),sourceVerified:false,calendarVerified:false,causality:null,actualDeviationVerified:false,modelEligible:false,alertEnabled:false};
}

// Closing-to-closing periods require the preceding close and a subsequent
// observation in the next period. A missing boundary never becomes a flat return.
function completedPeriods(rows){
 return [['월',7],['분기',0],['연',4]].map(([label,size])=>{
  const key=d=>size?d.slice(0,size):d.slice(0,4)+' Q'+Math.ceil(Number(d.slice(5,7))/3);
  const periods=[];
  let first=0,broken=false;
  for(let i=1;i<rows.length;i++){
   const prior=rows[i-1],next=rows[i],gap=gapDays(prior.date,next.date)>7;
   if(key(prior.date)===key(next.date)){broken||=gap;continue;}
   if(first>0&&!broken&&!gap){
    const base=rows[first-1],returnPct=100*(prior.close/base.close-1);
    if(Number.isFinite(returnPct))periods.push({period:key(prior.date),base:base.date,end:prior.date,confirmed:next.date,returnPct});
   }
   first=i;broken=gap;
  }
  return {label,periods,medianPct:calendarMedian(periods.map(p=>p.returnPct)),upCount:periods.filter(p=>p.returnPct>0).length};
 });
}

// Require an already selected, disjoint past sample. Called only on explicit reveal.
export function reviewOutcomeRepeat(result,actual){
 if(!actual||!result?.matches?.length)return null;
 const n=result.horizon;
 req(Number.isInteger(n)&&n>0&&actual.length===n+1&&actual[0].date===result.queryEnd&&actual[0].actual===0,'후속 경로 기준 오류');
 let finish='';
 const matches=[...result.matches].sort((a,b)=>a.start.localeCompare(b.start));
 for(const m of matches){
  req(m.start>finish&&m.start<=m.end&&m.end<m.outcomeEnd&&m.outcomeEnd<result.queryStart&&m.futurePathPct.length===n&&m.futurePathPct.every(Number.isFinite),'사례 기간 중복 또는 미완료');
  finish=m.outcomeEnd;
 }
 let peak=100,drawdown=0;
 const steps=[];
 for(let i=1;i<=n;i++){
  const {date,actual:value}=actual[i],gap=gapDays(actual[i-1].date,date);
  req(calendarDay(date)&&gap>0&&gap<=7&&Number.isFinite(value)&&value> -100,'후속 관측 공백');
  peak=Math.max(peak,100+value);
  drawdown=Math.min(drawdown,100*((100+value)/peak-1));
  if(i!==n&&![1,3,5,10,20,40,60].includes(i))continue;
  const past=matches.map(m=>m.futurePathPct[i-1]);
  const same=past.filter(v=>Math.sign(v)===Math.sign(value)).length;
  const medianPct=past.length>=3?calendarMedian(past):null;
  steps.push({offset:i,date,value,drawdown,same,medianPct,difference:medianPct===null?null:value-medianPct});
 }
 return {count:matches.length,steps,descriptiveOnly:true,modelEligible:false};
}

// Summarize incremental observations, not cumulative comparisons to the opening.
// A shared indicator can answer several questions but only counts once per interval.
export function episodeChangeLedger(evidence){
 return [evidence.opening,...evidence.later].map((point,index)=>{
  const {interval}=point,rows=[];
  for(const domain of interval.domains)for(const i of domain.items){
   if(i.kind==='absent'||i.kind==='reused')continue;
   const status=i.kind==='new-observation'?
    (i.change===null?'blocked':i.change===0?'flat':'moved'):
    ['gained','lost','revision'].includes(i.kind)?i.kind:'blocked';
   const questions=point.topics.filter(t=>t.domainIds.includes(domain.id)).map(t=>t.label);
   rows.push({id:i.id,label:i.label,domain:domain.id,questions,status,delta:i.change,unit:i.unit});
  }
  const moved=rows.filter(i=>i.status==='moved');
  return {phase:index?'later':'opening',from:interval.from,to:interval.to,releases:interval.releases,rows,
   moved:moved.length,domains:[...new Set(moved.map(i=>i.domain))],
   revised:interval.revised,gained:interval.gained,lost:interval.lost};
 });
}
