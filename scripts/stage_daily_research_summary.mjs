import {validateResearchSummary,TICKERS} from '../src/analysis/research-dashboard.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const [archive,baseline,expectedModel]=process.argv.slice(2);
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const original=validateResearchSummary(await read(baseline));
const updated=validateResearchSummary(await read(archive+'/research-summary.json')),progress=await read(archive+'/monitoring.json');
if(updated.modelCommit!==expectedModel||updated.observedThrough<original.observedThrough||updated.historicalMetricAsOf!==original.observedThrough||updated.historicalMetricSourceRun!==original.sourceRun||progress.format!=='INVESTLAB_SHADOW_PROGRESS_V1'||progress.notificationsEnabled!==false||progress.latestSession!==updated.observedThrough||progress.overlappingWindows!==true||!Number.isSafeInteger(progress.recordCount)||progress.recordCount<1)throw Error('daily snapshot provenance mismatch');
for(const k of TICKERS){
 const s=updated.series[k],b=original.series[k],p=progress.byTicker?.[k];
 if(s.v2Status!=='RESEARCH_BLOCKED'||s.v3Status!=='RESEARCH_BLOCKED'||JSON.stringify(s.v2Metrics)!==JSON.stringify(b.v2Metrics)||JSON.stringify(s.v3Metrics)!==JSON.stringify(b.v3Metrics)||!p||!Number.isSafeInteger(p.recorded)||!Number.isSafeInteger(p.matured)||p.matured<0||p.recorded<p.matured||p.recorded>progress.recordCount)throw Error('daily snapshot review mismatch');
}
await writeFile(baseline,JSON.stringify({...updated,shadowProgress:progress},null,2)+'\n');
console.log('Verified daily research snapshot',updated.observedThrough,'records',progress.recordCount);
