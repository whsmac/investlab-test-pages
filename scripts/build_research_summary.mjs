import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchSummary,TICKERS} from '../src/analysis/research-dashboard.mjs';
const [evalFile,recordFile,outFile]=process.argv.slice(2);
const e=JSON.parse(await readFile(evalFile,'utf8')),r=JSON.parse(await readFile(recordFile,'utf8'));
if(e.format!=='INVESTLAB_COMPOSITE_V2_RESEARCH'||r.format!=='INVESTLAB_SHADOW_OBSERVATION_V1'||e.notificationsEnabled!==false||r.notificationsEnabled!==false||e.sourceRun!==r.sourceRun||e.asOf!==r.asOf)throw Error('source mismatch');
const metric=(p,k)=>({n:p?.eligible??0,recall:p?.[k]?.recall??null,precision:p?.[k]?.precision??null,falsePositiveRate:p?.[k]?.falsePositiveRate??null,brier:p?.[k]?.brier??null,baselineBrier:p?.volatility?.brier??null});
const summary={format:'INVESTLAB_RESEARCH_DASHBOARD_V1',asOf:e.asOf,observedThrough:Object.values(r.series).map(s=>s.observedThrough).filter(Boolean).sort().at(-1),sourceRun:r.sourceRun,modelCommit:r.modelCommit,notificationsEnabled:false,retrospective:true,series:{}};
for(const k of TICKERS){
 const a=e.series[k],f=r.series[k],v2=a?.readiness,v3=a?.logisticReadiness;
 if(v2?.notificationsEnabled===true||v3?.notificationsEnabled===true)throw Error('unexpected activation');
 summary.series[k]={observedThrough:f?.observedThrough??null,v2:f?.v2Frequency??null,v3:f?.v3Score??null,matches:a?.analysis?.matchCount??0,training:a?.logistic?.trainingCount??0,v2Status:v2?.status??'RESEARCH_BLOCKED',v3Status:v3?.status??'RESEARCH_BLOCKED',issues:[...new Set([...(v2?.issues??['CURRENT_SAMPLE_INSUFFICIENT']),...(v3?.issues??['CURRENT_SAMPLE_INSUFFICIENT'])])],v2Metrics:metric(a?.logisticPaired,'v2'),v3Metrics:metric(a?.logisticPaired,'v3')};
}
validateResearchSummary(summary);
await writeFile(outFile,JSON.stringify(summary)+'\n');
