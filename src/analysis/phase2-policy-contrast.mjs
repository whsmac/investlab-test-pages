import {LONG_HORIZONS,scenarioTargetDate} from './phase2-scenario-calendar.mjs';
// Descriptive comparison only; 2018/2022 are calendar cohorts, not regime labels.
import {currentHikeComparisonPath} from './phase2-rate-hike-study.mjs';
import {splitEventRows} from './phase2-event-discovery.mjs';
import {readEventRiskPacket} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,80}$/.test(s);
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&instant(s+'T00:00:00Z')!==null;
// formatToParts ordering differs by environment; explicitly address parts.
function nyDate(t){const f=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return f.year+'-'+f.month+'-'+f.day;}
export const CONTRAST_INDICATORS=Object.freeze(['I06','I07','I09','I02','I10','I13','I16','I18','I20','I21']);
export const POLICY_PATHS=Object.freeze([
 Object.freeze({id:'tightening',label:'긴축 지속 가설',condition:'정책 제약 지속·신용 및 경기 압박',counter:'물가 완화·정책 완화 또는 신용 안정'}),
 Object.freeze({id:'easing',label:'완화·회복 가설',condition:'정책 제약 완화와 경기·신용 안정',counter:'물가 재가속·신용 악화 또는 반등 실패'}),
 Object.freeze({id:'mixed',label:'혼합·기타 가설',condition:'정책과 가격·경기 지표가 엇갈림',counter:'여러 독립 근거가 같은 방향으로 지속'})
]);
export const POLICY_REFERENCE_FORMAT='INVESTLAB_POLICY_CONTRAST_REFERENCE_LOCAL_V1';
export function readPolicyReference(p,{asOf,consent=false}={}){
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','researchId','dataVersion','ticker','baseDate','cutoff','caseIds'])&&p.format===POLICY_REFERENCE_FORMAT&&token(p.researchId)&&token(p.dataVersion)&&['NDX','SPX'].includes(p.ticker)&&day(p.baseDate)&&instant(p.cutoff)!==null&&instant(p.cutoff)<=instant(asOf)&&p.baseDate<nyDate(instant(p.cutoff)),'연구 참조 조건 오류');
 req(Array.isArray(p.caseIds)&&p.caseIds.length>=1&&p.caseIds.length<=20&&new Set(p.caseIds).size===p.caseIds.length&&p.caseIds.every(token),'사례 ID 조건 오류');
 return {...p,caseIds:[...p.caseIds]};
}
export function matchPolicyReference(p,{asOf,consent=false,ticker,baseDate,months=null}={}){
 const ref=readPolicyReference(p,{asOf,consent});
 const matched=ref.ticker===ticker&&ref.baseDate===baseDate;
 const cutoffDate=nyDate(instant(ref.cutoff));
 const horizons=matched&&months!==null?LONG_HORIZONS.map(period=>{
  const targetDate=scenarioTargetDate(baseDate,period);
  const days=(Date.parse(targetDate)-Date.parse(cutoffDate))/86400000;
  return {months:period,targetDate,cutoffDate,
   phase:days>0?'during':days===0?'target-day':'after',
   elapsedDays:(Date.parse(cutoffDate)-Date.parse(baseDate))/86400000,
   remainingDays:Math.max(0,days),pastDays:Math.max(0,-days)};
 }):[];
 const timing=horizons.find(h=>h.months===months)??null;
 if(matched&&months!==null)req(timing,'기준일 또는 전망기간 오류');
 return {reference:ref,matched,timing,horizons,priorEvidenceEligible:false,sourceVerified:false,priceAnchorVerified:false,forecast:null,probability:null,modelEligible:false};
}
// No intraday decision time is declared. Freeze the last instant before the NY reference day.
function priorBoundary(date){
 const utc=Date.parse(date+'T00:00:00Z');
 const early=utc+4*3600000;
 return (nyDate(early)===date?early:early+3600000)-1;
}
function compareDirections(a,b){
 return a.direction!==null&&b.direction!==null&&a.unit===b.unit&&a.sourceId===b.sourceId?
  (a.direction===b.direction?'same':'different'):'unknown';
}
export function comparePolicyEnvironments(review,packet,reference,{consent=false,asOf}={}){
 const ref=readPolicyReference(reference,{asOf,consent}),p=readEventRiskPacket(packet,{consent});
 req(review?.ticker===ref.ticker&&Array.isArray(review.cases)&&ref.caseIds.every(id=>review.cases.some(c=>c.id===id)),'선택 사례 또는 지수 불일치');
 const cutoff=instant(ref.cutoff),cutoffDate=nyDate(cutoff);
 const snap=t=>buildRiskTimeline(p.records,{bindings:p.bindings,checkpoints:[{label:'comparison',asOf:new Date(t).toISOString()}]}).snapshots[0].indicators.filter(x=>CONTRAST_INDICATORS.includes(x.id)).map(x=>({id:x.id,label:x.label,status:x.status,unit:x.unit,sourceId:x.sourceId,value:x.status==='available-for-review'?x.latest?.value??null:null,direction:x.status==='available-for-review'?x.rawDirection:null,observationDate:x.latest?.observationDate??null,availableAt:x.latest?.availableAt??null}));
 const current=snap(cutoff),boundary=priorBoundary(ref.baseDate),baseline=snap(boundary);
 const cases=ref.caseIds.map(id=>{
  const c=review.cases.find(x=>x.id===id),t=instant(c.publishedAt);req(t!==null&&t<cutoff,'비교 기준 이후 공개 사례');
  const date=nyDate(t),historical=snap(t-86400000);
  const evidence=historical.map(h=>{
   const n=current.find(x=>x.id===h.id),b=baseline.find(x=>x.id===h.id);
   const relation=compareDirections(h,n),priorRelation=compareDirections(h,b);
   return {historical:h,current:n,baseline:b,relation,priorRelation,
    changedRelation:relation!=='unknown'&&priorRelation!=='unknown'&&relation!==priorRelation};
  });
  const prior=date<ref.baseDate;
  const completed=c.windows.filter(w=>w.status==='observed'&&w.endDate<cutoffDate);
  const windows=prior?completed.filter(w=>w.endDate<ref.baseDate):[];
  const lag=prior&&c.recovery?.confirmationDate&&c.recovery.confirmationDate<ref.baseDate?c.recovery.confirmationOffset:null;
  const from=c.firstAffectedDate??date;
  const to=windows.map(w=>w.endDate).sort().at(-1)??null;
  return {id,year:date.slice(0,4),cohort:date.startsWith('2018')?'2018':date.startsWith('2022')?'2022':'other',
   kind:c.kind??(c.hikeBasisPoints>0?'hike':'unknown'),anchor:c.preCloseDate??null,publishedAt:c.publishedAt,evidence:prior?evidence:[],windows,lag,from,to,
   prior,excludedWindows:completed.length-windows.length,overlap:null};
 });
 // Only selected completed follow-up intervals can establish observed overlap.
 for(const a of cases)if(a.to)a.overlap=cases.some(b=>b!==a&&b.to&&a.from<=b.to&&b.from<=a.to);
 return {cohorts:policyCohorts(cases),reference:ref,priorThrough:new Date(boundary).toISOString(),baseline,cases,nonPriorIds:cases.filter(c=>!c.prior).map(c=>c.id),current,paths:POLICY_PATHS,missingDimensions:['물가 직접 지표','정책 제약 정성 판독','거래일·현재 지수 기준점 검증'],sourceVerified:false,independentSample:false,currentAnchorVerified:false,classification:null,probability:null,modelEligible:false,operationalAlert:false};
}

