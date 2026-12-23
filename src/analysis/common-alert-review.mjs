// Shared controller contract. No live API, persistence, scheduler or mail transport.
// The injected authority must claim atomically by authenticated user and KST server day.
import {alertView,kstAlertDay} from './phase2-alert-policy.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
// Transport retries in the local demo are folded only for identical primitive fields.
// A conflicting payload must never replace the original revision.
function demoRows(notices){
 const unique=new Map();
 for(const n of notices){
  const key=JSON.stringify([n.id,n.version]);
  const prior=unique.get(key);
  if(prior){
   const fields=Object.keys(n);
   req(fields.length===Object.keys(prior).length&&fields.every(k=>Object.hasOwn(prior,k)&&
    (n[k]===null||['string','number','boolean'].includes(typeof n[k]))&&Object.is(prior[k],n[k])),'동일 알림 버전 내용 충돌');
  }else unique.set(key,n);
 }
 return structuredClone([...unique.values()]);
}

function revisionHistory(snapshot){
 const {notices,userId,now,readVersions=[]}=snapshot;
 const read=new Set(readVersions.filter(x=>x?.userId===userId).map(x=>JSON.stringify([x.id,x.version])));
 const groups=new Map();
 for(const row of notices){
  if(instant(row.publishedAt)>instant(now))continue;
  if(!groups.has(row.id))groups.set(row.id,[]);
  groups.get(row.id).push({...row,read:read.has(JSON.stringify([row.id,row.version]))});
 }
 for(const revisions of groups.values())revisions.sort((a,b)=>b.version-a.version);
 return groups;
}
export function createCommonAlertController(authority,{userId,isCurrent}={}){
 req(typeof userId==='string'&&userId.length>0&&typeof isCurrent==='function'&&['snapshot','claim','ack','read'].every(k=>typeof authority?.[k]==='function'),'알림 연결 확인 필요');
 let generation=0,closed=false;
 const active=g=>!closed&&g===generation&&isCurrent()===true;
 function check(g){req(active(g),'알림 세션 변경');}
 async function refresh(){
  const g=++generation;check(g);const s=await authority.snapshot(userId);check(g);
  req(s.userId===userId,'알림 계정 불일치');
  let snapshot=s,v=alertView({...s,userId});let popup=[];
  if(v.requestServerClaim){
   const c=await authority.claim(userId,v.day);check(g);
   req(c?.userId===userId&&c.day===v.day&&typeof c.claimed==='boolean','알림 확인 기록 오류');
   // Claim consumes the day even if the snapshot changes or a response is lost.
   // Re-read authoritative state so stale or resolved versions cannot be displayed.
   const current=await authority.snapshot(userId);check(g);
   req(current.userId===userId,'알림 계정 불일치');
   snapshot=current;
   v=alertView({...current,userId});
   if(c.claimed&&v.day===c.day&&current.receipt?.day===c.day&&current.receipt.state==='shown'){
    popup=alertView({...current,userId,receipt:null}).popupCandidates;
   }
  }
  return {...v,popup,history:revisionHistory(snapshot),actualAlertsEnabled:false};
 }
 async function ack(day){const g=generation;check(g);await authority.ack(userId,day);check(g);}
 async function read(id,version){const g=generation;check(g);await authority.read(userId,id,version);check(g);}
 return {refresh,ack,read,close(){closed=true;generation++;}};
}
// Explicit synthetic fixture only. Shared instance can model concurrent tabs/accounts in tests.
export function createAlertDemoAuthority({now='2026-12-14T03:00:00Z',notices=[]}={}){
 req(instant(now)!==null,'fixture time');let clock=now,rows=demoRows(notices);
 const receipts=new Map(),reads=new Map();
 const key=(u,d)=>JSON.stringify([u,d]);
 const getRead=u=>reads.get(u)??[];
 return {setNow(v){req(instant(v)!==null&&instant(v)>=instant(clock),'fixture clock');clock=v;},setNotices(v){rows=demoRows(v);},
 async snapshot(userId){const day=kstAlertDay(clock);return {userId,now:clock,notices:structuredClone(rows),receipt:receipts.get(key(userId,day))??null,readVersions:structuredClone(getRead(userId))};},
 async claim(userId,day){req(day===kstAlertDay(clock),'claim day changed');const k=key(userId,day);const v=alertView({userId,now:clock,notices:rows,receipt:receipts.get(k)??null,readVersions:getRead(userId)});const claimed=v.requestServerClaim;if(claimed)receipts.set(k,{userId,day,state:'shown'});return {userId,day,claimed};},
 async ack(userId,day){const k=key(userId,day);req(day===kstAlertDay(clock)&&receipts.has(k),'receipt missing');receipts.set(k,{userId,day,state:'acknowledged'});},
 async read(userId,id,version){req(rows.some(n=>n.id===id&&n.version===version&&instant(n.publishedAt)<=instant(clock)),'notice missing');const a=getRead(userId);if(!a.some(r=>r.id===id&&r.version===version))reads.set(userId,[...a,{userId,id,version}]);}
 };
}
// Monday KST is a provisional week key, not an approved send weekday/time.
export function kstWeekKey(now){const d=new Date(kstAlertDay(now)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);}
export function weeklyReservationDecision({userId,now,scheduledAt,optedIn=false,report,previous=null}={}){
 req(typeof userId==='string'&&userId.length>0&&instant(now)!==null&&instant(scheduledAt)!==null,'주간 검토 조건 오류');
 const week=kstWeekKey(now),base={userId,week,reservationKey:JSON.stringify([userId,week]),sendEmail:false};
 const blocked=reason=>({...base,reserve:false,reason});
 if(optedIn!==true)return blocked('not-opted-in');
 if(kstWeekKey(scheduledAt)!==week||instant(now)<instant(scheduledAt))return blocked('not-due');
 if(!report||typeof report.id!=='string'||!report.id||!Number.isSafeInteger(report.version)||report.version<1||instant(report.asOf)===null||instant(report.asOf)>instant(now)||!['reviewed','insufficient'].includes(report.latestMarketReview))return blocked('report-not-ready');
 // Require an explicit fresh review at/after scheduled time; never infer a forecast.
 // Existing minimal synthetic caller may omit kind; full report packets must be weekly.
 if(Object.hasOwn(report,'kind')&&report.kind!=='weekly')return blocked('nonweekly-report');
 if(instant(report.asOf)<instant(scheduledAt))return blocked('latest-review-required');
 if(previous){
  req(previous.userId===userId&&previous.week===week&&Number.isSafeInteger(previous.attempts)&&previous.attempts>=1&&previous.attempts<=2&&['reserved','sent','uncertain','confirmed-not-sent'].includes(previous.status),'주간 예약 기록 오류');
  if(previous.status!=='confirmed-not-sent'||previous.attempts>=2)return blocked('already-reserved-or-uncertain');
  if(previous.reportId!==report.id||previous.reportVersion!==report.version)return blocked('report-version-conflict');
 }
 return {...base,reserve:true,reason:'eligible-review-only',record:{userId,week,reportId:report.id,reportVersion:report.version,attempts:(previous?.attempts??0)+1,status:'reserved'}};
}
// Synthetic in-memory reservation only. Actual implementation requires server atomic transaction.
export function createWeeklyDemoReservations(){
 const rows=new Map();
 return {reserve(input){const key=JSON.stringify([input.userId,kstWeekKey(input.now)]),previous=rows.get(key)??null;const r=weeklyReservationDecision({...input,previous});if(r.reserve)rows.set(key,r.record);return r;},
 settle(userId,week,status){const key=JSON.stringify([userId,week]),r=rows.get(key);req(r?.status==='reserved'&&['sent','uncertain','confirmed-not-sent'].includes(status),'예약 상태 오류');rows.set(key,{...r,status});}};
}


