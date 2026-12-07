import {isPredictionTicker} from '../src/analysis/prediction-scope.mjs';
// Paired retrospective research: same dated evaluation cases for both methods.
import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {buildTechnicalFeatures,compareTechnicalPatterns} from '../src/analysis/technical-patterns.mjs';
const d=validateResearchDataset(JSON.parse(await readFile(process.argv[2],'utf8')));
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const report={format:'INVESTLAB_TECHNICAL_CORRESPONDENCE_EVALUATION_V1',asOf:d.asOf,retrospective:true,notificationsEnabled:false,series:{}};
for(const [ticker,s] of Object.entries(d.series)){
 if(!isPredictionTicker(ticker))continue;
 if(s.status!=='ok')continue;
 const f=buildTechnicalFeatures(s.rows,{includeVolume:s.priceBasis!=='index_close'}),results=[];
 for(const window of [5,20]){
  const horizon=20,points=[];let total=0,technicalEligible=0,priceEligible=0,volumeEligible=0;
  for(let i=window-1;i+horizon<f.length;i++){
   if(f[i].date<'2020-01-01')continue;total++;
   const opts={asOf:f[i].date,priceBasis:s.priceBasis,window,horizon,crashThresholdPct:10};
   const p=compareTechnicalPatterns(f,{...opts,method:'price'}),t=compareTechnicalPatterns(f,{...opts,method:'technical'});
   if(p.statistics)priceEligible++;if(t.statistics)technicalEligible++;if(t.statistics&&t.volumeUsed)volumeEligible++;
   if(p.statistics&&t.statistics){
    const actual=Array.from({length:horizon},(_,j)=>100*(f[i+j+1].close/f[i].close-1)),event=Number(actual.some(v=>v<=-10));
    const evaluate=r=>{const prob=r.statistics.observedCrashFrequencyPct/100;return {mae:avg(actual.map((v,j)=>Math.abs(v-r.statistics.medianPathPct[j]))),brier:(prob-event)**2,alert:prob>=.3}};
    points.push({date:f[i].date,through:f[i+horizon].date,event,price:evaluate(p),technical:evaluate(t)});
   }
   i+=horizon-1;
  }
  const score=k=>{let tp=0,fp=0,tn=0,fn=0;for(const p of points){if(p[k].alert&&p.event)tp++;else if(p[k].alert)fp++;else if(p.event)fn++;else tn++;}return {mae:avg(points.map(p=>p[k].mae)),brier:avg(points.map(p=>p[k].brier)),tp,fp,tn,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,falsePositiveRate:fp+tn?fp/(fp+tn):null};};
  const result={ticker,window,horizon,total,priceEligible,technicalEligible,volumeEligible,paired:points.length,price:score('price'),technical:score('technical'),notificationsEnabled:false};results.push(result);console.log(JSON.stringify(result));
 }
 report.series[ticker]=results;
}
await writeFile(process.argv[3],JSON.stringify(report)+'\n');
