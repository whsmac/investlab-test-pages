import {validateReturnHorizons} from '../src/analysis/return-research-schema.mjs';
import {createHash} from 'node:crypto';
import {COMPOSITE_V2,LOGISTIC_V3} from '../src/analysis/composite-patterns.mjs';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
const digest=rows=>createHash('sha256').update(JSON.stringify(rows.map(r=>[r.date,r.close]))).digest('hex');
const keys=['NDX','SPX','TSLA','TQQQ','QLD','USD','BITU'];
export function freezeResearchObservation(input,evaluation,{modelCommit,expectedSourceRun=47607409680}={}){
 const data=validateResearchDataset(input);
 if(!/^[a-f0-9]{40}$/.test(modelCommit??'')||evaluation?.asOf!==data.asOf||evaluation.notificationsEnabled!==false||evaluation.sourceRun!==expectedSourceRun)throw Error('invalid frozen research provenance');
 const out={format:'INVESTLAB_SHADOW_OBSERVATION_V1',modelCommit,sourceRun:evaluation.sourceRun,asOf:data.asOf,parameters:COMPOSITE_V2,logisticParameters:LOGISTIC_V3,notificationsEnabled:false,series:{}};
 for(const key of keys){
  const s=data.series[key],r=evaluation.series[key];
  if(s?.status!=='ok'||!r?.analysis){out.series[key]={status:'UNAVAILABLE'};continue;}
  const tail=s.rows.slice(-60),score=r.logistic?.statistics?.experimentalScorePct??null,frequency=r.analysis.statistics?.observedCrashFrequencyPct??null;
  if([score,frequency].some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>100)))throw Error('invalid research score');
  const basis=s.rows.at(-1);
  if(r.analysis.observedThrough!==basis.date||(score!==null&&r.logistic.observedThrough!==basis.date))throw Error('observation date mismatch');
  out.series[key]={status:'FROZEN',priceBasis:s.priceBasis,observedThrough:basis.date,referenceClose:basis.close,tailStart:tail[0].date,tailCount:tail.length,tailDigest:digest(tail),inputDigest:digest(s.rows),v2Frequency:frequency,v3Score:score,...(Object.hasOwn(r,'returnHorizons')?{returnHorizons:validateReturnHorizons(r.returnHorizons)}:{}),readiness:'RESEARCH_ONLY'};
 }
 return out;
}
// Evaluates an already frozen observation, never re-estimates its score.
// A provider revision (including a retrospective split adjustment) blocks scoring.
export function matureResearchObservation(record,input){
 const data=validateResearchDataset(input);
 if(record?.format!=='INVESTLAB_SHADOW_OBSERVATION_V1'||record.notificationsEnabled!==false||record.parameters?.horizon!==20||record.parameters?.crashThresholdPct!==10||data.asOf<record.asOf)throw Error('invalid observation');
 const series={};
 for(const key of keys){
  const f=record.series[key],s=data.series[key];
  if(f?.status!=='FROZEN'||s?.status!=='ok'){series[key]={status:'UNAVAILABLE'};continue;}
  const tail=s.rows.filter(r=>r.date>=f.tailStart&&r.date<=f.observedThrough);
  if(s.priceBasis!==f.priceBasis||tail.length!==f.tailCount||digest(tail)!==f.tailDigest||tail.at(-1)?.close!==f.referenceClose){series[key]={status:'SOURCE_REVISION_OR_MISSING_PREFIX'};continue;}
  const future=s.rows.filter(r=>r.date>f.observedThrough);
  if(future.length<20){series[key]={status:'PENDING',observedSessions:future.length,requiredSessions:20};continue;}
  let low=0,lead=null;
  for(let i=0;i<20;i++){const r=100*(future[i].close/f.referenceClose-1);low=Math.min(low,r);if(lead===null&&r<=-10)lead=i+1;}
  series[key]={status:'MATURED',observedThrough:f.observedThrough,outcomeEnd:future[19].date,actual:Number(lead!==null),lead,worstFromStartPct:low,forwardReturnPct:100*(future[19].close/f.referenceClose-1),v2Frequency:f.v2Frequency,v3Score:f.v3Score};
  if(Object.hasOwn(f,'returnHorizons')){
   validateReturnHorizons(f.returnHorizons);
   series[key].returnOutcomes=Object.fromEntries([5,10,20].map(h=>{const values=future.slice(0,h).map(x=>100*(x.close/f.referenceClose-1));return [h,{outcomeEnd:future[h-1].date,finalReturnPct:values.at(-1),highestReturnPct:Math.max(0,...values),lowestReturnPct:Math.min(0,...values),positive:values.at(-1)>0,upsideTouched:values.some(x=>x>=10),downsideTouched:values.some(x=>x<=-10)}];}));
   series[key].returnHorizons=f.returnHorizons;
  }
 }
 return {format:'INVESTLAB_SHADOW_OUTCOME_V1',modelCommit:record.modelCommit,asOf:data.asOf,notificationsEnabled:false,series};
}
