import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import path from 'node:path';
import {advanceIndexForward} from './index-forward-protocol.mjs';
const [input,macro,archiveDir,modelCommit,runId]=process.argv.slice(2),root=path.resolve(archiveDir,'index-forward-v1'),rd=path.join(root,'records'),od=path.join(root,'outcomes');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
await mkdir(rd,{recursive:true});await mkdir(od,{recursive:true});
async function load(dir,re){const out={};for(const f of await readdir(dir)){if(!re.test(f))throw Error('unexpected archive file');out[f.slice(0,-5)]=await read(path.join(dir,f));}return out;}
const records=await load(rd,/^\d{4}-\d{2}-\d{2}\.json$/),outcomes=await load(od,/^\d{4}-\d{2}-\d{2}-(5|10|20)\.json$/);
let raw=null;try{raw=await read(macro);}catch(e){if(e.code!=='ENOENT')throw e;}
const r=advanceIndexForward({records,outcomes},await read(input),raw,{modelCommit,runId:Number(runId),recordedAt:new Date().toISOString()});
const json=x=>JSON.stringify(x,null,2)+'\n';
for(const [k,v] of Object.entries(r.records))if(!Object.hasOwn(records,k))await writeFile(path.join(rd,k+'.json'),json(v),{flag:'wx'});
for(const [k,v] of Object.entries(r.outcomes))if(!Object.hasOwn(outcomes,k))await writeFile(path.join(od,k+'.json'),json(v),{flag:'wx'});
await writeFile(path.join(root,'monitoring.json'),json(r.summary));
console.log('INDEX_FORWARD '+JSON.stringify({recordCount:r.summary.recordCount,latestSession:r.summary.latestSession,macroStatus:r.records[r.summary.latestSession].macroStatus,horizons:Object.fromEntries(Object.entries(r.summary.horizons).map(([h,x])=>[h,{matured:x.matured,nonoverlap:x.nonoverlap}]))}));
