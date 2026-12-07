import {isPredictionTicker} from '../src/analysis/prediction-scope.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {evaluateShortPatternPaths} from '../src/analysis/short-pattern-validation.mjs';
const d=validateResearchDataset(JSON.parse(await readFile(process.argv[2],'utf8')));
const report={format:'INVESTLAB_SHORT_PATTERN_VALIDATION_V1',asOf:d.asOf,retrospective:true,notificationsEnabled:false,series:{}};
for(const [ticker,s] of Object.entries(d.series)){
 if(!isPredictionTicker(ticker))continue;
 if(s.status!=='ok'){report.series[ticker]={status:'unavailable'};continue;}
 const results=[];for(const window of [5,20])for(const horizon of [5,10,20]){
 const {points,...summary}=evaluateShortPatternPaths(s.rows,{priceBasis:s.priceBasis,window,horizon});
 results.push(summary);console.log(JSON.stringify({ticker,...summary}));}
 report.series[ticker]={status:'ok',results};
}
await writeFile(process.argv[3],JSON.stringify(report)+'\n');
