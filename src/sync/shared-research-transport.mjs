import {reviewDbInstant} from './review-db-instant.mjs';
// Candidate transport only. No client creation, secrets, storage, UI activation or private-table access.
// Caller must invalidate generation on sign-out or session change. DB RPC checks expected uid atomically.
import {prepareSharedText} from '../analysis/shared-knowledge-demo.mjs';
import {TOPICS,TICKERS} from '../analysis/knowledge-drafts.mjs';
import {parseResearchInstant as instant} from '../analysis/phase2-common-contracts.mjs';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const fields=['request_id','entry_kind','title','body','topic','ticker','source_module','published_date','parent_ids'];
const keys=[...fields,'id','author_id','created_at'];
function row(raw){
 req(raw&&Object.keys(raw).length===keys.length&&keys.every(k=>Object.hasOwn(raw,k))&&uuid(raw.id)&&uuid(raw.author_id),'서버 자료 형식 오류');
 const payload=prepareSharedText(Object.fromEntries(fields.map(k=>[k,raw[k]])),{consent:true});
 req(fields.every(k=>JSON.stringify(raw[k])===JSON.stringify(payload[k])),'서버 자료 규격 불일치');
 return {...payload,id:raw.id,author_id:raw.author_id,created_at:reviewDbInstant(raw.created_at)};
}
export function sharedSearchArgs(q={}){
 const allowed=['query','topic','author','from','to','ticker','module','limit'];
 req(q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).every(k=>allowed.includes(k)),'검색 조건 오류');
 const {query='',topic=null,author=null,from=null,to=null,ticker=null,module=null,limit=50}=q;
 req(typeof query==='string'&&query.length<=200&&(topic===null||TOPICS.includes(topic))&&(author===null||uuid(author))&&(ticker===null||TICKERS.includes(ticker))&&(module===null||(typeof module==='string'&&/^(0[1-9]|1[0-4])$/.test(module)))&&Number.isInteger(limit)&&limit>=1&&limit<=100,'검색 조건 오류');
 req((from===null||instant(from)!==null)&&(to===null||instant(to)!==null)&&(from===null||to===null||instant(from)<instant(to)),'검색 기간 오류');
 return {p_query:query.trim(),p_topic:topic,p_author:author,p_from:from,p_to:to,p_ticker:ticker,p_module:module,p_limit:limit};
}
export function createSharedResearchTransport(client,{enabled=false,expectedUserId,isCurrent}={}){
 req(enabled===true&&uuid(expectedUserId)&&typeof isCurrent==='function'&&typeof client?.auth?.getUser==='function'&&typeof client?.rpc==='function','공동 서버 연결 승인 및 인증 필요');
 let closed=false,busy=false;
 const current=()=>!closed&&isCurrent()===true;
 function check(){req(current(),'계정 또는 연결 변경');}
 async function verify(){
  check();const a=await client.auth.getUser();check();
  req(!a.error&&a.data?.user?.id===expectedUserId,'로그인 재확인 필요');
  const g=await client.rpc('investlab_shared_member_gate',{p_expected:expectedUserId});check();
  req(!g.error&&g.data===true,'등록 회원 권한 확인 실패');
 }
 async function search(q={}){
  const args=sharedSearchArgs(q);await verify();
  const r=await client.rpc('investlab_shared_search_v2',{p_expected:expectedUserId,...args});
  await verify();req(!r.error&&Array.isArray(r.data)&&r.data.length<=args.p_limit,'공동자료 조회 실패');
  const rows=r.data.map(row);req(new Set(rows.map(x=>x.id)).size===rows.length,'조회 자료 중복');
  return rows;
 }
 async function filteredSearch({query='',mode='all',limit=20,offset=0}={}){
  req(typeof query==='string'&&query.length<=200&&['all','saved','unread'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=100&&Number.isInteger(offset)&&offset>=0&&offset<=100000,'검색 조건 오류');
  await verify();
  const r=await client.rpc('investlab_shared_filtered_search_review',{p_expected:expectedUserId,p_query:query.trim(),p_mode:mode,p_limit:limit,p_offset:offset});
  await verify();req(!r.error&&Array.isArray(r.data)&&r.data.length<=limit,'공동자료 조회 실패');
  const rows=r.data.map(row);req(new Set(rows.map(x=>x.id)).size===rows.length,'조회 자료 중복');
  return rows;
 }
 async function linkedRows(entry,{direction='children',limit=20,offset=0}={}){
  req(entry&&uuid(entry.id)&&Array.isArray(entry.parent_ids)&&entry.parent_ids.every(uuid)&&['self','parents','children'].includes(direction)&&Number.isInteger(limit)&&limit>=1&&limit<=100&&Number.isInteger(offset)&&offset>=0&&offset<=100000,'연결 자료 조건 오류');
  await verify();
  const r=await client.rpc('investlab_shared_links_review',{p_expected:expectedUserId,p_entry:entry.id,p_direction:direction,p_limit:limit,p_offset:offset});
  await verify();req(!r.error&&Array.isArray(r.data)&&r.data.length<=limit,'연결 자료 조회 실패');
  const rows=r.data.map(row);req(new Set(rows.map(x=>x.id)).size===rows.length,'연결 자료 중복');
  req(rows.every(x=>direction==='self'?x.id===entry.id:direction==='parents'?entry.parent_ids.includes(x.id):x.id!==entry.id&&x.parent_ids.includes(entry.id)),'연결 관계 불일치');
  if(direction==='self'&&offset===0)req(rows.length===1,'원본 조회 누락');
  return rows;
 }
 async function publish(d,{consent=false}={}){
  const payload=prepareSharedText(d,{consent});req(!busy,'등록 처리 중');busy=true;
  try{
   await verify();
   // Once dispatched, a rejected/invalid response is not proof the transaction failed.
   try{
    const r=await client.rpc('investlab_shared_publish_v2',{p_expected:expectedUserId,p_payload:payload});
    await verify();
    if(r.error){if(r.error.code==='22023'||r.error.code==='23514'||r.error.code==='42501'||r.error.code==='23502'||r.error.code==='22P02')return {status:'rejected',requestId:payload.request_id};return {status:'uncertain',requestId:payload.request_id};}
    req(r.data&&Object.keys(r.data).length===2&&typeof r.data.duplicate==='boolean','등록 응답 오류');
    const saved=row(r.data.entry);req(saved.author_id===expectedUserId&&fields.every(k=>JSON.stringify(saved[k])===JSON.stringify(payload[k])),'등록 응답 불일치');
    return {status:'confirmed',duplicate:r.data.duplicate,entry:saved};
   }catch{return {status:'uncertain',requestId:payload.request_id};}
  }finally{busy=false;}
 }
 return Object.freeze({search,filteredSearch,linkedRows,publish,close:()=>{closed=true;}});
}
