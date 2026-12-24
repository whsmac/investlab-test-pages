// D6 27-18: descriptive comparison of supplied statements, not market consensus.
import {readInstitutionPacket,inspectInstitutionStatements} from './phase2-institution-outlook.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const median=a=>{const n=a.length,i=Math.floor(n/2);return n%2?a[i]:a[i-1]/2+a[i]/2;};
// Descriptive population dispersion of the supplied comparable groups; no sampling inference.
function descriptive(values){
 if(values.length<2)return {mean:null,populationVariance:null,populationStdDev:null};
 const scale=Math.max(...values.map(Math.abs));
 if(scale===0)return {mean:0,populationVariance:0,populationStdDev:0};
 const scaled=values.map(v=>v/scale),meanScaled=scaled.reduce((s,v)=>s+v,0)/scaled.length;
 const varScaled=scaled.reduce((s,v)=>s+(v-meanScaled)**2,0)/scaled.length;
 const mean=meanScaled*scale,populationStdDev=Math.min(1,Math.sqrt(varScaled))*scale,variance=populationStdDev**2;
 return {mean,populationVariance:Number.isFinite(variance)?variance:null,populationStdDev};
}
export function summarizeInstitutionGroups(records,options){
 const rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true});
 const r=inspectInstitutionStatements(rows,options),buckets=new Map();
 const since=options.since==null?null:instant(options.since);if(options.since!=null&&(since===null||since>instant(options.asOf)))throw Error('발표자료 조회기간 오류');
 for(const x of r.latest){
  const v=x.record;if(v.unit==='qualitative')continue;
  const key=JSON.stringify([v.ticker,v.target,v.precision,v.scenario,v.unit,v.unit==='return_pct'?v.baseDate:null,v.unit==='return_pct'?v.baseValue:null]);
  if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(x);
 }
 return [...buckets].map(([key,list])=>{
  const [ticker,target,precision,scenario,unit,baseDate,baseValue]=JSON.parse(key),groups=new Map();
  for(const x of list){const g=x.record.groupId;if(!groups.has(g))groups.set(g,[]);groups.get(g).push(x);}
  const excluded=[],selected=[],exclusionDetails=[];
  for(const [g,a] of groups){
   const reason=a.length!==1?'multiple-divisions':a[0].comparisonStatus==='same-time-review'?'same-time-conflict':unit==='return_pct'&&baseDate===null?'missing-baseline':unit==='return_pct'&&baseDate>=new Date(instant(a[0].record.publishedAt)).toISOString().slice(0,10)?'baseline-not-prior':since!==null&&Date.parse(a[0].record.publishedAt)<since?'outside-window':null;
   if(reason){excluded.push(g);exclusionDetails.push({groupId:g,reason,statementIds:a.flatMap(x=>x.currentStatementIds).sort()});continue;}
   selected.push(a[0]);
  }
  const values=selected.map(x=>x.record.value).sort((a,b)=>a-b),changes=selected.map(x=>x.change).filter(Number.isFinite);
  const up=changes.filter(v=>v>0).length,down=changes.filter(v=>v<0).length,unchanged=changes.filter(v=>v===0).length,pct=n=>changes.length?100*n/changes.length:null;
  return {...descriptive(values),upPct:pct(up),downPct:pct(down),unchangedPct:pct(unchanged),ticker,target,precision,scenario,unit,baseDate,baseValue,receivedGroups:groups.size,comparableGroups:values.length,excludedGroups:excluded,exclusionDetails,comparedStatements:selected.map(x=>({groupId:x.record.groupId,institution:x.record.institution,statementId:x.record.id,publishedAt:x.record.publishedAt,value:x.record.value,revisionStatus:x.revisionStatus,previousStatementIds:x.previousStatementIds,change:x.change})),median:values.length>=2?median(values):null,min:values.length>=2?values[0]:null,max:values.length>=2?values.at(-1):null,revisionCount:changes.length,revisionUnavailableCount:selected.length-changes.length,revisionStatusCounts:Object.fromEntries(['first-supplied','previous-conflict','baseline-not-prior','nonfinite-change','comparable-local'].map(k=>[k,selected.filter(x=>x.revisionStatus===k).length])),up,down,unchanged,verifiedGroups:0,sourceVerified:false,modelEligible:false};
 }).sort((a,b)=>a.target.localeCompare(b.target)||a.scenario.localeCompare(b.scenario));
}

