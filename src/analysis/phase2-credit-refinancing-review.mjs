// Local descriptive credit and issuer refinancing review. No operational thresholds.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const qnum=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const specs={'ig-oas':'basis-points','hy-oas':'basis-points','ccc-oas':'basis-points','loan-spread':'basis-points','lending-tightening-net':'percentage-points','benchmark-funding-rate':'basis-points'};
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
function source(s,classification){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'declared URL');
 req(classification==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org','source classification');
}
function chronology(r,q){
 const t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
 req(t!==null&&t>=end(q)&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');
 return {t,a};
}
export function reviewCreditRefinancing(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','design','series','records','issuers'])&&p.format==='INVESTLAB_CREDIT_REFINANCING_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;
 req(exact(d,['windows','issuerIds','cccResearchThresholdBp','shockBp'])&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300&&Array.isArray(d.issuerIds)&&d.issuerIds.length>=1&&d.issuerIds.length<=30&&d.issuerIds.every(token)&&new Set(d.issuerIds).size===d.issuerIds.length&&Number.isInteger(d.cccResearchThresholdBp)&&d.cccResearchThresholdBp>=0&&d.cccResearchThresholdBp<=10000&&Number.isInteger(d.shockBp)&&d.shockBp>=-500&&d.shockBp<=2000,'declared design');
 req(Array.isArray(p.series)&&p.series.length===Object.keys(specs).length,'fixed credit series');
 const byId=new Map(),byRole=new Map();
 for(const s of p.series){
  req(exact(s,['id','role','definitionId','scopeId','unit','aggregationId'])&&token(s.id)&&!byId.has(s.id)&&Object.hasOwn(specs,s.role)&&!byRole.has(s.role)&&s.unit===specs[s.role]&&s.scopeId==='US-credit-market'&&token(s.definitionId)&&token(s.aggregationId),'credit definition');
  byId.set(s.id,s);byRole.set(s.role,s);
 }
 req(Array.isArray(p.records)&&p.records.length<=10000&&Array.isArray(p.issuers)&&p.issuers.length<=10000&&(p.records.length+p.issuers.length)*d.windows.length<=1200000,'bounded records');
 const ids=new Set(),groups=new Map();
 function add(key,r){if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 for(const r of p.records){
  req(exact(r,['id','seriesId','quarter','publishedAt','availableAt','value','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&byId.has(r.seriesId)&&qnum(r.quarter)!==null&&token(r.sourceVersion),'credit record identity');
  const q=qnum(r.quarter),s=byId.get(r.seriesId),{t,a}=chronology(r,q);
  req(r.value===null||(s.role==='lending-tightening-net'?num(r.value,-100,100):s.role==='benchmark-funding-rate'?num(r.value,-1000,10000):num(r.value,-1000,20000)),'credit value');
  source(r.sourceUrl,p.classification);ids.add(r.id);add('series:'+s.id+':'+q,{...r,t,a});
 }
 const fields=['debtUsd','maturingWithin12MonthsUsd','interestExpenseTtmUsd','operatingCashFlowTtmUsd','aiCapexTtmUsd'];
 for(const r of p.issuers){
  req(exact(r,['id','issuerId','quarter','publishedAt','availableAt','sourceUrl','sourceVersion',...fields])&&token(r.id)&&!ids.has(r.id)&&d.issuerIds.includes(r.issuerId)&&qnum(r.quarter)!==null&&token(r.sourceVersion),'issuer record identity');
  const q=qnum(r.quarter),{t,a}=chronology(r,q);
  req(fields.every(k=>r[k]===null||num(r[k],k==='operatingCashFlowTtmUsd'?-1e15:0,1e15)),'issuer field values');
  req(r.debtUsd===null||r.maturingWithin12MonthsUsd===null||r.maturingWithin12MonthsUsd<=r.debtUsd,'maturities exceed declared debt');
  source(r.sourceUrl,p.classification);ids.add(r.id);add('issuer:'+r.issuerId+':'+q,{...r,t,a});
 }
 function select(key,t){
  const all=(groups.get(key)??[]).filter(r=>r.t<=t),visible=all.filter(r=>r.a!==null&&r.a<=t);
  if(!visible.length)return {status:all.length?'availability-missing-or-late':'no-declared-record',r:null};
  const latest=Math.max(...visible.map(r=>r.t)),top=visible.filter(r=>r.t===latest);
  return top.length!==1?{status:'ambiguous-latest',r:null}:{status:'included',r:top[0]};
 }
 function value(role,q,t){
  const s=byRole.get(role),x=select('series:'+s.id+':'+q,t);
  return {status:x.r&&x.r.value===null?'explicit-missing':x.status,id:x.r?.id??null,value:x.r?.value??null};
 }
 let last=-Infinity,lastT=-Infinity;
 const audit=d.windows.map(w=>{
  req(exact(w,['quarter','anchorAt'])&&qnum(w.quarter)!==null&&instant(w.anchorAt)!==null,'window identity');
  const q=qnum(w.quarter),t=instant(w.anchorAt);
  req(q>last&&t>lastT&&t>=end(q)&&t<end(q+2),'ordered windows and bounded anchor');last=q;lastT=t;
  const row={quarter:w.quarter,anchorAt:w.anchorAt,status:'pending',market:[],cccResearchThresholdMet:null,issuers:[]};if(t>cutoff)return row;
  row.market=Object.keys(specs).map(role=>{const prior=value(role,q-1,t),current=value(role,q,t),ok=prior.status==='included'&&current.status==='included';return {role,unit:specs[role],prior,current,status:ok?'included':'excluded',change:ok?current.value-prior.value:null};});
  const ccc=row.market.find(v=>v.role==='ccc-oas').current;
  row.cccResearchThresholdMet=ccc.status==='included'?ccc.value>=d.cccResearchThresholdBp:null;
  row.issuers=d.issuerIds.map(issuerId=>{
   const x=select('issuer:'+issuerId+':'+q,t),r=x.r;
   const out={issuerId,status:x.status,recordId:r?.id??null,missingFields:r?fields.filter(k=>r[k]===null):fields.slice(),maturitySharePct:null,interestToOperatingCashFlowPct:null,aiCapexToOperatingCashFlowPct:null,shockToCashFlowPct:null,fullRefinancingShockAnnualizedUsd:null};
   if(!r)return out;
   if(out.missingFields.length)out.status='incomplete-fields';
   if(r.debtUsd!==null&&r.debtUsd>0&&r.maturingWithin12MonthsUsd!==null)out.maturitySharePct=100*r.maturingWithin12MonthsUsd/r.debtUsd;
   if(r.operatingCashFlowTtmUsd!==null&&r.operatingCashFlowTtmUsd>0){
    if(r.maturingWithin12MonthsUsd!==null)out.shockToCashFlowPct=r.maturingWithin12MonthsUsd*d.shockBp/100/r.operatingCashFlowTtmUsd;
    if(r.interestExpenseTtmUsd!==null)out.interestToOperatingCashFlowPct=100*r.interestExpenseTtmUsd/r.operatingCashFlowTtmUsd;
    if(r.aiCapexTtmUsd!==null)out.aiCapexToOperatingCashFlowPct=100*r.aiCapexTtmUsd/r.operatingCashFlowTtmUsd;
   }
   if(r.maturingWithin12MonthsUsd!==null)out.fullRefinancingShockAnnualizedUsd=r.maturingWithin12MonthsUsd*d.shockBp/10000;
   return out;
  });
  row.status=row.market.every(v=>v.status==='included')&&row.issuers.every(v=>v.status==='included')?'common-included':'incomplete';return row;
 });
 const coverage={};for(const row of audit)coverage[row.status]=(coverage[row.status]??0)+1;
 const common=audit.filter(r=>r.status==='common-included');
 const summary=rows=>({count:rows.length,cccThresholdObserved:rows.filter(r=>r.cccResearchThresholdMet!==null).length,cccResearchThresholdMet:rows.filter(r=>r.cccResearchThresholdMet===true).length,marketDirections:Object.keys(specs).map(role=>{const x=rows.flatMap(r=>r.market.filter(v=>v.role===role&&v.status==='included'));return {role,count:x.length,wideningOrIncreasing:x.filter(v=>v.change>0).length,narrowingOrDecreasing:x.filter(v=>v.change<0).length,unchanged:x.filter(v=>v.change===0).length};})});
 return {format:'INVESTLAB_CREDIT_REFINANCING_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,plannedCount:audit.length,commonCount:common.length,coverage,cccResearchThresholdBp:d.cccResearchThresholdBp,shockBp:d.shockBp,allObserved:summary(audit.filter(r=>r.status!=='pending')),commonObserved:summary(common),audit,loanSpreadIsNotBondOas:true,lendingSurveyIsNotDefaultRate:true,scenarioAssumesAllDeclaredMaturingDebtRefinancedAtRateShock:true,shockIsAnnualizedIncrementNotActualInterestExpense:true,aiCapexNotInferredFromTotalCapex:true,operationalThresholdApproved:false,sourceIdentityVerified:false,firstAvailableVerified:false,definitionEquivalenceVerified:false,actualRefinancingTermsVerified:false,actualDefaultRiskVerified:false,causalEffectVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// Compute the credit-tier gaps separately; loan spreads have a different basis.
export function bondSpreadGaps(window){
 const get=role=>window.market.find(x=>x.role===role);
 return [['hy-oas','ig-oas'],['ccc-oas','hy-oas']].map(([high,low])=>{
  const a=get(high),b=get(low);
  const gap=key=>a?.[key].status==='included'&&b?.[key].status==='included'?a[key].value-b[key].value:null;
  const prior=gap('prior'),current=gap('current');
  return {high,low,prior,current,change:prior===null||current===null?null:current-prior};
 });
}
