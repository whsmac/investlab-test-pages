// Local policy-hike event research; declared anchor mapping, not an official calendar or exhaustive FOMC list.
import {splitEventRows} from './phase2-event-discovery.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(r,k)=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===k.length&&k.every(x=>Object.hasOwn(r,x));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const str=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=500;
const pct=(x,y)=>100*(x/y-1);
const ny=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(t)).filter(p=>['year','month','day'].includes(p.type)).reduce((a,p)=>(a[p.type]=p.value,a),{});
const nyDay=t=>{const p=ny(t);return p.year+'-'+p.month+'-'+p.day;};
export const HIKE_HORIZONS=Object.freeze([5,10,20,60]);
export function readHikePacket(p,{consent=false}={}){
 req(consent===true&&exact(p,['format','events'])&&p.format==='INVESTLAB_POLICY_HIKE_LOCAL_V1'&&Array.isArray(p.events)&&p.events.length<=500,'자료 형식 및 이용조건 확인');
 const ids=new Set(),instants=new Set();
 return p.events.map(e=>{
  req(exact(e,['id','publishedAt','previousUpperPct','newUpperPct','sourceUrl','preCloseDate','firstAffectedDate'])&&str(e.id)&&!ids.has(e.id),'사건 식별 오류');
  const t=parseResearchInstant(e.publishedAt);req(t!==null&&!instants.has(t)&&nyDay(t)>='2000-01-01','발표시각 오류 또는 중복');
  req(Number.isFinite(e.previousUpperPct)&&Number.isFinite(e.newUpperPct)&&e.previousUpperPct>=0&&e.newUpperPct<=100&&e.newUpperPct>e.previousUpperPct,'금리 인상 값 오류');
  req(day(e.preCloseDate)&&day(e.firstAffectedDate)&&e.preCloseDate<e.firstAffectedDate&&e.preCloseDate<nyDay(t)&&e.firstAffectedDate>=nyDay(t),'관측일 매핑 오류');
  let u;try{u=new URL(e.sourceUrl);}catch{}req(str(e.sourceUrl)&&u?.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'원문 주소 오류');
  ids.add(e.id);instants.add(t);return {...e};
 }).sort((a,b)=>parseResearchInstant(a.publishedAt)-parseResearchInstant(b.publishedAt));
}
export function reviewHikeCases(packet,{consent=false,ticker,rows,asOf,thresholdPct=10,horizon=20}={}){
 const cutoff=parseResearchInstant(asOf);req(cutoff!==null&&['NDX','SPX'].includes(ticker)&&Number.isFinite(thresholdPct)&&thresholdPct>=1&&thresholdPct<=50&&HIKE_HORIZONS.includes(horizon),'연구 조건 오류');
 const events=readHikePacket(packet,{consent}),groups=splitEventRows(rows),today=nyDay(cutoff);
 const cases=events.map(e=>{
  const empty={...e,hikeBasisPoints:(e.newUpperPct-e.previousUpperPct)*100,status:'missing-anchor',windows:[],averages:[],path:[],overlap:false};
  if(parseResearchInstant(e.publishedAt)>cutoff)return {...empty,status:'future-publication'};
  const g=groups.find(x=>x.some(r=>r.date===e.preCloseDate)),i=g?.findIndex(r=>r.date===e.preCloseDate);
  if(!g||g[i+1]?.date!==e.firstAffectedDate||e.firstAffectedDate>=today)return empty;
  const base=g[i].close,pre=g.slice(0,i+1),windows=HIKE_HORIZONS.map(n=>{
   const preReturnPct=i>=n?pct(base,g[i-n].close):null;
   const priorPeak=i>=n?Math.max(...g.slice(i-n,i+1).map(r=>r.close)):null;
   if(!g[i+n]||g[i+n].date>=today)return {sessions:n,preReturnPct,prePeakDistancePct:priorPeak===null?null:pct(base,priorPeak),returnPct:null,minFromAnchorPct:null,maxDrawdownPct:null,endDate:null,status:'not-observed'};
   let peak=base,min=0,mdd=0;for(let j=i+1;j<=i+n;j++){const c=g[j].close;peak=Math.max(peak,c);min=Math.min(min,pct(c,base));mdd=Math.min(mdd,pct(c,peak));}
   const after=g.slice(i+1,i+n+1);
   const hit=after.findIndex(r=>pct(r.close,base)<=-thresholdPct+1e-9);
   const trough=after.reduce((a,r,k)=>r.close<after[a].close?k:a,0);
   const recovery=hit<0?-1:after.findIndex((r,k)=>k>trough&&r.close>=base);
   const point=k=>k<0?null:{date:after[k].date,session:k+1,returnPct:pct(after[k].close,base)};
   const pathReview={thresholdPct,firstHit:point(hit),lowest:point(trough),recovery:point(recovery),
    recoverySessions:recovery<0?null:recovery-trough,remainingSessions:n-trough-1};
   return {sessions:n,pathReview,preReturnPct,prePeakDistancePct:priorPeak===null?null:pct(base,priorPeak),returnPct:pct(g[i+n].close,base),minFromAnchorPct:min,maxDrawdownPct:mdd,endDate:g[i+n].date,status:'observed'};
  });
  const averages=[20,60,120,200,240].map(n=>({sessions:n,value:pre.length>=n?pre.slice(-n).reduce((s,r)=>s+r.close/n,0):null}));
  const w=windows.find(x=>x.sessions===horizon),status=w.status!=='observed'?'incomplete':w.minFromAnchorPct<=-thresholdPct+1e-9?'threshold-met':'threshold-not-met';
  const path=[];for(let j=Math.max(0,i-60);j<=Math.min(g.length-1,i+60);j++){if(g[j].date>=today)break;path.push({offset:j-i,date:g[j].date,returnPct:pct(g[j].close,base)});}
  return {...empty,base,windows,averages,path,status,endDate:w.endDate};
 });
 for(const a of cases)if(a.endDate)a.overlap=cases.some(b=>b!==a&&b.endDate&&a.preCloseDate<b.endDate&&b.preCloseDate<a.endDate);
 const counts={};for(const c of cases)counts[c.status]=(counts[c.status]??0)+1;
 // Group on New York announcement day, even when the first affected close is later.
 const periods=['2018년 4분기','2022년','그 밖의 기간'].map(label=>({
  label,met:0,controls:0,missing:0,incomplete:0,overlapping:0
 }));
 for(const c of cases){
  if(c.status==='future-publication')continue;
  const date=nyDay(parseResearchInstant(c.publishedAt));
  const group=periods[date>='2018-10-01'&&date<'2019-01-01'?0:date.startsWith('2022-')?1:2];
  if(c.status==='threshold-met')group.met++;
  else if(c.status==='threshold-not-met')group.controls++;
  else if(c.status==='missing-anchor')group.missing++;
  else group.incomplete++;
  if(c.overlap)group.overlapping++;
 }
 return {ticker,thresholdPct,horizon,cases,counts,periods,calendarVerified:false,sourceVerified:false,completeOfficialList:false,modelEligible:false,operationalAlert:false};
}

