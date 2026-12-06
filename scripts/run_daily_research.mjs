import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import path from 'node:path';
import {advanceResearchArchive} from './daily-research-archive.mjs';
const [historyFile,baselineFile,archiveDir,modelCommit,runId]=process.argv.slice(2);
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const dir=path.resolve(archiveDir),recordDir=path.join(dir,'records'),outcomeDir=path.join(dir,'outcomes');
await mkdir(recordDir,{recursive:true});await mkdir(outcomeDir,{recursive:true});
async function load(folder){const result={};for(const f of await readdir(folder)){if(!/^\d{4}-\d{2}-\d{2}\.json$/.test(f))throw Error('unexpected archive file');result[f.slice(0,10)]=await read(path.join(folder,f));}return result;}
const records=await load(recordDir),outcomes=await load(outcomeDir);
let summary=null;try{summary=await read(path.join(dir,'research-summary.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
const result=advanceResearchArchive({records,outcomes,summary},await read(historyFile),await read(baselineFile),{modelCommit,runId:Number(runId),recordedAt:new Date().toISOString()});
const json=x=>JSON.stringify(x,null,2)+'\n';
for(const [key,r] of Object.entries(result.records))if(!Object.hasOwn(records,key))await writeFile(path.join(recordDir,key+'.json'),json(r),{flag:'wx'});
for(const [key,r] of Object.entries(result.outcomes))if(JSON.stringify(r)!==JSON.stringify(outcomes[key]))await writeFile(path.join(outcomeDir,key+'.json'),json(r));
if(result.appended)await writeFile(path.join(dir,'research-summary.json'),json(result.summary));
await writeFile(path.join(dir,'monitoring.json'),json(result.monitoring));
console.log(JSON.stringify({session:result.monitoring.latestSession,records:result.monitoring.recordCount,appended:result.appended,byTicker:result.monitoring.byTicker,notificationsEnabled:false}));