// One group may have several registered desks, several releases and multiple targets.
export function institutionCoverage(latest,groups,sources=null){
 const registered=sources===null?null:new Set(sources.map(s=>s.groupId));
 const received=new Set(latest.map(x=>x.record.groupId));
 const eligible=new Set(groups.flatMap(g=>g.comparedStatements.map(x=>x.groupId)));
 // Count a registered group only once, even across targets and divisions.
 const registration=classifyInstitutionScope({received,eligible},registered);
 const inside=ids=>registered===null?null:[...ids].filter(id=>registered.has(id)).length;
 return {registration,registered:registered?.size??null,received:received.size,matched:inside(received),
  buckets:groups.map(g=>{
   const ids=new Set(g.comparedStatements.map(x=>x.groupId));
   return {target:g.target,precision:g.precision,unit:g.unit,scenario:g.scenario,
    baseDate:g.baseDate,baseValue:g.baseValue,eligible:ids.size,matched:inside(ids)};
  })};
}

// Scope by statement ID. A desk can be comparable for one target but excluded for another.
export function latestInstitutionSources(latest,records,groups){
 const byId=new Map(records.map(v=>[v.id,v]));
 const included=new Set(groups.flatMap(g=>g.comparedStatements.map(v=>v.statementId)));
 const sources=[];
 for(const x of latest){
  const ids=x.currentStatementIds;
  for(const id of ids){
   const record=byId.get(id);
   if(!record||record.groupId!==x.record.groupId)throw Error('최신 발표 원문 대조 필요');
   const state=ids.length>1?'conflict':record.unit==='qualitative'?'qualitative':
    included.has(id)?'included':'held';
   sources.push({...x,record,state});
  }
 }
 return sources;
}

// Build from the visible releases, including range-only forecasts omitted from scoring.
// Resolve the registry only for the requested slice, never a registry × target table.
export function institutionScopeOptions(latest,groups,{scorable=null,archive=false}={}){
 const permitted=scorable===null?null:new Set(scorable.map(r=>r.id));
 const excluded=new Map();
 for(const g of groups)for(const x of g.exclusionDetails??[]){
  for(const id of x.statementIds)excluded.set(id,x.reason);
 }
 const included=new Set(groups.flatMap(g=>g.comparedStatements.map(s=>s.statementId)));
 const scopes=new Map();
 for(const {record:r,currentStatementIds} of latest){
  const {ticker,target,precision,scenario,unit}=r;
  if(unit==='qualitative')continue;
  const baseDate=unit==='return_pct'?r.baseDate:null;
  const baseValue=unit==='return_pct'?r.baseValue:null;
  const key=JSON.stringify([ticker,target,precision,scenario,unit,baseDate,baseValue]);
  if(!scopes.has(key))scopes.set(key,{ticker,target,precision,scenario,unit,baseDate,baseValue,received:new Set(),eligible:new Set(),holds:new Map()});
  const scope=scopes.get(key);
  scope.received.add(r.groupId);
  if(currentStatementIds.length===1&&included.has(r.id)){
   scope.eligible.add(r.groupId);
   continue;
  }
  const reason=archive?'archive-summary':r.value===null?'range-only':
   permitted&&!permitted.has(r.id)?'range-family':
   excluded.get(r.id)??(currentStatementIds.length>1?'same-time-conflict':'unresolved');
  if(!scope.holds.has(r.groupId))scope.holds.set(r.groupId,new Set());
  scope.holds.get(r.groupId).add(reason);
 }
 return [...scopes.values()].sort((a,b)=>a.target.localeCompare(b.target)||a.scenario.localeCompare(b.scenario)||
  (a.baseDate??'').localeCompare(b.baseDate??'')||a.baseValue-b.baseValue);
}

export function classifyInstitutionScope({received,eligible},registered){
 const registration=registered===null?null:{missing:[],review:[],comparable:[]};
 for(const id of new Set(registered)){
  const state=!received.has(id)?'missing':eligible.has(id)?'comparable':'review';
  registration[state].push(id);
 }
 return registration;
}

// Keep exclusions for a visible target, but never display a comparison row
// if every statement in that exact target/scenario/basis is outside the window.
export function visibleInstitutionComparisons(latest,groups){
 const ids=new Set(latest.flatMap(x=>x.currentStatementIds));
 return groups.filter(g=>g.comparedStatements.some(x=>ids.has(x.statementId))||
  g.exclusionDetails.some(x=>x.statementIds.some(id=>ids.has(id))));
}

// Count only observed comparison scopes. Do not infer which forecasts ought to exist.
export function registryScopeCoverage(scopes,registered){
 const registry=new Set(registered);
 const seen=new Map();
 const counts=scopes.map((s,index)=>{
  let received=0,comparable=0;
  for(const group of s.received){
   if(!registry.has(group))continue;
   seen.set(group,(seen.get(group)??0)+1);
   received++;
   if(s.eligible.has(group))comparable++;
  }
  return {index,comparable,review:received-comparable,missing:registry.size-received};
 });
 const complete=[...seen.values()].filter(n=>n===scopes.length).length;
 return {counts,complete,partial:seen.size-complete,absent:scopes.length?registry.size-seen.size:null};
}