// Same elapsed descriptive comparison, independent of the risk timeline.
// Current reference date/cutoff is user-declared; prices are not source or vintage certified.
export function comparePolicyPricePaths(review,reference,rows,{consent=false,asOf}={}){
 const ref=readPolicyReference(reference,{consent,asOf});
 req(review?.ticker===ref.ticker&&Array.isArray(review.cases)&&ref.caseIds.every(id=>review.cases.some(c=>c.id===id)),'참조 지수·사례 불일치');
 const path=currentHikeComparisonPath(rows,{anchor:ref.baseDate,asOf:ref.cutoff});
 const summarize=(points)=>{let peak=0,mdd=0;for(const p of points){peak=Math.max(peak,p.returnPct);mdd=Math.min(mdd,100*((1+p.returnPct/100)/(1+peak/100)-1));}return {returnPct:points.at(-1).returnPct,mddPct:mdd};};
 const current={...path,...summarize(path.points.filter(p=>p.offset>=0))};
 const groups=splitEventRows(rows.filter(r=>r.date<ref.baseDate));
 const cases=ref.caseIds.map(id=>{
  const c=review.cases.find(x=>x.id===id),t=instant(c.publishedAt),empty={id,status:'missing',from:c.preCloseDate??null,to:null,returnPct:null,mddPct:null};
  if(t===null||t>=instant(ref.cutoff)||nyDate(t)>=ref.baseDate||c.preCloseDate>=ref.baseDate)return {...empty,status:'not-prior'};
  const g=groups.find(g=>g.some(r=>r.date===c.preCloseDate)),i=g?.findIndex(r=>r.date===c.preCloseDate);
  if(!g||g[i+1]?.date!==c.firstAffectedDate)return empty;
  const w=g.slice(i,i+path.elapsed+1);
  if(w.length!==path.elapsed+1)return {...empty,status:'insufficient'};
  const points=w.map((r,k)=>({offset:k,date:r.date,returnPct:100*(r.close/w[0].close-1)}));
  return {...empty,status:'observed',to:w.at(-1).date,...summarize(points)};
 });
 // Keep every selected case visible. Count a shared closing observation only once.
 const disjoint=[],overlaps=[];
 if(path.elapsed>0){
  for(const c of cases.filter(x=>x.status==='observed').sort((a,b)=>a.from.localeCompare(b.from)||a.id.localeCompare(b.id))){
   const prev=disjoint.at(-1);
   if(prev&&c.from<=prev.to){overlaps.push({id:c.id,withId:prev.id});continue;}
   disjoint.push(c);
  }
 }
 const accepted=disjoint.map(c=>c.id);
 return {researchId:ref.researchId,dataVersion:ref.dataVersion,ticker:ref.ticker,cutoff:ref.cutoff,elapsed:path.elapsed,current,cases,accepted,overlaps,calendarVerified:false,sourceVerified:false,modelEligible:false};
}

