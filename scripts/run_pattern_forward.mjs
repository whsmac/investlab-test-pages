import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import path from 'node:path';
import {advancePatternArchive} from './pattern-forward-protocol.mjs';
const [input,archiveDir,modelCommit,runId]=process.argv.slice(2);
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const root=path.resolve(archiveDir,'pattern-forward-v1'),rd=path.join(root,'records'),od=path.join(root,'outcomes');
await mkdir(rd,{recursive:true});await mkdir(od,{recursive:true});
async function load(dir,re){const out={};for(const f of await readdir(dir)){if(!re.test(f))throw Error('unexpected prospective archive file');out[f.slice(0,-5)]=await read(path.join(dir,f));}return out;}
const records=await load(rd,/^\d{4}-\d{2}-\d{2}\.json$/),outcomes=await load(od,/^\d{4}-\d{2}-\d{2}-(5|10|20)\.json$/);
const result=advancePatternArchive({records,outcomes},await read(input),{modelCommit,runId:Number(runId),recordedAt:new Date().toISOString()});
const json=x=>JSON.stringify(x,null,2)+'\n';
for(const [k,v] of Object.entries(result.records))if(!Object.hasOwn(records,k))await writeFile(path.join(rd,k+'.json'),json(v),{flag:'wx'});
for(const [k,v] of Object.entries(result.outcomes))if(!Object.hasOwn(outcomes,k))await writeFile(path.join(od,k+'.json'),json(v),{flag:'wx'});
await writeFile(path.join(root,'monitoring.json'),json(result.progress));
console.log(JSON.stringify({recordCount:result.progress.recordCount,latestSession:result.progress.latestSession,horizons:Object.fromEntries(Object.entries(result.progress.horizons).map(([h,v])=>[h,{matured:v.matured,nonoverlapping:v.nonoverlapping}])),notificationsEnabled:false}));
