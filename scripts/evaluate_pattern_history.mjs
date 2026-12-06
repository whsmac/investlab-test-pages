import {readFile,writeFile} from 'node:fs/promises';
import {analyzeHistoricalPatterns} from '../src/analysis/historical-patterns.mjs';
import {walkForward} from '../src/analysis/pattern-walkforward.mjs';
const input=JSON.parse(await readFile(process.argv[2],'utf8'));
if(input.format!=='INVESTLAB_PATTERN_RESEARCH_V1'||input.database_writes!==0)throw Error('research input invalid');
const results={format:'INVESTLAB_PATTERN_EVALUATION_V1',asOf:input.asOf,researchOnly:true,series:{}};
for(const [key,s] of Object.entries(input.series)){
 if(s.status!=='ok'){results.series[key]={status:'unavailable',reason:s.reason};continue;}
 const analysis=analyzeHistoricalPatterns(s.rows,{asOf:input.asOf,priceBasis:s.priceBasis});
 const evaluation=walkForward(s.rows,{priceBasis:s.priceBasis});
 results.series[key]={status:analysis.status,analysis,evaluation};
 console.log(JSON.stringify({ticker:key,status:analysis.status,observations:s.count,matches:analysis.matchCount,eligible:evaluation.eligible,total:evaluation.total,pattern:evaluation.pattern,baseline:evaluation.baseline}));
}
await writeFile(process.argv[3],JSON.stringify(results)+'\n');