// Deduplicate across years before grouping, including the reference close.
// Each period uses only its own completed outcomes and confirmation offsets.
function policyCohorts(cases){
 const median=values=>{
  const v=values.filter(Number.isFinite).sort((a,b)=>a-b),n=v.length;
  return n?(v[Math.floor((n-1)/2)]+v[Math.floor(n/2)])/2:null;
 };
 const prior=cases.filter(c=>c.prior&&c.anchor).sort((a,b)=>a.anchor.localeCompare(b.anchor)||
  instant(a.publishedAt)-instant(b.publishedAt)||a.id.localeCompare(b.id));
 return [5,10,20,60].map(n=>{
  const accepted=[],excluded=[];
  for(const c of prior){
   const w=c.windows.find(w=>w.observations===n);
   if(!w)continue;
   const last=accepted.at(-1);
   if(last&&c.anchor<=last.endDate){excluded.push({id:c.id,withId:last.id});continue;}
   accepted.push({id:c.id,cohort:c.cohort,endDate:w.endDate,returnPct:w.returnPct,
    mdd:w.maxDrawdownPct,lag:w.confirmationOffset,kind:c.kind});
  }
  const groups=['2018','2022','other'].map(cohort=>{
   const a=accepted.filter(x=>x.cohort===cohort);
   const lags=a.map(x=>x.lag).filter(Number.isFinite);
   return {cohort,ids:a.map(x=>x.id),medianReturn:median(a.map(x=>x.returnPct)),
    medianDrawdown:median(a.map(x=>x.mdd)),confirmed:lags.length,medianLag:median(lags)};
  });
  return {observations:n,groups,excluded,missing:cases.filter(c=>c.prior).length-accepted.length-excluded.length};
 });
}

