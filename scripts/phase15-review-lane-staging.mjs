// Persist each private review candidate as soon as its independent parser
// completes, rather than waiting for every later lane and batch finalization.
import {mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {writePrivatePendingCandidate} from './phase15-private-pending.mjs';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {planReviewReplay,reviewReplayState,REVIEW_STATE_FILE} from './phase15-review-replay.mjs';
const feeds=['cdx-note','finra','memory-spot','fng-source'];
const check=x=>{if(!x)throw Error('invalid-review-lane-stage');};
async function writeState(dir,state){
 const json=JSON.stringify(state);check(Buffer.byteLength(json)<=524288);
 const tmp=await mkdtemp(join(dir,'.review-lane-'));
 try{
  const path=join(tmp,REVIEW_STATE_FILE);await writeFile(path,json,{mode:0o600,flag:'wx'});await rename(path,join(dir,REVIEW_STATE_FILE));
 }finally{await rm(tmp,{recursive:true,force:true});}
}
export async function beginReviewLaneStaging(dir,store,{clock=()=>new Date()}={}){
 await assertPrivateRunDir(dir);check(typeof store?.prior==='function'&&typeof store?.save==='function');
 // Seed all feeds before the first delta; an early save must never remove
 // the valid carry of an unrelated, not-yet-processed feed.
 const items=Object.fromEntries(await Promise.all(feeds.map(async f=>[f,await store.prior(f)])));
 const done=new Set();let last=null;
 async function persist(){
  const state=reviewReplayState(items,clock());
  const signature=JSON.stringify(state.items);
  if(last?.signature===signature)return last.result;
  if(Object.keys(state.items).length)await writeState(dir,state);
  const result=await store.save(state,{runDir:dir});last={signature,result};return result;
 }
 async function record(feed,pending){
  check(feeds.includes(feed)&&!done.has(feed));
  const replay=planReviewReplay(feed,pending,items[feed]);done.add(feed);
  // The standalone delta is retained even if its rolling state cannot grow
  // (gap, revision/conflict capacity) or the persistent checkpoint fails.
  if(replay.pending)await writePrivatePendingCandidate(dir,feed,replay.pending);
  items[feed]=replay.carry;
  if(replay.pending||replay.carry)await persist();
  return replay.audit;
 }
 async function finish(){check(done.size===feeds.length);return persist();}
 return {record,finish};
}
