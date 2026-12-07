import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {validateAttempt,SOURCE_KEYS} from '../src/analysis/index-operations.mjs';
const [priceFile,macroFile,archive,jobStatus,prices,legacy,pattern,macro,indexFreeze,indexAppend]=process.argv.slice(2);
const known=v=>['success','failure','skipped','cancelled'].includes(v)?v:'unknown';
async function read(p){try{return JSON.parse(await readFile(p,'utf8'));}catch{return null;}}
const price=await read(priceFile),m=await read(macroFile),sources={};
for(const k of SOURCE_KEYS){const input=k==='NDX'||k==='SPX'?price:m,s=input?.series?.[k];const last=s?.last??s?.rows?.at(-1)?.date;
 sources[k]=s?.status==='ok'&&typeof last==='string'?{status:'ok',last}:s?.status==='unavailable'?{status:'unavailable',last:null}:{status:'unknown',last:null};}
const a=validateAttempt({format:'INVESTLAB_INDEX_OPS_ATTEMPT_V1',runId:Number(process.env.GITHUB_RUN_ID),attempt:Number(process.env.GITHUB_RUN_ATTEMPT),checkedAt:new Date().toISOString(),jobStatus:known(jobStatus),steps:{prices:known(prices),legacy:known(legacy),pattern:known(pattern),macro:known(macro),indexFreeze:known(indexFreeze),indexAppend:known(indexAppend)},sources});
const dir=path.join(archive,'index-operations-v1');await mkdir(dir,{recursive:true});await writeFile(path.join(dir,a.runId+'-'+a.attempt+'.json'),JSON.stringify(a)+'\n',{flag:'wx'});console.log('INDEX_OPERATIONS',a.runId,a.attempt,a.jobStatus,a.steps.indexAppend);
