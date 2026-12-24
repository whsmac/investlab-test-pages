import {isPredictionTicker,isPrimaryPredictionTicker} from '../src/analysis/prediction-scope.mjs';
import {analyzeReturnDistribution} from '../src/analysis/return-distribution.mjs';
import {validateReturnResearch} from '../src/analysis/return-research-schema.mjs';
import {analyzeComposite,analyzeLogistic,COMPOSITE_V2,LOGISTIC_V3} from '../src/analysis/composite-patterns.mjs';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {validateResearchSummary,TICKERS} from '../src/analysis/research-dashboard.mjs';
import {freezeResearchObservation,matureResearchObservation} from './pattern-shadow-protocol.mjs';
const isoDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const ny=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute};};
export function buildDailyObservation(input,base,{modelCommit,runId,recordedAt}={}){
 const d=validateResearchDataset(input);validateResearchSummary(base);
 if(!sha(modelCommit)||!Number.isSafeInteger(runId)||runId<=0||!Number.isFinite(Date.parse(recordedAt))||!isoDay(d.nextSession))throw Error('daily provenance invalid');
 const stamp=ny(recordedAt),last=d.series.NDX?.last;
 if(!isoDay(last)||d.asOf>=d.nextSession||stamp.day<=last||stamp.day>d.nextSession||(stamp.day===d.nextSession&&stamp.time>='09:30'))throw Error('observation not recorded before next trading session');
 for(const k of TICKERS){const s=d.series[k];if(isPrimaryPredictionTicker(k)&&(s?.status!=='ok'||s.last!==last||s.last>d.asOf))throw Error('complete aligned session required: '+k);}
 if(last<base.observedThrough)throw Error('daily history older than baseline');
 const market=d.series.NDX.rows,e={asOf:d.asOf,sourceRun:runId,notificationsEnabled:false,series:{}};
 const summary={...structuredClone(base),asOf:d.asOf,observedThrough:last,sourceRun:runId,modelCommit,recordedAt,historicalMetricSourceRun:base.historicalMetricSourceRun??base.sourceRun,historicalMetricAsOf:base.historicalMetricAsOf??base.observedThrough,notificationsEnabled:false};
 const returnBase=base.returnResearch?validateReturnResearch(base.returnResearch,base.observedThrough):null;
 if(returnBase)summary.returnResearch={...structuredClone(returnBase),asOf:d.asOf,observedThrough:last,sourceRun:runId};
 for(const k of TICKERS){
  const s0=d.series[k];if(!isPredictionTicker(k)||s0?.status!=='ok'||s0.last!==last){const s=summary.series[k];Object.assign(s,{observedThrough:null,v2:null,v3:null,matches:0,training:0,v2Status:'RESEARCH_BLOCKED',v3Status:'RESEARCH_BLOCKED'});s.issues=[...new Set([...s.issues,isPredictionTicker(k)?'CURRENT_SAMPLE_INSUFFICIENT':'PREDICTION_SCOPE_EXCLUDED'])];if(returnBase)summary.returnResearch.series[k]={...structuredClone(returnBase.series[k]),observedThrough:last,notificationsEnabled:false,matches:0,horizons:null,status:isPredictionTicker(k)?'UNAVAILABLE':'EXCLUDED'};continue;}
  const rows=d.series[k].rows,analysis=analyzeComposite(rows,market,{asOf:d.asOf}),logistic=analyzeLogistic(rows,market,{asOf:d.asOf});
  e.series[k]={analysis,logistic};
  if(returnBase){const returns=analyzeReturnDistribution(rows,market,{asOf:d.asOf});summary.returnResearch.series[k]={...returns,performance:structuredClone(returnBase.series[k].performance)};e.series[k].returnHorizons=returns.horizons;}
  const s=summary.series[k];s.observedThrough=last;s.v2=analysis.statistics?.observedCrashFrequencyPct??null;s.v3=logistic.statistics?.experimentalScorePct??null;s.matches=analysis.matchCount??0;s.training=logistic.trainingCount??0;s.v2Status='RESEARCH_BLOCKED';s.v3Status='RESEARCH_BLOCKED';
  s.issues=[...new Set([...s.issues,'INDEPENDENT_VALIDATION_REQUIRED'])];
 }
 const record={...freezeResearchObservation(d,e,{modelCommit,expectedSourceRun:runId}),recordedAt,session:last,nextSession:d.nextSession,observationMode:'DAILY_RESEARCH_ONLY'};
 if(returnBase)validateReturnResearch(summary.returnResearch,last);
 validateResearchSummary(summary);return {record,summary};
}
export function assertDailySummary(record,summary){
 validateResearchSummary(summary);
 if(summary.observedThrough!==record.session||
    ['asOf','sourceRun','modelCommit','recordedAt'].some(k=>summary[k]!==record[k]))
  throw Error('daily record and summary mismatch');
 for(const [ticker,f] of Object.entries(record.series)){
  if(f.status!=='FROZEN')continue;
  const row=summary.series[ticker];
  if(row?.observedThrough!==f.observedThrough||row.v2!==f.v2Frequency||row.v3!==f.v3Score)
   throw Error('daily score and summary mismatch');
 }
}
// Existing records and matured outcomes are append-only, never revised by a later run.
export function advanceResearchArchive(archive,input,base,options){
 const daily=buildDailyObservation(input,base,options),key=daily.record.session;
 const records={...archive.records},outcomes=structuredClone(archive.outcomes),previous=Object.keys(records).sort().at(-1);
 if(previous&&key<previous)throw Error('out-of-order research session');
 const appended=!Object.hasOwn(records,key);
 if(appended)records[key]=daily.record;
 for(const [day,record] of Object.entries(records)){
  const result=matureResearchObservation(record,input);
  const saved=outcomes[day]??{};
  for(const [k,s] of Object.entries(result.series)){
   if(saved[k]?.status==='MATURED')continue;
   // Keep only final scored results; unresolved vendor revisions stay pending.
   if(s.status==='MATURED')saved[k]={...s,scoredAt:options.recordedAt,scoredRun:options.runId};
  }
  if(Object.keys(saved).length)outcomes[day]=saved;
 }
 const summary=appended?daily.summary:archive.summary;
 if(!summary)throw Error('duplicate session without prior summary');
 assertDailySummary(records[key],summary);
 const monitoring=dailyProgress(records,outcomes);
 return {records,outcomes,summary,monitoring,appended};
}
export function dailyProgress(records,outcomes){
 const key=Object.keys(records).sort().at(-1);
 const byTicker=Object.fromEntries(TICKERS.map(k=>{
  const n=Object.values(records).filter(r=>r.series[k]?.status==='FROZEN').length;
  const m=Object.values(outcomes).filter(r=>r[k]?.status==='MATURED').length;
  return [k,{recorded:n,matured:m}];
 }));
 return {format:'INVESTLAB_SHADOW_PROGRESS_V1',latestSession:key,recordCount:Object.keys(records).length,notificationsEnabled:false,byTicker,overlappingWindows:true};
}
