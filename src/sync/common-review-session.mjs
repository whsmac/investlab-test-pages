// Disabled by default. Existing authenticated client injected, no storage or client creation.
import {reviewDbInstant} from './review-db-instant.mjs';
import {kstAlertDay,alertView} from '../analysis/phase2-alert-policy.mjs';
import {createSharedResearchTransport} from './shared-research-transport.mjs';
import {prepareLinkedResearch} from '../analysis/linked-research-compose.mjs';
const req=(v,m='서버 연결 확인 필요')=>{if(!v)throw Error(m);};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const version=v=>Number.isSafeInteger(v)&&v>=1;
const text=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
const kinds=['daily','weekly','monthly','custom'];
export function reviewReportArgs(q={}){
 req(q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).every(k=>['kind','from','to','query','limit'].includes(k)),'검색 조건 오류');
 const {kind=null,from=null,to=null,query='',limit=20}=q;
 req((kind===null||kinds.includes(kind))&&(from===null||day(from))&&(to===null||day(to))&&(!from||!to||from<=to)&&typeof query==='string'&&query.length<=200&&Number.isInteger(limit)&&limit>=1&&limit<=50,'검색 조건 오류');
 return {p_kind:kind,p_from:from,p_to:to,p_query:query.trim(),p_limit:limit};
}
function noticeSnapshot(s,user){
 req(exact(s,['userId','now','notices','readVersions','receipt','researchOnly'])&&s.userId===user&&s.researchOnly===true&&Array.isArray(s.notices)&&s.notices.length<=500&&Array.isArray(s.readVersions)&&s.readVersions.length<=500,'알림 응답 오류');
 const now=reviewDbInstant(s.now),notices=s.notices.map(n=>{
  req(exact(n,['id','version','priority','status','publishedAt','title','body','module'])&&uuid(n.id)&&version(n.version)&&['important','warning','general'].includes(n.priority)&&['active','resolved'].includes(n.status)&&text(n.title,160)&&text(n.body,2000)&&typeof n.module==='string'&&/^(0[89]|1[0-4])$/.test(n.module),'알림 자료 오류');
  const publishedAt=reviewDbInstant(n.publishedAt);req(publishedAt<=now,'미래 알림');return {...n,publishedAt};
 });
 req(new Set(notices.map(n=>n.id)).size===notices.length,'알림 중복');
 const reads=s.readVersions.map(r=>{req(exact(r,['userId','id','version'])&&r.userId===user&&notices.some(n=>n.id===r.id&&n.version===r.version),'열람 기록 오류');return {...r};});
 req(new Set(reads.map(r=>r.id)).size===reads.length,'열람 중복');
 if(s.receipt!==null)req(exact(s.receipt,['userId','day','state'])&&s.receipt.userId===user&&s.receipt.day===kstAlertDay(now)&&['shown','acknowledged'].includes(s.receipt.state),'팝업 기록 오류');
 return {userId:user,now,notices,readVersions:reads,receipt:s.receipt?{...s.receipt}:null,researchOnly:true};
}
function reportRows(s,user,args){
 req(exact(s,['userId','now','reports','researchOnly'])&&s.userId===user&&s.researchOnly===true&&Array.isArray(s.reports)&&s.reports.length<=args.p_limit,'보고서 응답 오류');
 const now=reviewDbInstant(s.now),rows=s.reports.map(r=>{
  req(exact(r,['id','version','kind','period_start','period_end','reviewed_at','title','body','latest_market_review','research_only'])&&uuid(r.id)&&version(r.version)&&kinds.includes(r.kind)&&day(r.period_start)&&day(r.period_end)&&r.period_start<=r.period_end&&text(r.title,160)&&text(r.body,30000)&&r.latest_market_review==='insufficient'&&r.research_only===true,'보고서 자료 오류');
  const reviewed_at=reviewDbInstant(r.reviewed_at);req(reviewed_at<=now&&r.period_end<=kstAlertDay(reviewed_at)&&(!args.p_kind||r.kind===args.p_kind)&&(!args.p_from||r.period_end>=args.p_from)&&(!args.p_to||r.period_start<=args.p_to),'보고서 기준 불일치');
  return {...r,reviewed_at};
 });
 req(new Set(rows.map(r=>r.id+':'+r.version)).size===rows.length,'보고서 중복');return rows;
}
export function createCommonReviewSession(client,{enabled=false,expectedUserId,isCurrent,onInvalidate=()=>{}}={}){
 req(enabled===true&&uuid(expectedUserId)&&typeof isCurrent==='function'&&typeof onInvalidate==='function'&&typeof client?.auth?.getUser==='function'&&typeof client?.auth?.onAuthStateChange==='function'&&typeof client?.rpc==='function','서버 연결 승인 및 로그인 필요');
 let closed=false,sub=null,busy=false;const current=()=>!closed&&isCurrent()===true;
 const shared=createSharedResearchTransport(client,{enabled:true,expectedUserId,isCurrent:current});
 function close(){if(closed)return;closed=true;shared.close();sub?.unsubscribe();onInvalidate();}
 function check(){req(current(),'계정 또는 연결 변경');}
 async function verify(){check();const a=await client.auth.getUser();check();req(!a.error&&a.data?.user?.id===expectedUserId,'로그인 재확인 필요');const b=await client.rpc('investlab_notice_gate_review',{p_expected:expectedUserId});check();req(!b.error&&b.data===true,'회원 권한 확인 실패');}
 // Synchronous callback only; all non-initial auth changes require a fresh binding.
 const result=client.auth.onAuthStateChange((event,session)=>{if(event!=='INITIAL_SESSION'||session?.user?.id!==expectedUserId)close();});
 sub=result?.data?.subscription;req(typeof sub?.unsubscribe==='function','세션 감시 연결 실패');if(closed)sub.unsubscribe();
 async function invoke(name,args,decode){check();try{await verify();const r=await client.rpc(name,{p_expected:expectedUserId,...args});await verify();req(!r.error,'서버 응답 미확인');return decode(r.data);}catch{close();throw Error('서버 연결 또는 응답 확인 실패 · 화면 초기화 및 재확인 필요');}}
 async function mutation(name,args,decode){req(!busy,'서버 처리 중');busy=true;try{return await invoke(name,args,decode);}finally{busy=false;}}
 function owner(u){req(u===expectedUserId,'계정 불일치');}
 const authority={
  snapshot(u){owner(u);return invoke('investlab_notice_snapshot_review',{},s=>noticeSnapshot(s,u));},
  claim(u,d){owner(u);req(day(d),'일자 오류');return mutation('investlab_claim_daily_alert_review',{p_day:d},r=>{req(exact(r,['userId','day','claimed'])&&r.userId===u&&r.day===d&&typeof r.claimed==='boolean');return {...r};});},
  ack(u,d){owner(u);req(day(d),'일자 오류');return mutation('investlab_notice_ack_review',{p_day:d},r=>{req(r===true,'확인 미완료');return true;});},
  read(u,id,v){owner(u);req(uuid(id)&&version(v),'알림 선택 오류');return mutation('investlab_notice_read_review',{p_id:id,p_version:v},r=>{req(r===true);return true;});}
 };
 const preference=r=>{req(exact(r,['userId','optedIn','deliveryEnabled'])&&r.userId===expectedUserId&&typeof r.optedIn==='boolean'&&r.deliveryEnabled===false,'수신 설정 응답 오류');return {optedIn:r.optedIn,deliveryEnabled:false};};
 return Object.freeze({authority:Object.freeze(authority),
  async previewAlerts(){const s=await authority.snapshot(expectedUserId);return {...alertView(s),actualAlertsEnabled:false,showPopup:false};},
  reports(q){const args=reviewReportArgs(q);return invoke('investlab_report_search_review',args,r=>reportRows(r,expectedUserId,args));},
  getPreference(){return invoke('investlab_weekly_preference_review',{p_opted_in:null},preference);},
  setPreference(optedIn,{confirmed=false}={}){req(typeof optedIn==='boolean'&&confirmed===true,'수신 설정 직접 확인 필요');return mutation('investlab_weekly_preference_review',{p_opted_in:optedIn},r=>{const p=preference(r);req(p.optedIn===optedIn);return p;});},
  personalStates(ids){
   req(Array.isArray(ids)&&ids.length<=100&&ids.every(uuid)&&new Set(ids).size===ids.length,'자료 선택 오류');
   const wanted=new Set(ids);
   return invoke('investlab_shared_personal_state_review',{p_entries:[...ids]},rows=>{
    req(Array.isArray(rows)&&rows.length===wanted.size,'개인 상태 응답 누락');
    const seen=new Set();
    for(const r of rows){req(exact(r,['entry_id','saved','has_read'])&&wanted.has(r.entry_id)&&!seen.has(r.entry_id)&&typeof r.saved==='boolean'&&typeof r.has_read==='boolean','개인 상태 응답 오류');seen.add(r.entry_id);}
    return rows.map(r=>({...r}));
   });
  },
  setInterest(id,saved){req(uuid(id)&&typeof saved==='boolean','관심자료 선택 오류');return mutation('investlab_shared_set_interest_review',{p_entry:id,p_saved:saved},r=>{req(r===saved,'관심자료 저장 확인 실패');return r;});},
  markSharedRead(id){req(uuid(id),'열람 자료 선택 오류');return mutation('investlab_shared_mark_read_review',{p_entry:id},r=>{req(r===true,'열람 저장 확인 실패');return true;});},
  recordSharedView(id,requestId){req(uuid(id)&&uuid(requestId),'열람 요청 오류');return mutation('investlab_shared_record_view_review',{p_entry:id,p_request:requestId},r=>{req(r===true,'조회 기록 확인 실패');return true;});},
  sharedActivity(id){
   req(uuid(id),'자료 선택 오류');
   const counts=['viewCount','uniqueReaders','feedbackCount','discussionParticipants','derivedCount'];
   return invoke('investlab_shared_activity_review',{p_entry:id},r=>{
    req(exact(r,['entryId',...counts,'researchImportance','modelEligible'])&&r.entryId===id&&counts.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.discussionParticipants<=r.feedbackCount&&r.researchImportance===null&&r.modelEligible===false,'활동 통계 응답 오류');
    return {...r};
   });
  },
  async searchShared(q){try{return await shared.search(q);}catch{close();throw Error('공동자료 조회 확인 실패');}},
  async publishLinkedShared(draft,{parent,additionalParents=[],consent=false}={}){
   const payload=prepareLinkedResearch(draft,{parent,additionalParents,consent});
   req(!busy,'서버 처리 중');busy=true;
   try{
    await verify();
    const result=await shared.publish(payload,{consent:true});
    if(result.status==='uncertain'){close();return result;}
    await verify();return result;
   }catch{close();return {status:'uncertain',requestId:payload.request_id};}
   finally{busy=false;}
  },
  async linkedShared(entry,q){try{return await shared.linkedRows(entry,q);}catch{close();throw Error('연결 자료 조회 확인 실패');}},
  async filteredShared(q){try{return await shared.filteredSearch(q);}catch{close();throw Error('공동자료 조회 확인 실패');}},
  close});
}
