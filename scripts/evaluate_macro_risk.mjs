import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {analyzeMacro,evaluateMacro,validateMacroData,MACRO_V4} from '../src/analysis/macro-risk-research.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8')),data=validateResearchDataset(await read(process.argv[2])),raw=await read(process.argv[3]);
const out={format:'INVESTLAB_MACRO_EVALUATION_V1',asOf:data.asOf,sourceRun:47607409680,parameters:MACRO_V4,retrospective:true,notificationsEnabled:false,series:{}};
if(raw.series?.VIX?.status!=='ok'||raw.series?.TNX?.status!=='ok'){
 out.status='SOURCE_UNAVAILABLE';out.reason=Object.fromEntries(Object.entries(raw.series??{}).map(([k,v])=>[k,v.status]));console.log(JSON.stringify(out));await writeFile(process.argv[4],JSON.stringify(out)+'\n');process.exit(0);
}
const m=validateMacroData(raw,data.asOf),market=data.series.NDX;if(market?.status!=='ok')throw Error('NDX required');
const macro={VIX:m.series.VIX.rows,TNX:m.series.TNX.rows};out.status='RESEARCH_ONLY';out.sourceCoverage=Object.fromEntries(Object.entries(m.series).map(([k,v])=>[k,{count:v.count,first:v.first,last:v.last,missingEquitySessions:v.missingEquitySessions,unit:v.unit}]));
for(const [ticker,s] of Object.entries(data.series)){
 if(s.status!=='ok')continue;
 const current=analyzeMacro(s.rows,market.rows,macro,{asOf:data.asOf}),evaluation=evaluateMacro(s.rows,market.rows,macro,{asOf:data.asOf});
 const {outcomes,...metrics}=evaluation;out.series[ticker]={current,...metrics};console.log(JSON.stringify({ticker,currentStatus:current.status,n:metrics.eligible,paired:metrics.paired,regimeCounts:Object.fromEntries(Object.entries(metrics.regimes).map(([k,v])=>[k,v.n]))}));
}
await writeFile(process.argv[4],JSON.stringify(out)+'\n');console.log(JSON.stringify(out));
