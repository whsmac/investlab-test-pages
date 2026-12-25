// 23-179. Exact private append-only store, no credential creation, sharing, model or UPDATE/DELETE.
import {EVENT_REVISION_ARCHIVE_FORMAT,buildEventRevisionArchive,verifyEventRevisionArchive,planEventRevisionAppend,revisionArchiveBodyText} from '../analysis/phase2-event-revision-archive.mjs';
export const EVENT_ARCHIVE_TABLE='investlab_phase2_event_revision_archive';
const fail=()=>Error('본인 연구 판본 저장소·보존 기준점·계정 연결을 확인하세요.');
const req=ok=>{if(!ok)throw fail();};
const idOK=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id);
export function revisionInsertRows(archiveRows,user,archiveId){
 req(idOK(archiveId)&&typeof user==='string'&&user.length>0&&Array.isArray(archiveRows));
 return archiveRows.map(r=>({user_id:user,archive_id:archiveId,ordinal:r.ordinal,row_key:r.key,previous_hash:r.previousHash,row_hash:r.hash,body_text:revisionArchiveBodyText(r)}));
}
export async function restoreRevisionRows(rows,{archiveId,owner,checkpoint,...opts}){
 req(idOK(archiveId)&&Array.isArray(rows)&&rows.length>0&&rows.length<=500);
 const archiveRows=rows.map((r,i)=>{
  req(r?.archive_id===archiveId&&(owner===undefined||r.user_id===owner)&&r.ordinal===i+1&&typeof r.body_text==='string');
  const body=JSON.parse(r.body_text);
  const entry={key:r.row_key,ordinal:body.ordinal,number:body.number,previousHash:body.previousHash,entry:body.entry,hash:r.row_hash};
  req(r.previous_hash===entry.previousHash&&r.body_text===revisionArchiveBodyText(entry));
  return entry;
 });
 const archive={format:EVENT_REVISION_ARCHIVE_FORMAT,rows:archiveRows,checkpoint:{count:archiveRows.length,headHash:archiveRows.at(-1).hash}};
 const restored=await verifyEventRevisionArchive(archive,{...opts,...(checkpoint===undefined?{}:{checkpoint})});
 return {archive,...restored};
}
export function createEventRevisionStore(client,{isCurrent=()=>true,onOwner=()=>{}}={}){
 let busy=false;
 async function owner(expected){
  req(isCurrent());
  const a=await client.auth.getUser(),u=a.data?.user;
  req(!a.error&&u?.id&&u.is_anonymous!==true&&(!expected||u.id===expected)&&isCurrent());
  const {data,error}=await client.from('investlab_phase2_pilot_owner').select('user_id').eq('user_id',u.id).limit(2);
  req(!error&&Array.isArray(data)&&data.length===1&&data[0].user_id===u.id&&isCurrent());
  onOwner(u.id);return u.id;
 }
 async function rows(user,archiveId){
  req(idOK(archiveId)&&isCurrent());
  const {data,error}=await client.from(EVENT_ARCHIVE_TABLE).select('user_id,archive_id,ordinal,row_key,previous_hash,row_hash,body_text')
   .eq('user_id',user).eq('archive_id',archiveId).order('ordinal',{ascending:true}).limit(501);
  req(!error&&Array.isArray(data)&&data.length<=500&&isCurrent());return data;
 }
 async function load(archiveId,opts,user){
  const current=await rows(user,archiveId);
  const result=current.length?await restoreRevisionRows(current,{...opts,archiveId,owner:user}):null;
  req(!opts.checkpoint||result);
  await owner(user);return result;
 }
 return Object.freeze({
  async read(archiveId,opts){req(opts?.consent===true&&!busy);busy=true;try{const user=await owner();return await load(archiveId,opts,user);}finally{busy=false;}},
  async append(archiveId,packet,opts){
   req(opts?.consent===true&&!busy&&idOK(archiveId));busy=true;
   try{
    const user=await owner();
    const current=await load(archiveId,opts,user),next=await buildEventRevisionArchive(packet,opts);
    if(current)req(current.retainedPrefixComplete&&opts.checkpoint);
    else req(opts.checkpoint===undefined);
    const additions=current?(await planEventRevisionAppend(current.archive,packet,{...opts,checkpoint:opts.checkpoint})).additions:next.rows;
    await owner(user);
    if(additions.length){
     const {error}=await client.from(EVENT_ARCHIVE_TABLE).insert(revisionInsertRows(additions,user,archiveId));
     req(!error&&isCurrent());
    }
    const restored=await load(archiveId,{...opts,checkpoint:next.checkpoint},user);
    req(restored?.retainedPrefixComplete&&restored.count===next.rows.length);
    return {...restored,added:additions.length};
   }finally{busy=false;}
  }
 });
}
