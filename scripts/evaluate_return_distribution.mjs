import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {analyzeReturnDistribution,evaluateReturnDistribution} from '../src/analysis/return-distribution.mjs';
const data=validateResearchDataset(JSON.parse(await readFile(process.argv[2],'utf8'))),market=data.series.NDX;
if(market?.status!=='ok')throw Error('NDX required');
const out={format:'INVESTLAB_RETURN_RESEARCH_V1',asOf:data.asOf,observedThrough:market.last,sourceRun:47607409680,retrospective:true,notificationsEnabled:false,series:{}};
for(const [ticker,s] of Object.entries(data.series)){
 if(s.status!=='ok'){out.series[ticker]={status:'UNAVAILABLE',horizons:null,performance:null};continue;}
 const a=analyzeReturnDistribution(s.rows,market.rows,{asOf:data.asOf}),e=evaluateReturnDistribution(s.rows,market.rows,{asOf:data.asOf});
 const performance=Object.fromEntries(Object.entries(e.horizons).map(([h,x])=>[h,{eligible:x.eligible,similar:x.similar,baseline:x.baseline}]));
 out.series[ticker]={...a,performance};
 console.log(JSON.stringify({ticker,status:a.status,matches:a.matches,distribution:a.horizons?.[20]??null,performance:performance[20]}));
}
await writeFile(process.argv[3],JSON.stringify(out)+'\n');