// Both inputs have passed their own readers. Research versions and policy
// dataset versions are separate namespaces. Never transfer evidence or prices.
export function compareSavedPolicyContext(match,review){
 const blocked=status=>({status,priorEvidenceEligible:false});
 if(!match?.matched||!match.timing||!review)return blocked('unlinked');
 const ref=match.reference,c=review.context;
 if(c.ticker!==ref.ticker||c.baseDate!==ref.baseDate||c.months!==match.timing.months)return blocked('context');
 const row=review.rows.find(x=>x.researchId===ref.researchId);
 if(!row)return blocked('research');
 if(!ref.caseIds.includes(row.event.id))return blocked('case');
 if(instant(ref.cutoff)<=instant(c.cutoff))return blocked('order');
 return {...blocked('retrospective'),forecastId:c.id,forecastCutoff:c.cutoff,
  eventId:row.event.id,version:row.version,disposition:row.disposition,impact:row.impact,
  supports:row.atCapture.supports,counter:row.atCapture.contradicts,unknown:row.atCapture.unknown};
}

import {matchPatternToPolicy} from './phase2-policy-pattern.mjs';
export const LINKED_POLICY='INVESTLAB_LINKED_POLICY_LOCAL_V1';
export function joinPolicyStudy(result,raw,opts){
 const reference=readPolicyReference(result.reference,opts);
 const event=result.cases.find(e=>e.id===raw?.eventId);
 const {link}=matchPatternToPolicy(raw,reference,event,opts);
 const evidence=event.evidence.map(({historical:h,priorRelation})=>({indicatorId:h.id,relation:priorRelation}));
 const bundle={format:LINKED_POLICY,reference,link,event:{id:event.id,publishedAt:event.publishedAt},basis:{kind:event.kind,evidence}};
 readPolicyStudy(bundle,opts);
 return bundle;
}
export function readPolicyStudy(raw,opts){
 if(raw?.format!==LINKED_POLICY)return {reference:readPolicyReference(raw,opts),linked:null};
 const hasBasis=Object.hasOwn(raw,'basis');
 req(exact(raw,['format','reference','link','event',...(hasBasis?['basis']:[])])&&exact(raw.event,['id','publishedAt']),'연결 자료 형식 오류');
 const reference=readPolicyReference(raw.reference,opts);
 const linked=matchPatternToPolicy(raw.link,reference,raw.event,opts);
 if(hasBasis){
  const b=raw.basis;
  req(exact(b,['kind','evidence'])&&['hike','hike-slowdown','hike-stop','hold','cut','dovish-remarks','qt-change','unknown'].includes(b.kind)&&
   Array.isArray(b.evidence)&&b.evidence.length===CONTRAST_INDICATORS.length&&
   new Set(b.evidence.map(x=>x?.indicatorId)).size===CONTRAST_INDICATORS.length&&b.evidence.every(x=>exact(x,['indicatorId','relation'])&&CONTRAST_INDICATORS.includes(x.indicatorId)&&['same','different','unknown'].includes(x.relation)),'기준일 전 정책 근거 형식 오류');
  linked.basis={kind:b.kind,evidence:b.evidence.map(x=>({...x}))};
 }
 return {reference,linked};
}
