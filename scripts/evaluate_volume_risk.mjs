import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {VOLUME_TICKERS,VOLUME_V5,analyzeVolume,evaluateVolume} from '../src/analysis/volume-risk-research.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8')),d=validateResearchDataset(await read(process.argv[2])),v=await read(process.argv[3]);
if(v.format!=='INVESTLAB_VOLUME_QUALITY_V1'||v.asOf!==d.asOf||v.sourceRun!==47607409680||v.modelAuthorized!==false||v.notificationsEnabled!==false||d.series.NDX?.status!=='ok')throw Error('volume provenance');
const out={format:'INVESTLAB_VOLUME_EVALUATION_V1',asOf:d.asOf,sourceRun:v.sourceRun,parameters:VOLUME_V5,retrospective:true,notificationsEnabled:false,modelAuthorized:false,series:{}};
for(const k of VOLUME_TICKERS){const s=d.series[k],q=v.series[k];if(s?.status!=='ok'||q?.status!=='RESEARCH_INPUT_ONLY'||q.modelAuthorized!==false){out.series[k]={status:'BLOCKED'};continue;}
 const current=analyzeVolume(s.rows,d.series.NDX.rows,q.researchRows,q.splitDates,{asOf:d.asOf}),evaluation=evaluateVolume(s.rows,d.series.NDX.rows,q.researchRows,q.splitDates,{asOf:d.asOf});
 const {outcomes,...metrics}=evaluation;out.series[k]={current,...metrics};console.log(JSON.stringify({ticker:k,status:current.status,...metrics}));
}
await writeFile(process.argv[4],JSON.stringify(out)+'\n');
