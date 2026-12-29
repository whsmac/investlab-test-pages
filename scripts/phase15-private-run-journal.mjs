// Registered private run directories, not receipts. No filesystem discovery.
// A run is registered before any candidate files are written, so interruption
// or a retained previous pointer cannot strand newly staged originals.
import {mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {join,basename,dirname} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
export const RUN_JOURNAL_FILE='pending-private-runs.json';
const MAX_RUNS=128,validName=x=>typeof x==='string'&&/^il-daily-[a-zA-Z0-9]{6}$/.test(x);
const check=x=>{if(!x)throw Error('invalid-private-run-journal');};
export async function readRunJournal(dir){
 if(!dir)return {status:'not-configured',names:[]};
 try{
  await assertPrivateRunDir(dir);
  let r;try{r=await readCollectorJson(join(dir,RUN_JOURNAL_FILE),32768,{privateFile:true});}
  catch(e){if(e.code==='ENOENT')return {status:'journal-empty',names:[]};throw e;}
  check(r&&Object.keys(r).length===4&&r.format==='P15_PRIVATE_RUN_JOURNAL_1'&&r.stored===false&&r.formalOutcome===null&&
   Array.isArray(r.names)&&r.names.length<=MAX_RUNS&&r.names.every(validName)&&new Set(r.names).size===r.names.length);
  return {status:r.names.length?'journal-pending':'journal-empty',names:r.names};
 }catch{return {status:'journal-invalid-or-unreadable',names:[]};}
}
// Only caller holding the existing review-state lock may write the journal.
export async function writeRunJournal(dir,names){
 await assertPrivateRunDir(dir);
 check(Array.isArray(names)&&names.length<=MAX_RUNS&&names.every(validName)&&new Set(names).size===names.length);
 const temp=await mkdtemp(join(dir,'.phase15-run-journal-'));
 try{
  const path=join(temp,RUN_JOURNAL_FILE);
  await writeFile(path,JSON.stringify({format:'P15_PRIVATE_RUN_JOURNAL_1',names,stored:false,formalOutcome:null})+'\n',{mode:0o600,flag:'wx'});
  await rename(path,join(dir,RUN_JOURNAL_FILE));
 }finally{await rm(temp,{recursive:true,force:true});}
}
export function journalRunName(dir,path){check(dirname(path)===dir&&validName(basename(path)));return basename(path);}
export function recoveryDirectories(dir,selected,journal){
 return [...new Set([...(selected?[selected]:[]),...journal.names.map(n=>join(dir,n))])];
}
