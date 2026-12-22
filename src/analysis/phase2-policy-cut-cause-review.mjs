// Offline descriptive comparison of declared policy contexts. Not causal classification.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const tickers=['NDX','SPX'];
export const POLICY_CAUSES=Object.freeze({'hike-stop-price-stability':'금리 인상 종료 / 물가 안정','hike-stop-financial-stress':'금리 인상 종료 / 금융시장 불안','cut-soft-landing':'금리 인하 / 물가 안정 및 경기 연착륙','cut-recession':'금리 인하 / 급격한 경기침체','emergency-cut-crisis':'긴급 금리 인하 / 금융위기 발생','cut-expectation-retreat':'금리 인하 전망 후퇴 / 인플레이션 재상승'});
const cutKinds=['cut-soft-landing','cut-recession','emergency-cut-crisis'];
const roles={'labor-productivity':'index-points','core-inflation-yoy':'percent','unemployment-rate':'percent','high-yield-oas':'basis-points'};
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const range=x=>Array.isArray(x)&&x.length===2&&x.every(v=>Number.isInteger(v)&&v>=0&&v<=3000)&&x[0]<=x[1];
function source(s,c,official=false){let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'source URL');req(c==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org'&&(!official||u.hostname==='www.federalreserve.gov'&&u.pathname.startsWith('/newsevents/pressreleases/monetary')),'source declaration')}
function chronology(r,min=Date.UTC(1990,0,1)){const t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);req(t!==null&&t>=min&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');return {t,a}}
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function reviewPolicyCutCauses(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);req(consent===true&&cutoff!==null&&exact(p,['format','classification','design','events','evidence','sessions','prices'])&&p.format==='INVESTLAB_POLICY_CUT_CAUSE_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;req(exact(d,['horizonSessions','calendarId','indexProviders','seriesIds'])&&[5,10,20,60,120,240].includes(d.horizonSessions)&&tok(d.calendarId)&&exact(d.indexProviders,tickers)&&tickers.every(k=>tok(d.indexProviders[k]))&&exact(d.seriesIds,Object.keys(roles))&&Object.keys(roles).every(k=>tok(d.seriesIds[k]))&&new Set(Object.values(d.seriesIds)).size===4,'declared design');
 req(Array.isArray(p.events)&&p.events.length>=1&&p.events.length<=300&&Array.isArray(p.evidence)&&p.evidence.length<=1200&&Array.isArray(p.sessions)&&p.sessions.length<=30000&&Array.isArray(p.prices)&&p.prices.length<=120000,'bounded input');
 const ids=new Set(),times=new Set(),events=new Map(),evidence=new Map(),prices=new Map();
 for(const e of p.events){
  req(exact(e,['id','cause','productivityContext','publishedAt','availableAt','priorRangeBp','newRangeBp','sourceUrl','sourceVersion','rationalePublishedAt','rationaleAvailableAt','rationaleUrl'])&&tok(e.id)&&!ids.has(e.id)&&Object.hasOwn(POLICY_CAUSES,e.cause)&&tok(e.sourceVersion)&&[true,false,null].includes(e.productivityContext)&&(e.cause==='cut-soft-landing'||e.productivityContext===null),'event identity');
  const {t,a}=chronology(e);req(!times.has(t),'duplicate event time');times.add(t);ids.add(e.id);
  const actual=e.cause!=='cut-expectation-retreat',isCut=cutKinds.includes(e.cause);
  req(actual?range(e.priorRangeBp)&&range(e.newRangeBp)&&(isCut?e.newRangeBp.every((v,i)=>v<e.priorRangeBp[i]):e.newRangeBp.every((v,i)=>v===e.priorRangeBp[i])):e.priorRangeBp===null&&e.newRangeBp===null,'decision range versus forecast');
  source(e.sourceUrl,p.classification,actual);source(e.rationaleUrl,p.classification);
  const rt=instant(e.rationalePublishedAt),ra=e.rationaleAvailableAt===null?null:instant(e.rationaleAvailableAt);req(rt!==null&&(e.rationaleAvailableAt===null||ra!==null&&ra>=rt),'rationale chronology');events.set(e.id,{...e,t,a,rt,ra,isCut});
 }
 for(const e of p.evidence){
  req(exact(e,['eventId','role','seriesId','unit','prior','current','sourceUrl','sourceVersion'])&&events.has(e.eventId)&&Object.hasOwn(roles,e.role)&&e.seriesId===d.seriesIds[e.role]&&e.unit===roles[e.role]&&tok(e.sourceVersion),'evidence identity/unit');
  const key=e.eventId+':'+e.role;req(!evidence.has(key),'duplicate evidence role');source(e.sourceUrl,p.classification);
  function obs(o){req(exact(o,['date','value','publishedAt','availableAt'])&&day(o.date)&&(o.value===null||(e.role==='labor-productivity'?num(o.value,0.000001,1e9):e.role==='unemployment-rate'?num(o.value,0,100):e.role==='core-inflation-yoy'?num(o.value,-100,1000):num(o.value,0,30000))),'evidence observation');return {...o,...chronology(o,Date.parse(o.date+'T00:00:00Z'))}}
  const prior=obs(e.prior),current=obs(e.current);req(prior.date<current.date,'evidence observation order');evidence.set(key,{prior,current});
 }
 let last=-Infinity,lastDate='';const sessions=p.sessions.map(s=>{const t=instant(s.closeAt);req(exact(s,['date','closeAt'])&&day(s.date)&&t!==null&&s.date===new Date(t).toISOString().slice(0,10)&&t>last&&s.date>lastDate,'declared sessions');last=t;lastDate=s.date;return {...s,t}});
 const byDate=new Map(sessions.map(s=>[s.date,s]));
 for(const r of p.prices){
  req(exact(r,['id','ticker','providerId','date','basis','publishedAt','availableAt','close','sourceUrl','sourceVersion'])&&tok(r.id)&&!ids.has(r.id)&&tickers.includes(r.ticker)&&r.providerId===d.indexProviders[r.ticker]&&byDate.has(r.date)&&r.basis==='price-index-close'&&tok(r.sourceVersion)&&(r.close===null||num(r.close,0.000001,1e9)),'price identity/basis');
  const {t,a}=chronology(r,byDate.get(r.date).t);source(r.sourceUrl,p.classification);ids.add(r.id);const k=r.ticker+':'+r.date;if(!prices.has(k))prices.set(k,[]);prices.get(k).push({...r,t,a});
 }
 function close(ticker,s){const rows=(prices.get(ticker+':'+s.date)??[]).filter(r=>r.t<=cutoff&&r.a!==null&&r.a<=cutoff);if(!rows.length)return null;const latest=Math.max(...rows.map(r=>r.t)),top=rows.filter(r=>r.t===latest);return top.length===1?top[0].close:null}
 const audit=[...events.values()].sort((a,b)=>a.t-b.t).map(e=>{
  const row={eventId:null,cause:null,status:'pending',cohort:null,declaredContextOnly:true,evidence:[],indices:[],startDate:null,endDate:null,overlap:false};
  if(e.t>cutoff)return row;
  if(e.a===null||e.a>cutoff){row.status='event-unavailable';return row}
  row.eventId=e.id;
  // The event and its explanation have separate availability clocks.
  // Never backfill a later narrative into the event-time classification.
  if(e.ra!==null&&e.rt<=e.t&&e.ra<=e.t)row.cause=e.cause;
  if(!e.isCut){row.status='non-cut-context-only';return row}
  if(row.cause===null){row.status='rationale-unavailable-at-event';return row}
  row.cohort=e.cause==='cut-soft-landing'?(e.productivityContext===true?'productivity-soft-landing':e.productivityContext===false?'other-soft-landing':'soft-landing-unspecified'):e.cause;
  row.evidence=Object.keys(roles).map(role=>{const r=evidence.get(e.id+':'+role),ok=r&&[r.prior,r.current].every(x=>x.a!==null&&x.t<=e.t&&x.a<=e.t&&x.value!==null);return {role,unit:roles[role],status:ok?'included':r?'missing-or-late':'no-record',change:ok?r.current.value-r.prior.value:null}});
  const changes=Object.fromEntries(row.evidence.map(x=>[x.role,x.change]));
  row.completeEvidence=row.evidence.every(x=>x.status==='included');
  row.productivityStabilityPattern=row.completeEvidence?changes['labor-productivity']>0&&changes['core-inflation-yoy']<=0&&changes['unemployment-rate']<=0&&changes['high-yield-oas']<=0:null;
  row.employmentCreditStressPattern=row.completeEvidence?changes['unemployment-rate']>0&&changes['high-yield-oas']>0:null;
  row.evidencePattern=!row.completeEvidence?'incomplete':row.productivityStabilityPattern?'productivity-stability':
   row.employmentCreditStressPattern?'employment-credit-stress':'neither';
  // Only completed sessions are visible. An event after the last close is pending.
  const i=sessions.findLastIndex(s=>s.t<e.t),j=i+d.horizonSessions;
  if(i<0){row.status='missing-pre-event-close';return row}
  row.startDate=sessions[i].date;
  if(!sessions[j]||sessions[j].t>cutoff){row.status='outcome-pending-or-calendar-incomplete';return row}
  row.endDate=sessions[j].date;
  row.indices=tickers.map(ticker=>{
   const ss=sessions.slice(i,j+1),v=ss.map(s=>close(ticker,s)),missing=ss.filter((s,k)=>v[k]===null).map(s=>s.date);
   const x={ticker,missingDates:missing,status:missing.length?'incomplete':'included',missing,returnPct:null,maxDrawdownPct:null,troughDate:null,recoveryStatus:null,recoverySessionsFromTrough:null,recoveryDate:null,firstBelow:null,firstReturn:null,relapseDate:null,endedBelow:null};
   if(missing.length)return x;
   const base=v[0];let peak=base,mdd=0,trough=0;for(let k=1;k<v.length;k++){peak=Math.max(peak,v[k]);mdd=Math.min(mdd,100*(v[k]/peak-1));if(v[k]<v[trough])trough=k}
   x.returnPct=100*(v.at(-1)/base-1);x.maxDrawdownPct=mdd;x.troughDate=ss[trough].date;
   x.endedBelow=v.at(-1)<base;
   for(let k=1;k<v.length;k++){
    if(!x.firstBelow&&v[k]<base)x.firstBelow=ss[k].date;
    else if(x.firstBelow&&!x.firstReturn&&v[k]>=base)x.firstReturn=ss[k].date;
    else if(x.firstReturn&&!x.relapseDate&&v[k]<base)x.relapseDate=ss[k].date;
   }
   if(trough===0)x.recoveryStatus='no-below-anchor-close';else{const rec=v.findIndex((z,k)=>k>trough&&z>=base);x.recoveryStatus=rec<0?'not-recovered-in-window':'recovered';if(rec>=0){x.recoverySessionsFromTrough=rec-trough;x.recoveryDate=ss[rec].date}}return x;
  });
  row.status=row.indices.every(x=>x.status==='included')?'common-included':'index-input-incomplete';return row;
 });
 // Mark both members of any overlap; never silently pick the better outcome.
 const through=sessions.findLast(s=>s.t<=cutoff)?.date;
 for(let i=0;i<audit.length;i++)for(let j=i+1;j<audit.length;j++){
  const a=audit[i],b=audit[j];
  if(a.startDate&&b.startDate&&a.startDate<=(b.endDate??through)&&b.startDate<=(a.endDate??through)){
   a.overlap=b.overlap=true;
  }
 }
 const exclusions={};
 for(const row of audit){
  row.exclusion=row.status!=='common-included'?row.status:row.overlap?'overlap':null;
  if(row.exclusion)exclusions[row.exclusion]=(exclusions[row.exclusion]??0)+1;
  row.paired=null;
  if(row.exclusion)continue;
  const [ndx,spx]=row.indices;
  row.paired={returnGapPp:ndx.returnPct-spx.returnPct,drawdownGapPp:ndx.maxDrawdownPct-spx.maxDrawdownPct,
   oppositeSigns:ndx.returnPct*spx.returnPct<0};
 }
 // Keep declared causes unchanged. These are descriptive pre-event conditions,
 // never a reclassification based on later index performance.
 const common=audit.filter(r=>!r.exclusion);
 const cohorts=['productivity-soft-landing','other-soft-landing','soft-landing-unspecified','cut-recession','emergency-cut-crisis'];
 const summarize=rows=>cohorts.map(cohort=>{const a=rows.filter(r=>r.cohort===cohort);return {cohort,count:a.length,
  paired:{meanReturnGapPp:mean(a.map(r=>r.paired.returnGapPp)),meanDrawdownGapPp:mean(a.map(r=>r.paired.drawdownGapPp)),oppositeSigns:a.filter(r=>r.paired.oppositeSigns).length},
  completeEvidenceCount:a.filter(r=>r.completeEvidence).length,productivityStabilityCount:a.filter(r=>r.productivityStabilityPattern===true).length,employmentCreditStressCount:a.filter(r=>r.employmentCreditStressPattern===true).length,indices:tickers.map(ticker=>{const xs=a.map(r=>r.indices.find(x=>x.ticker===ticker)),rec=xs.filter(x=>x.recoveryStatus==='recovered');return {ticker,count:xs.length,meanReturnPct:mean(xs.map(x=>x.returnPct)),meanMaxDrawdownPct:mean(xs.map(x=>x.maxDrawdownPct)),noBelowAnchorCount:xs.filter(x=>x.recoveryStatus==='no-below-anchor-close').length,recoveredCount:rec.length,notRecoveredCount:xs.filter(x=>x.recoveryStatus==='not-recovered-in-window').length,meanRecoverySessionsFromTrough:mean(rec.map(x=>x.recoverySessionsFromTrough))}})}});
 const byEvidence=[];
 for(const pattern of ['productivity-stability','employment-credit-stress','neither','incomplete']){
  const subset=common.filter(r=>r.evidencePattern===pattern);
  for(const group of summarize(subset)){
   if(!group.count)continue;
   const ids=subset.filter(r=>r.cohort===group.cohort).map(r=>r.eventId);
   byEvidence.push({...group,pattern,ids});
  }
 }
 return {byEvidence,exclusions,format:'INVESTLAB_POLICY_CUT_CAUSE_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,taxonomy:{...POLICY_CAUSES},horizonSessions:d.horizonSessions,plannedCount:audit.length,commonCount:common.length,overlapExcludedCount:audit.filter(x=>x.status==='common-included'&&x.overlap).length,coverage:Object.fromEntries([...new Set(audit.map(r=>r.status))].map(s=>[s,audit.filter(r=>r.status===s).length])),cohorts:summarize(common),completeEvidenceCohorts:summarize(common.filter(r=>r.completeEvidence)),audit,holdNotConfirmedCycleEnd:true,forecastRetreatNotDecision:true,classificationIsDeclaredNotInferred:true,patternNotCausalProof:true,recoveryMeasuredFromFullWindowTrough:true,sourceIdentityVerified:false,firstAvailableVerified:false,calendarVerified:false,empiricalValidityVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}
