// Recover only previously generated public-reference metadata in registered
// private runs. No network, source approval, market observations or receipts.
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorText} from './phase15-local-input.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
const LIMIT=2*1024*1024,MAX_READ=32*1024*1024;
const check=x=>{if(!x)throw Error('invalid-public-history-recovery');};
const same=(a,b)=>a&&JSON.stringify(a.references)===JSON.stringify(b.references)&&JSON.stringify(a.days)===JSON.stringify(b.days);
export async function recoverPublicHistory(initial,dirs,{now=new Date()}={}){
 const base=initial.history??null;
 const result=(status,extra={})=>({status,history:base,recovered:0,duplicates:0,stored:false,...extra});
 if(initial.status==='checkpoint-invalid')return result('prior-invalid-retained');
 if(!dirs.length)return result('not-configured');
 try{
  const unique=[...new Set(dirs)],knownAt=now.toISOString();
  check(unique.length<=129);
  let history=base,recovered=0,duplicates=0,bytes=0;
  for(const dir of unique){
   await assertPrivateRunDir(dir);
   let body;
   try{body=await readCollectorText(join(dir,'tracker-public-research-history.json'),LIMIT,{privateFile:true});}
   catch(e){if(e.code==='ENOENT')continue;throw e;}
   bytes+=Buffer.byteLength(body);check(bytes<=MAX_READ);
   const prior=parsePublicResearchHistory(JSON.parse(body),+now);
   const merged=history?mergePublicResearchHistory([history,prior],{knownAt}):prior;
   check(Buffer.byteLength(JSON.stringify(merged)+'\n')<=LIMIT);
   if(same(history,merged))duplicates++;else{recovered++;history=merged;}
  }
  return result(recovered?'recovered':duplicates?'already-contained':'no-history',{history,recovered,duplicates});
 }catch{return result('public-history-recovery-review-required');}
}
export const publicHistoryRecoverySummary=({status,recovered,duplicates})=>({status,recovered,duplicates,stored:false});
