import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {analyzeComposite,compositeWalkForward,pairedComparison,scoreResearch,COMPOSITE_V2} from '../src/analysis/composite-patterns.mjs';
import {walkForward} from '../src/analysis/pattern-walkforward.mjs';
import {reviewPatternReadiness} from '../src/analysis/pattern-readiness.mjs';
const data=validateResearchDataset(JSON.parse(await readFile(process.argv[2],'utf8')));
const market=data.series.NDX;if(market?.status!=='ok')throw Error('NDX required');
const out={format:'INVESTLAB_COMPOSITE_V2_RESEARCH',sourceRun:47607409680,asOf:data.asOf,parameters:COMPOSITE_V2,retrospective:true,notificationsEnabled:false,series:{}};
for(const [ticker,s] of Object.entries(data.series)){
 if(s.status!=='ok'){out.series[ticker]={status:'unavailable'};continue;}
 const analysis=analyzeComposite(s.rows,market.rows,{asOf:data.asOf}),v2=compositeWalkForward(s.rows,market.rows,{asOf:data.asOf}),v1=walkForward(s.rows,{priceBasis:s.priceBasis}),paired=pairedComparison(v1,v2);
 const performance={eligible:v2.eligible,coverage:v2.coverage,pattern:scoreResearch(v2.outcomes,'frequency'),baseline:scoreResearch(v2.outcomes,'volatilityFrequency')};
 const readiness=reviewPatternReadiness(analysis,performance);
 out.series[ticker]={analysis,performance,paired,readiness,outcomes:v2.outcomes,v1Coverage:v1.coverage};
 console.log(JSON.stringify({ticker,status:analysis.status,matches:analysis.matchCount,total:v2.total,eligible:v2.eligible,v1Eligible:v1.eligible,paired:paired.eligible,v1:paired.v1,v2:paired.v2,unconditional:paired.unconditional,volatility:paired.volatility,readiness:readiness.status,issues:readiness.issues}));
}
await writeFile(process.argv[3],JSON.stringify(out)+'\n');
