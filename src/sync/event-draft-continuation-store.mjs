import {EVENT_ARCHIVE_TABLE} from './event-revision-archive-store.mjs';
import {EVENT_DRAFT_ARCHIVE,eventDraftEqual,reviewEventDraftRows,nextEventDraftRow} from '../analysis/phase2-event-draft-continuation.mjs';
const check=ok=>{if(!ok)throw Error('본인 초안 저장소·최신 판본을 확인하세요.');};
export function createEventDraftStore(client,{isCurrent=()=>true}={}){
 let busy=false;
 async function owner(expected){
  check(isCurrent());const a=await client.auth.getUser(),u=a.data?.user;
  check(!a.error&&u?.id&&u.is_anonymous!==true&&(!expected||u.id===expected)&&isCurrent());
  const {data,error}=await client.from('investlab_phase2_pilot_owner').select('user_id').eq('user_id',u.id).limit(2);
  check(!error&&Array.isArray(data)&&data.length===1&&data[0].user_id===u.id&&isCurrent());return u.id;
 }
 async function load(id){
  check(isCurrent());
  const {data,error}=await client.from(EVENT_ARCHIVE_TABLE).select('user_id,archive_id,ordinal,row_key,previous_hash,row_hash,body_text')
   .eq('user_id',id).eq('archive_id',EVENT_DRAFT_ARCHIVE).order('ordinal',{ascending:true}).limit(501);
  check(!error&&Array.isArray(data)&&data.length<=500&&isCurrent());await owner(id);return data;
 }
 async function operate(opts,action){
  check(opts?.consent===true&&!busy);busy=true;
  try{
   const id=await owner(),rows=await load(id);
   const before=await reviewEventDraftRows(rows,{...opts,owner:id});
   if(action==='read')return before;
   check(opts.checkpoint!==undefined&&eventDraftEqual(opts.checkpoint,before.checkpoint));
   const row=await nextEventDraftRow(rows,{...opts,owner:id,retire:action==='retire'});
   await owner(id);
   if(row){const {error}=await client.from(EVENT_ARCHIVE_TABLE).insert([row]);check(!error&&isCurrent());}
   // A simultaneous writer cannot replace the same ordinal. Never retry automatically.
   const verified=await reviewEventDraftRows(await load(id),{...opts,owner:id,checkpoint:row?{count:row.ordinal,headHash:row.row_hash}:before.checkpoint});
   check(verified.count===before.count+(row?1:0));
   return {...verified,added:row?1:0};
  }finally{busy=false;}
 }
 return {read:opts=>operate(opts,'read'),save:opts=>operate(opts,'save'),retire:opts=>operate(opts,'retire')};
}