// 919 approval: on-demand screen presentation is independent of email preference/schedule.
// This decision is not a delivery receipt, reservation, notification push or operational alert.
export function weeklyScreenReviewDecision({now,report,requested=false}={}){
 req(instant(now)!==null,'화면 검토 시각 오류');
 const base={display:false,sendEmail:false,reserve:false,actualDelivery:false,automaticDisplay:false};
 if(requested!==true)return {...base,reason:'explicit-open-required'};
 if(!report||report.kind!=='weekly'||typeof report.id!=='string'||!report.id||!Number.isSafeInteger(report.version)||report.version<1||instant(report.asOf)===null||instant(report.asOf)>instant(now)||typeof report.end!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(report.end)||instant(report.end+'T00:00:00Z')===null||report.end>kstAlertDay(report.asOf)||report.synthetic!==true||report.modelEligible!==false||report.actualDelivery!==false||report.latestMarketReview!=='insufficient')return {...base,reason:'report-not-ready'};
 const stale=kstWeekKey(report.asOf)!==kstWeekKey(now)||report.end<new Date(Date.parse(kstAlertDay(now))-86400000).toISOString().slice(0,10);
 return {...base,display:true,stale,reason:stale?'historical-review-only':'screen-review-only'};
}

// Apply display preferences after the common popup decision. Muting general
// news never marks it read or changes active warnings and daily receipts.
export function alertDisplay(view,{general=true,headlines=true,unreadOnly=false}={}){
 req([general,headlines,unreadOnly].every(v=>typeof v==='boolean'),'알림 표시 설정 오류');
 const visible=view.latest.filter(row=>general||row.priority!=='general');
 const unread=visible.filter(row=>!view.history.get(row.id)[0].read);
 return {
  ...view,latest:unreadOnly?unread:visible,unreadCount:unread.length,
  headlineRows:headlines?visible:[],hiddenGeneral:view.latest.length-visible.length
 };
}
