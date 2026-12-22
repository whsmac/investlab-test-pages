// Read-only external outlook history; local declarations, never actual signals.
import {reviewInstitutionMacro} from './phase2-institution-macro-review.mjs';
import {validateSource,automaticGate} from './phase2-institution-collection.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const utc=t=>new Date(t).toISOString().slice(0,10);
const indices=['NDX','SPX'];
export function reviewExternalOutlookHistory(p,{consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(p,['format','macro','sources','metadata','market'])&&p.format==='INVESTLAB_EXTERNAL_OUTLOOK_LOCAL_V1','local consent/schema');
 req(Array.isArray(p.sources)&&p.sources.length<=500&&Array.isArray(p.metadata)&&p.metadata.length<=10000&&Array.isArray(p.market)&&p.market.length<=20000&&new TextEncoder().encode(JSON.stringify(p)).length<=16000000,'packet bounds');
 const macro=reviewInstitutionMacro(p.macro,{consent,asOf}),sources=new Map(),meta=new Map(),forecasts=new Map(p.macro.forecasts.map(f=>[f.id,f]));
 for(const raw of p.sources){const s=validateSource(raw);req(!sources.has(s.id),'source duplicate');sources.set(s.id,s)}
 const docKeys=new Set();
 for(const m of p.metadata){
  req(exact(m,['forecastId','sourceId','assumptionCodes'])&&tok(m.forecastId)&&tok(m.sourceId)&&forecasts.has(m.forecastId)&&sources.has(m.sourceId)&&!meta.has(m.forecastId)&&Array.isArray(m.assumptionCodes)&&m.assumptionCodes.length<=20&&m.assumptionCodes.every(tok)&&new Set(m.assumptionCodes).size===m.assumptionCodes.length,'forecast metadata');
  const f=forecasts.get(m.forecastId),s=sources.get(m.sourceId),key=JSON.stringify([m.sourceId,f.seriesId,f.period,f.scenario,f.sourceUrl,f.sourceVersion]);
  req(s.name===f.institution&&new URL(s.sourceUrl).origin===new URL(f.sourceUrl).origin&&!docKeys.has(key),'source mismatch or duplicate declaration');docKeys.add(key);meta.set(m.forecastId,m);
 }
 req(meta.size===forecasts.size,'missing forecast source metadata');
 const market=new Map(indices.map(t=>[t,[]])),seen=new Set();
 for(const m of p.market){
  req(exact(m,['ticker','date','closeAt','availableAt','close','sourceRef'])&&indices.includes(m.ticker)&&day(m.date)&&instant(m.closeAt)!==null&&utc(instant(m.closeAt))===m.date&&(m.close===null||typeof m.close==='number'&&Number.isFinite(m.close)&&m.close>0&&m.close<=1e12)&&(m.availableAt===null||instant(m.availableAt)!==null&&instant(m.availableAt)>=instant(m.closeAt))&&tok(m.sourceRef)&&!seen.has(m.ticker+'|'+m.date),'market declaration');
  seen.add(m.ticker+'|'+m.date);market.get(m.ticker).push(m);
 }
 for(const a of market.values())a.sort((x,y)=>instant(x.closeAt)-instant(y.closeAt));
 function visibleTime(row){
  const t=instant(row?.availableAt);
  return t!==null&&t<=now?row.availableAt:null;
 }
 function reaction(t,ticker){
  const a=market.get(ticker).filter(x=>instant(x.closeAt)<=now);
  const before=a.filter(x=>instant(x.closeAt)<t).at(-1),after=a.find(x=>instant(x.closeAt)>t);
  const result={ticker,status:'missing-or-unavailable-session',anchorAt:new Date(t).toISOString(),anchorKind:'declared-forecast-availability',beforeDate:before?.date??null,afterDate:after?.date??null,beforeCloseAt:before?.closeAt??null,afterCloseAt:after?.closeAt??null,beforeAvailableAt:visibleTime(before),afterAvailableAt:visibleTime(after),beforeGapHours:before?(t-instant(before.closeAt))/3600000:null,afterGapHours:after?(instant(after.closeAt)-t)/3600000:null,calendarVerified:false,consecutiveTradingSessionsVerified:false,priceRightsVerified:false,sourceVerified:false,returnPct:null,reviewReasons:[]};
  const reasons=result.reviewReasons;
  if(!before)reasons.push('before-observation-missing');
  if(!after)reasons.push('after-observation-missing');
  if(a.some(x=>instant(x.closeAt)===t))reasons.push('anchor-close-time-tie');
  if(before?.close===null||after?.close===null)reasons.push('close-value-missing');
  if(before&&instant(before.availableAt)===null||after&&instant(after.availableAt)===null)reasons.push('close-availability-unknown');
  if(before&&instant(before.availableAt)!==null&&instant(before.availableAt)>t)reasons.push('before-close-not-available-at-anchor');
  if(after&&instant(after.availableAt)!==null&&instant(after.availableAt)>now)reasons.push('after-close-not-available-at-review');
  if(before&&after&&before.sourceRef!==after.sourceRef)reasons.push('source-mismatch');
  if(result.beforeGapHours>168||result.afterGapHours>168)reasons.push('observation-gap-exceeds-seven-days');
  if(reasons.length)return result;
  const returnPct=100*(after.close/before.close-1);
  if(!Number.isFinite(returnPct))return {...result,reviewReasons:['non-finite-return']};
  return {...result,status:'local-adjacent-observation',returnPct};
 }
 const groups=new Map(),visible=new Map();
 for(const f of forecasts.values()){
  if(instant(f.publishedAt)>now)continue;
  const m=meta.get(f.id),s=sources.get(m.sourceId),available=instant(f.availableAt),rights=s.rights==='authorized'&&!!s.permissionRef&&(!s.paid||s.paidApproved);
  const k=JSON.stringify([m.sourceId,f.institution,f.seriesId,f.period,f.scenario]),a=groups.get(k)??[];
  a.push({f,m,s,rights,available});groups.set(k,a);
 }
 const histories=[];
 for(const a of groups.values()){
  a.sort((x,y)=>instant(x.f.publishedAt)-instant(y.f.publishedAt)||x.f.id.localeCompare(y.f.id));
  const entries=a.map((x,i)=>{
   const {f,m,s,rights,available}=x,prior=a[i-1],t=instant(f.publishedAt);
   const ambiguous=a.some(y=>y!==x&&instant(y.f.publishedAt)===t);
   const priorAmbiguous=prior&&a.some(y=>y!==prior&&instant(y.f.publishedAt)===instant(prior.f.publishedAt));
   const usable=rights&&available!==null&&available<=now&&!ambiguous;
   const comparable=usable&&prior&&prior.rights&&prior.available!==null&&prior.available<=available&&!priorAmbiguous&&instant(prior.f.publishedAt)<t;
   const row={forecastId:f.id,sourceId:m.sourceId,publishedAt:f.publishedAt,availableAt:visibleTime(f),role:i===0?'first-supplied':'revision-supplied',status:!rights?'rights-review':available===null||available>now?'availability-review':ambiguous?'ambiguous-publication':'local-declaration',reviewReasons:[...(!rights?['rights-review']:[]),...(available===null||available>now?['availability-review']:[]),...(ambiguous?['ambiguous-publication']:[])],value:usable?f.value:null,change:comparable?f.value-prior.f.value:null,assumptionCodes:usable?[...m.assumptionCodes]:[],addedAssumptions:comparable?m.assumptionCodes.filter(c=>!prior.m.assumptionCodes.includes(c)):[],removedAssumptions:comparable?prior.m.assumptionCodes.filter(c=>!m.assumptionCodes.includes(c)):[],sourceUrl:f.sourceUrl,automaticGate:automaticGate(s),marketReaction:usable?indices.map(ticker=>reaction(available,ticker)):[],sourceVerified:false,causalityVerified:false,kind:'external-outlook'};
   visible.set(f.id,row);return row;
  });
  const f=a[0].f;histories.push({sourceId:a[0].m.sourceId,institution:f.institution,seriesId:f.seriesId,period:f.period,scenario:f.scenario,unit:p.macro.series.find(s=>s.id===f.seriesId).unit,entries});
 }
 // The macro matcher uses the institution display name, not a verified source identity.
 // Keep cross-source declarations separate; only candidates available at the window cutoff count.
 const windowIdentity=new Map();
 for(const f of forecasts.values()){
  const k=JSON.stringify([f.institution,f.seriesId,f.period,f.scenario]),list=windowIdentity.get(k)??[];
  list.push({id:f.id,published:instant(f.publishedAt),available:instant(f.availableAt),sourceId:meta.get(f.id).sourceId});windowIdentity.set(k,list);
 }
 const comparisons=macro.audit.map(a=>{
  const f=visible.get(a.forecastId);
  const context={windowId:a.id,institution:a.institution,seriesId:a.seriesId,period:a.period,scenario:a.scenario,cutoffAt:a.cutoffAt,unit:p.macro.series.find(s=>s.id===a.seriesId).unit,forecastId:a.forecastId,releaseRightsVerified:false,actualSourceVerified:false};
  const withheld=status=>({...context,status,forecast:null,first:null,latest:null,latestStatus:null});
  if(a.status!=='paired-first')return withheld(a.status);
  const cutoff=instant(a.cutoffAt),candidates=windowIdentity.get(JSON.stringify([a.institution,a.seriesId,a.period,a.scenario]))??[];
  const candidateSourceIds=[...new Set(candidates.filter(x=>x.published<=cutoff&&x.available!==null&&x.available<=cutoff).map(x=>x.sourceId))].sort();
  // Neither matching names nor matching group IDs independently prove the declarations belong to one forecast lineage.
  if(candidateSourceIds.length>1)return {...withheld('forecast-source-identity-review'),candidateSourceCount:candidateSourceIds.length};
  if(f?.status!=='local-declaration')return withheld('forecast-rights-or-availability-review');
  const revision=comparePremises(a,f,visible);
  if(revision.status==='paired'){
   revision.trail=revisionTrail(a,f,candidates,visible);
   const editions=a.editionTrail;
   if(editions?.status==='compared')revision.editionSummary={
    count:editions.steps.length,reversals:editions.reversals,ties:editions.ties
   };
  }
  return {...context,status:'local-comparison-only',revision,forecast:{id:a.forecastId,sourceId:f.sourceId,value:a.forecastValue,publishedAt:a.forecastPublishedAt,availableAt:a.forecastAvailableAt,sourceVersion:a.forecastSourceVersion,sourceUrl:a.forecastSourceUrl},first:a.first,latest:a.latest,latestStatus:a.latestStatus,releaseVersionIssue:a.releaseVersionIssue??null};
 });
 const reportReferences=histories.flatMap(h=>h.entries.map(e=>({forecastId:e.forecastId,sourceId:e.sourceId,sourceUrl:e.sourceUrl,publishedAt:e.publishedAt,status:e.status,kind:'external-outlook-reference',confirmedSignal:false,publicationAllowed:false})));
 return {format:'INVESTLAB_EXTERNAL_OUTLOOK_REVIEW_V1',classification:macro.classification,visibility:'private-local-only',asOf,histories,comparisons,revisionLeads:revisionLeads(comparisons),sourceRegister:sourceRegister(sources,visible,forecasts,comparisons),seriesCoverage:coverageBySeries(p.macro.series,comparisons),reportReferences,firstAvailabilityVerified:false,calendarVerified:false,rightsVerified:false,sourceVerified:false,actualEvaluatedPairs:0,marketCausalityVerified:false,automaticCollectionEnabled:false,actualAlertsEnabled:false,sendEmail:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// A plan may reuse the same forecast and first release at multiple cutoffs.
// Preserve every window, but count each selected pair and each target period once.
function coverageBySeries(series,comparisons){
 const groups=new Map(series.map(s=>[s.id,{definition:{...s},windows:[]}]));
 for(const x of comparisons)groups.get(x.seriesId).windows.push(x);
 return [...groups.values()].map(({definition,windows})=>{
  const periods=new Set(),sources=new Set(),pairs=new Map(),held={};
  for(const w of windows){
   if(!w.forecast||!w.first){
    held[w.status]=(held[w.status]??0)+1;
    continue;
   }
   periods.add(w.period);sources.add(w.forecast.sourceId);
   const id=JSON.stringify([w.forecast.sourceId,w.forecast.id,w.first.releaseId]);
   if(!pairs.has(id))pairs.set(id,{forecastId:w.forecast.id,firstReleaseId:w.first.releaseId,
    latestStatus:w.latestStatus,windows:[]});
   pairs.get(id).windows.push(w.windowId);
  }
  const paired=[...pairs.values()];
  const matched=paired.reduce((n,p)=>n+p.windows.length,0);
  return {definition,planned:windows.length,matched,held,sourceIds:[...sources].sort(),
   periods:[...periods].sort(),paired,reused:matched-paired.length,
   revised:paired.filter(p=>p.latestStatus==='revised').length,
   unavailable:paired.filter(p=>p.latestStatus==='latest-unavailable').length};
 });
}

// Compare the supplied first and selected editions, never substitute an intervening issue.
function comparePremises(a,current,visible){
 if(!a.change)return {status:a.changeStatus};
 const old=visible.get(a.change.id);
 if(old?.status!=='local-declaration'||old.sourceId!==current.sourceId||
    instant(old.availableAt)>instant(current.availableAt))return {status:'order-review'};
 const before=new Set(old.assumptionCodes),after=new Set(current.assumptionCodes);
 const added=[...after].filter(x=>!before.has(x)),removed=[...before].filter(x=>!after.has(x));
 const state=!before.size&&!after.size?'unspecified':added.length||removed.length?'changed':'unchanged';
 // Floating-point differences around a tie must not be displayed as reversals.
 function delta(gain,y){
  if(gain===null)return null;
  const scale=Math.max(Math.abs(old.value),Math.abs(current.value),Math.abs(y.value));
  return Math.abs(gain)<=4*Number.EPSILON*scale?0:gain;
 }
 const first=delta(a.change.firstGain,a.first),revised=delta(a.change.revisedGain,a.latest);
 return {status:'paired',initialId:old.forecastId,initialVersion:a.change.sourceVersion,
  selectedId:current.forecastId,added,removed,state,valueChange:a.change.delta,
  firstGain:first,revisedGain:revised,reversed:revised===null?null:first*revised<0};
}


// Each step uses the same actual release as the endpoint comparison. Do not
// bridge delayed or ambiguous intermediate editions, even after they arrive.
function revisionTrail(a,current,candidates,visible){
 const end=instant(current.publishedAt),cut=instant(a.cutoffAt);
 const issues=candidates.filter(x=>x.sourceId===current.sourceId&&x.published<=end).sort((x,y)=>x.published-y.published);
 for(const [i,x] of issues.entries()){
  if(x.available===null||x.available>cut)return {status:'delayed'};
  if(issues[i+1]?.published===x.published)return {status:'ambiguous'};
  if(i&&issues[i-1].available>x.available)return {status:'order-review'};
  if(visible.get(x.id)?.status!=='local-declaration')return {status:'unavailable'};
 }
 const steps=[];
 const gain=(x,y,r)=>{
  const d=Math.abs(x.value-r.value)-Math.abs(y.value-r.value);
  return Math.abs(d)<=4*Number.EPSILON*Math.max(Math.abs(x.value),Math.abs(y.value),Math.abs(r.value))?0:d;
 };
 for(let i=1;i<issues.length;i++){
  const x=visible.get(issues[i-1].id),y=visible.get(issues[i].id);
  const added=y.assumptionCodes.filter(k=>!x.assumptionCodes.includes(k));
  const removed=x.assumptionCodes.filter(k=>!y.assumptionCodes.includes(k));
  const firstGain=gain(x,y,a.first),revisedGain=a.latestStatus==='revised'?gain(x,y,a.latest):null;
  steps.push({from:x.forecastId,to:y.forecastId,added,removed,delta:y.value-x.value,
   firstGain,revisedGain,reversed:revisedGain===null?null:firstGain*revisedGain<0});
 }
 const changes=steps.filter(s=>s.added.length||s.removed.length).length;
 const initial=visible.get(a.change.id).assumptionCodes,final=current.assumptionCodes;
 const restored=changes>0&&initial.length===final.length&&initial.length>0&&initial.every(k=>final.includes(k));
 return {status:'compared',changes,restored,steps};
}

// One supplied publication can cover several indicators. Never infer source
// identity from a shared host, institution label or parent group.
function sourceRegister(sources,visible,forecasts,comparisons){
 const groups=new Map(),links=new Map();
 for(const entry of visible.values()){
  const id=entry.sourceId,s=sources.get(id);
  if(!groups.has(id))groups.set(id,{sourceId:id,groupId:s.groupId,name:s.name,
   cadence:s.cadence,held:0,documents:new Map()});
  const group=groups.get(id);
  if(entry.status!=='local-declaration'){group.held++;continue;}
  const f=forecasts.get(entry.forecastId);
  const key=JSON.stringify([f.sourceUrl,f.sourceVersion]);
  if(!group.documents.has(key))group.documents.set(key,{
   sourceUrl:f.sourceUrl,version:f.sourceVersion,publications:new Set(),series:new Set(),
   forecastIds:[],windows:[],pairs:new Set()
  });
  const doc=group.documents.get(key);
  doc.publications.add(instant(f.publishedAt));doc.series.add(f.seriesId);
  doc.forecastIds.push(f.id);links.set(f.id,doc);
 }
 for(const w of comparisons){
  if(!w.forecast||!w.first)continue;
  const doc=links.get(w.forecast.id);
  doc.windows.push(w.windowId);
  doc.pairs.add(JSON.stringify([w.forecast.id,w.first.releaseId]));
 }
 const byKey=(a,b)=>a<b?-1:a>b?1:0;
 return [...groups.values()].sort((a,b)=>byKey(a.sourceId,b.sourceId)).map(({documents,...group})=>{
  const docs=[...documents].sort(([a],[b])=>byKey(a,b)).map(([,d])=>({
   sourceUrl:d.sourceUrl,version:d.version,series:[...d.series].sort(),
   publicationConflict:d.publications.size>1,forecastIds:d.forecastIds.sort(),
   windows:d.windows.sort(),uniquePairs:d.pairs.size,reused:d.windows.length-d.pairs.size
  }));
  return {...group,documents:docs};
 });
}

// Compare the last planned window per target, never the best error. A held
// final window cannot silently fall back to a prior successful comparison.
function revisionLeads(comparisons){
 const targets=new Map(),groups=new Map();
 for(const x of comparisons){
  const key=JSON.stringify([x.institution,x.seriesId,x.scenario,x.period]);
  const last=targets.get(key);
  if(!last||instant(last.cutoffAt)<instant(x.cutoffAt))targets.set(key,x);
 }
 let held=0,single=0;
 for(const x of targets.values()){
  const r=x.revision;
  if(r?.status==='single-issue'){single++;continue;}
  if(r?.status!=='paired'||r.trail?.status!=='compared'){held++;continue;}
  const sourceId=x.forecast.sourceId;
  const key=JSON.stringify([sourceId,x.seriesId,x.scenario]);
  if(!groups.has(key))groups.set(key,{sourceId,seriesId:x.seriesId,unit:x.unit,scenario:x.scenario,rows:[]});
  groups.get(key).rows.push({period:x.period,windowId:x.windowId,forecastId:x.forecast.id,
   leadHours:(instant(x.first.publishedAt)-instant(x.forecast.availableAt))/3600000,
   firstGain:r.firstGain,revisedGain:r.revisedGain});
 }
 const mean=(a,key)=>a.length?a.reduce((sum,x)=>sum+x[key],0)/a.length:null;
 const groupsBySource=[...groups.keys()].sort().map(key=>{
  const g=groups.get(key);
  g.rows.sort((a,b)=>a.period.localeCompare(b.period));
  const bands=[0,24,72,168].map((min,i,bounds)=>{
   const max=bounds[i+1]??null;
   const rows=g.rows.filter(r=>r.leadHours>=min&&(max===null||r.leadHours<max));
   const common=rows.filter(r=>r.revisedGain!==null);
   return {min,max,count:rows.length,improved:rows.filter(r=>r.firstGain>0).length,
    tied:rows.filter(r=>r.firstGain===0).length,firstMean:mean(rows,'firstGain'),
    common:common.length,commonFirst:mean(common,'firstGain'),commonRevised:mean(common,'revisedGain'),
    reversals:common.filter(r=>Math.sign(r.firstGain)*Math.sign(r.revisedGain)<0).length};
  });
  return {...g,bands};
 });
 return {targets:targets.size,superseded:comparisons.length-targets.size,held,single,groups:groupsBySource};
}
