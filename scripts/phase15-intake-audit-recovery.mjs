// Recover a complete, already-written diagnostic from a registered run if the
// process stopped before the cumulative checkpoint write. Never infer market
// values, actual storage or formal acceptance from diagnostic metadata.
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorText} from './phase15-local-input.mjs';
import {appendIntakeRunHistory,intakeRunRecord,mergeIntakeRunHistories,parseIntakeRunHistory} from './phase15-intake-run-history.mjs';
const LIMIT=2*1024*1024,MAX_READ=32*1024*1024;
const check=x=>{if(!x)throw Error('invalid-intake-audit-recovery');};
export async function recoverIntakeAuditHistory(initial,dirs,{now=new Date()}={}){
 const base=initial.history??null;
 const result=(status,extra={})=>({status,history:base,recovered:0,duplicates:0,stored:false,...extra});
 if(initial.status==='checkpoint-invalid')return result('prior-invalid-retained');
 if(!dirs.length)return result('not-configured');
 try{
  const unique=[...new Set(dirs)];
  check(unique.length<=129&&Number.isFinite(+now));
  const knownAt=now.toISOString();let history=base,recovered=0,duplicates=0,bytes=0;
  for(const dir of unique){
   await assertPrivateRunDir(dir);
   let body;
   try{body=await readCollectorText(join(dir,'tracker-intake-audit.json'),LIMIT,{privateFile:true});}
   catch(e){if(e.code==='ENOENT')continue;throw e;}
   bytes+=Buffer.byteLength(body);check(bytes<=MAX_READ);
   const audit=JSON.parse(body),record=intakeRunRecord(audit);
   check(record.completedAt<=knownAt);
   const before=new Set(history?.runs.map(r=>r.completedAt)??[]);
   // Each run may also retain a full cumulative index. Recover missing older
   // records from that index, only if it agrees with its own detailed audit.
   // An invalid or conflicting aggregate is not replaced by the last audit.
   let aggregate=null;
   try{
    const text=await readCollectorText(join(dir,'tracker-intake-run-history.json'),LIMIT,{privateFile:true});
    bytes+=Buffer.byteLength(text);check(bytes<=MAX_READ);
    aggregate=parseIntakeRunHistory(JSON.parse(text),Date.parse(record.completedAt));
    check(aggregate.runs.some(r=>r.completedAt===record.completedAt));
    appendIntakeRunHistory(aggregate,audit,{knownAt:record.completedAt});
   }catch(e){if(e.code!=='ENOENT')throw e;}
   history=appendIntakeRunHistory(history,audit,{knownAt});
   if(aggregate)history=mergeIntakeRunHistories([history,aggregate],{knownAt});
   check(Buffer.byteLength(JSON.stringify(history)+'\n')<=LIMIT);
   recovered+=history.runs.filter(r=>!before.has(r.completedAt)).length;
   if(before.has(record.completedAt))duplicates++;
  }
  return result(recovered?'recovered':duplicates?'already-indexed':'no-audit',{history,recovered,duplicates});
 }catch{return result('intake-audit-recovery-review-required');}
}
export const intakeAuditRecoverySummary=({status,recovered,duplicates})=>({status,recovered,duplicates,stored:false});
