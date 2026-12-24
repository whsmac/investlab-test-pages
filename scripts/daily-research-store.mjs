// Single-writer offline archive. No scheduler, credentials or network operations.
import fs,{mkdir,readFile,readdir,writeFile,link,unlink} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {advanceResearchArchive,assertDailyArchive,assertDailySummary,dailyProgress} from './daily-research-archive.mjs';

const read=async f=>JSON.parse(await readFile(f,'utf8'));
async function optional(file){
 try{return await read(file);}catch(error){if(error.code!=='ENOENT')throw error;return null;}
}
async function load(folder){
 const values={};
 for(const file of await readdir(folder)){
  if(!/^\d{4}-\d{2}-\d{2}\.json$/.test(file))throw Error('unexpected archive file');
  values[file.slice(0,10)]=await read(path.join(folder,file));
 }
 return values;
}

// Only transient local I/O failures may be retried. Never log paths or data.
export async function retryDailyWrite(stage,write,log=console.error){
 for(let attempt=1;;attempt++){
  try{return await write();}
  catch(error){
   const retry=attempt<3&&['EBUSY','EAGAIN','EMFILE','ENFILE'].includes(error.code);
   log(JSON.stringify({stage,attempt,code:error.code??'UNKNOWN',retry}));
   if(!retry)throw error;
   await delay(50*attempt);
  }
 }
}
async function publish(dir,file,value,stage,exclusive=false){
 const body=JSON.stringify(value,null,2)+'\n';
 await retryDailyWrite(stage,async()=>{
  // Keep temporary files outside dated folders so a process interruption
  // does not make the next archive scan reject the whole folder.
  const tmp=path.join(dir,'.writing-'+randomUUID());
  try{
   await writeFile(tmp,body,{flag:'wx'});
   if(exclusive)await link(tmp,file);
   else await fs.rename(tmp,file);
  }finally{
   await unlink(tmp).catch(error=>{if(error.code!=='ENOENT')console.error(JSON.stringify({stage:'cleanup',code:error.code}));});
  }
 });
}
const pending=(dir,record)=>path.join(dir,'.summary-'+createHash('sha256').update(JSON.stringify(record)).digest('hex')+'.json');

export async function runDailyArchive(dir,input,baseline,options){
 const recordDir=path.join(dir,'records'),outcomeDir=path.join(dir,'outcomes');
 const summaryFile=path.join(dir,'research-summary.json');
 await mkdir(recordDir,{recursive:true});await mkdir(outcomeDir,{recursive:true});
 const records=await load(recordDir),outcomes=await load(outcomeDir);
 // Refuse a broken historical link before publishing a recovered summary or new progress.
 assertDailyArchive(records,outcomes);
 const last=Object.keys(records).sort().at(-1);
 let summary=await optional(summaryFile);
 if(last){
  const record=records[last];
  // A record may have been installed before its summary. Only the exact
  // original run can finish that publication, never the retry's new scores.
  const file=pending(dir,record),saved=await optional(file);
  if(saved){
   if(!isDeepStrictEqual(saved.record,record))throw Error('pending daily record mismatch');
   assertDailySummary(record,saved.summary);
   if(summary?.observedThrough>last)throw Error('refusing summary rollback');
   if(summary?.observedThrough===last&&!isDeepStrictEqual(summary,saved.summary))
    throw Error('conflicting daily summary');
   if(summary?.observedThrough!==last)await publish(dir,summaryFile,saved.summary,'recover-summary');
   await publish(dir,path.join(dir,'monitoring.json'),dailyProgress(records,outcomes),'recover-monitoring');
   summary=saved.summary;
   await unlink(file);
  }
  assertDailySummary(record,summary);
 }
 const result=advanceResearchArchive({records,outcomes,summary},input,baseline,options);
 const key=result.monitoring.latestSession,record=result.records[key];
 // Outcomes belong only to previously frozen observations. Install them
 // before the new observation so a recovered summary always has its scores.
 for(const [date,row] of Object.entries(result.outcomes)){
  if(!isDeepStrictEqual(row,outcomes[date]))await publish(dir,path.join(outcomeDir,date+'.json'),row,'outcome');
 }
 if(result.appended){
  await publish(dir,pending(dir,record),{record,summary:result.summary},'prepare-summary');
  await publish(dir,path.join(recordDir,key+'.json'),record,'record',true);
 }
 if(result.appended)await publish(dir,summaryFile,result.summary,'summary');
 await publish(dir,path.join(dir,'monitoring.json'),result.monitoring,'monitoring');
 if(result.appended)await unlink(pending(dir,record));
 return result;
}