// Descriptive path comparison: no selection by future outcomes and no extrapolation.
export function compareHikePaths(review,{ids,elapsed=null,before=null}={}){
 req(review&&Array.isArray(review.cases)&&Array.isArray(ids)&&ids.length<=20&&new Set(ids).size===ids.length&&ids.every(id=>review.cases.some(c=>c.id===id)),'사례 선택 오류');
 req(elapsed===null||Number.isInteger(elapsed)&&elapsed>=0&&elapsed<=60,'동일 경과일 오류');
 req(before===null||day(before),'비교 기준일 오류');
 const limit=elapsed??review.horizon,paths=[],excluded=[];
 for(const c of review.cases.filter(c=>ids.includes(c.id))){
  const points=c.path.filter(p=>p.offset<=limit);
  const end=points.find(p=>p.offset===limit);
  if(before&&(!end||end.date>=before||nyDay(parseResearchInstant(c.publishedAt))>=before)){
   excluded.push(c.id);continue;
  }
  const hit=points.some(p=>p.offset>0&&p.returnPct<=-review.thresholdPct+1e-9);
  const status=!end||!limit?'incomplete':hit?'threshold-met':'threshold-not-met';
  paths.push({id:c.id,status,overlap:false,points,start:c.preCloseDate,end:end?.date??null});
 }
 // Compare only visible, selected intervals. The reference close is not a follow-up.
 for(const a of paths)if(a.end&&limit)a.overlap=paths.some(b=>b!==a&&b.end&&a.start<b.end&&b.start<a.end);
 const offsets=Array.from({length:60+(elapsed??review.horizon)+1},(_,i)=>i-60);
 const distribution=offsets.map(offset=>{const values=paths.map(c=>c.points.find(p=>p.offset===offset)?.returnPct).filter(Number.isFinite).sort((a,b)=>a-b);const n=values.length;return {offset,n,median:n>=3&&n===paths.length?(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2:null};});
 return {paths,excluded,distribution,elapsed,independentSample:false,modelEligible:false};
}

// 23-220: user-declared comparison anchor, not a verified policy event or current quote.
export function currentHikeComparisonPath(rows,{anchor,asOf,maxElapsed=60}={}){
 const cutoff=parseResearchInstant(asOf);req(cutoff!==null&&day(anchor)&&anchor>='2000-01-01'&&Number.isInteger(maxElapsed)&&maxElapsed>=0&&maxElapsed<=60,'현재 비교 기준일 오류');
 const today=nyDay(cutoff),prefix=rows.filter(r=>r.date<today);
 splitEventRows(rows);const g=splitEventRows(prefix).at(-1),latest=prefix.at(-1);
 req(g&&latest&&g.at(-1).date===latest.date,'현재 자료 마지막 관측 미확보');
 const i=g.findIndex(r=>r.date===anchor);req(i>=0,'현재 기준일은 마지막 연속 제공 관측 구간 내 실제 입력일이어야 합니다.');
 const actualElapsed=g.length-1-i,elapsed=Math.min(actualElapsed,maxElapsed),base=g[i].close;
 const points=g.slice(Math.max(0,i-60),i+elapsed+1).map((r,j)=>({offset:Math.max(0,i-60)+j-i,date:r.date,returnPct:pct(r.close,base)}));
 return {anchor,latest:latest.date,through:points.at(-1).date,actualElapsed,elapsed,points,calendarVerified:false,sourceVerified:false,policyEventVerified:false,modelEligible:false};
}
