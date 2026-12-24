import {SEP_ARCHIVE_ID,restoreApprovedSepArchive} from '../analysis/phase2-sep-revision-archive.mjs';
import {EVENT_ARCHIVE_TABLE} from '../sync/event-revision-archive-store.mjs';
// No writes, no new credentials, no user data outside this exact archive.
const requireMatch=ok=>{if(!ok)throw Error('기존 TEST 본인 판본 조회 불가');};
export async function readApprovedSepArchive(client,{asOf,isCurrent=()=>true,onOwner=()=>{}}={}){
 async function owner(expected){
  requireMatch(isCurrent());
  const {data,error}=await client.auth.getUser(),u=data?.user;
  requireMatch(!error&&typeof u?.id==='string'&&u.id.length>0&&u.is_anonymous!==true&&(!expected||u.id===expected)&&isCurrent());
  return u.id;
 }
 const user=await owner();onOwner(user);
 const {data,error}=await client.from(EVENT_ARCHIVE_TABLE)
  .select('user_id,archive_id,ordinal,row_key,previous_hash,row_hash,body_text')
  .eq('user_id',user).eq('archive_id',SEP_ARCHIVE_ID).order('ordinal',{ascending:true}).limit(3);
 requireMatch(!error&&isCurrent());
 const restored=await restoreApprovedSepArchive(data,{owner:user,asOf});
 await owner(user);
 return restored;
}
