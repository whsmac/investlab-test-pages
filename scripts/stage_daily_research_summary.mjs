import {validateReturnResearch} from '../src/analysis/return-research-schema.mjs';
import {validateResearchSummary,TICKERS} from '../src/analysis/research-dashboard.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const [archive,baseline,expectedModel,legacyModel]=process.argv.slice(2);
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const original=validateResearchSummary(await read(baseline));
const updated=validateResearchSummary(await read(archive+'/research-summary.json')),progress=await read(archive+'/monitoring.json');
if(![expectedModel,legacyModel].includes(updated.modelCommit)||updated.observedThrough<original.observedThrough||updated.historicalMetricAsOf!==original.observedThrough||updated.historicalMetricSourceRun!==original.sourceRun||progress.format!=='INVESTLAB_SHADOW_PROGRESS_V1'||progress.notificationsEnabled!==false||progress.latestSession!==updated.observedThrough||progress.overlappingWindows!==true||!Number.isSafeInteger(progress.recordCount)||progress.recordCount<1)throw Error('daily snapshot provenance mismatch');
for(const k of TICKERS){
 const s=updated.series[k],b=original.series[k],p=progress.byTicker?.[k];
 if(s.v2Status!=='RESEARCH_BLOCKED'||s.v3Status!=='RESEARCH_BLOCKED'||JSON.stringify(s.v2Metrics)!==JSON.stringify(b.v2Metrics)||JSON.stringify(s.v3Metrics)!==JSON.stringify(b.v3Metrics)||!p||!Number.isSafeInteger(p.recorded)||!Number.isSafeInteger(p.matured)||p.matured<0||p.recorded<p.matured||p.recorded>progress.recordCount)throw Error('daily snapshot review mismatch');
}
const originalReturns=original.returnResearch?validateReturnResearch(original.returnResearch,original.observedThrough):null;
if(updated.returnResearch){
 const r=validateReturnResearch(updated.returnResearch,updated.observedThrough);
 if(!originalReturns||r.sourceRun!==updated.sourceRun||r.performanceAsOf!==originalReturns.performanceAsOf)throw Error('return provenance mismatch');
 for(const k of TICKERS)if(JSON.stringify(r.series[k].performance)!==JSON.stringify(originalReturns.series[k].performance))throw Error('return historical performance changed');
}else if(originalReturns&&updated.observedThrough===originalReturns.observedThrough){
 updated.returnResearch=originalReturns; // previously tested snapshot, not a new daily observation
}else if(originalReturns){
 throw Error('new archive observation lacks return distribution');
}
await writeFile(baseline,JSON.stringify({...updated,shadowProgress:progress},null,2)+'\n');
console.log('Verified daily research snapshot',updated.observedThrough,'records',progress.recordCount);
