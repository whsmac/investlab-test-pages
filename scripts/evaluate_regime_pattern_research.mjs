import {isPredictionTicker} from '../src/analysis/prediction-scope.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {PROFILES,buildRegimeFeatures,researchRegimePatterns,evaluateForecast,scorePoints,selectProfiles} from '../src/analysis/regime-pattern-research.mjs';
const d=validateResearchDataset(JSON.parse(await readFile(process.argv[2],'utf8')));
const report={format:'INVESTLAB_REGIME_PATTERN_RESEARCH_V1',asOf:d.asOf,retrospective:true,notificationsEnabled:false,development:'2020-01-01 to 2023-12-31 (outcomes also inside)',validation:'2024-01-01 onward; previously examined historical period, not independent prospective evidence',selectionRule:'path >=2% and risk >=5% improvement against price and unconditional baseline on development; frozen before validation',series:{}};
for(const [ticker,s] of Object.entries(d.series)){
 if(!isPredictionTicker(ticker))continue;
 if(s.status!=='ok')continue;
 const f=buildRegimeFeatures(s.rows,{includeVolume:s.priceBasis!=='index_close'}),results=[];
 for(const window of [5,20]){
  const dev=[],validation=[],totals={dev:0,validation:0},features={dev:[0,0,0,0,0],validation:[0,0,0,0,0]};
  for(let i=window-1;i+20<f.length;i++){
   if(f[i].date<'2020-01-01')continue;
   const isDev=f[i+20].date<'2024-01-01',isVal=f[i].date>='2024-01-01';if(!isDev&&!isVal){i+=19;continue;}
   const key=isDev?'dev':'validation';totals[key]++;
   const r=researchRegimePatterns(f,{end:i,window});if(r?.baseline&&Object.values(r.models).every(Boolean)){
    const actual=Array.from({length:20},(_,j)=>100*(f[i+j+1].close/f[i].close-1));
    const p={date:f[i].date,through:f[i+20].date,regime:r.regime,available:r.available};
    for(const [name,m] of Object.entries({...r.models,baseline:r.baseline}))p[name]=evaluateForecast(m,actual,10);
    p.risk5=Object.fromEntries(Object.entries({...r.models,baseline:r.baseline}).map(([name,m])=>[name,evaluateForecast(m,actual,5)]));
    r.available.forEach((x,j)=>features[key][j]+=Number(x));(isDev?dev:validation).push(p);
   }
   i+=19;
  }
  const selected=selectProfiles(dev);
  const metrics=(points)=>Object.fromEntries([...Object.keys(PROFILES),'baseline'].map(k=>[k,scorePoints(points,k)]));
  const development=metrics(dev),heldout=metrics(validation),fivePct=metrics(validation.map(p=>p.risk5));
  const path=heldout[selected.path],risk=heldout[selected.risk],base=heldout.baseline,price=heldout.price;
  const pathPass=validation.length>=30&&path.mae<=.98*Math.min(base.mae,price.mae);
  const riskPass=validation.length>=30&&risk.tp+risk.fn>=10&&risk.brier<=.95*Math.min(base.brier,price.brier)&&risk.precision>=.5&&risk.recall>=.5&&risk.falsePositiveRate<=.3;
  const r={ticker,window,totals,features,devN:dev.length,validationN:validation.length,selected,development,heldout,fivePct,pathPass,riskPass,notificationsEnabled:false,independentProspectiveValidationRequired:true};
  results.push(r);console.log(JSON.stringify({ticker,window,devN:r.devN,validationN:r.validationN,selected,features,baseline:base,price,path,risk,pathPass,riskPass}));
 }
 report.series[ticker]=results;
}
await writeFile(process.argv[3],JSON.stringify(report)+'\n');
