// User-selected metadata only; never calls a source, writes storage or grants acceptance.
import {intakeRoutePlan,intakeAuditFeeds} from './phase15-intake-route-plan.mjs';
import {safeTrackerAuditUrl} from './phase15-tracker-http-route.mjs';
import {isoDay} from './phase15-account-daily.mjs';
const plan=intakeRoutePlan(),byId=new Map(plan.map(r=>[r.id,r]));
const validToken=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(x);
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const check=x=>{if(!x)throw Error('invalid-intake-audit-preview');};
function date(x,at){
 if(x===null)return null;
 check(typeof x==='string');
 if(isoDay(x)||/^20\d\d-(0[1-9]|1[0-2])$/.test(x)){check(x<=at.slice(0,x.length));return x;}
 check(/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00$/.test(x)&&Number.isFinite(Date.parse(x))&&Date.parse(x)<=Date.parse(at)&&new Date(Date.parse(x)+8*3600000).toISOString().slice(0,19)===x.slice(0,19));return x;
}
export function parseIntakeAuditPreview(raw,now=Date.now()){
 const p=raw?.trackerAudit??raw;
 check(p?.format==='P15_TRACKER_INTAKE_AUDIT_1'&&p.stored===false&&p.formalOutcome===null&&utc(p.completedAt)&&Date.parse(p.completedAt)<=now&&Array.isArray(p.items)&&p.items.length===plan.length);
 const result=new Map();
 for(const r of p.items){
  const def=byId.get(r?.id);check(def&&!result.has(r.id)&&r.stored===false&&r.formalOutcome===null&&Array.isArray(r.checks)&&r.checks.length<=150);
  const feeds=intakeAuditFeeds(def);
  const checks=r.checks.map(c=>{
   check(c&&feeds.includes(c.feed)&&validToken(c.status)&&c.stored===false&&['shared-feed','indicator'].includes(c.scope));
   check(['보고','추정','보고/추정','보고/환산 추정'].includes(c.kind));
   check(c.httpStatus===null||Number.isInteger(c.httpStatus)&&c.httpStatus>=300&&c.httpStatus<=599);
   check(c.retrievedAt===null||utc(c.retrievedAt)&&Date.parse(c.retrievedAt)<=Date.parse(p.completedAt));
   const period=c.period??null;check(period===null||typeof period==='string'&&/^20\d\d-Q[1-4]$/.test(period)&&period<=p.completedAt.slice(0,4)+'-Q'+Math.ceil(Number(p.completedAt.slice(5,7))/3));
   const omittedWindows=c.omittedWindows??0;check(Number.isSafeInteger(omittedWindows)&&omittedWindows>=0);
   const peerAt=c.peerRetrievedAt??null;check(peerAt===null||utc(peerAt)&&Date.parse(peerAt)<=Date.parse(p.completedAt));
   return {feed:c.feed,status:c.status,scope:c.scope,httpStatus:c.httpStatus,kind:c.kind,sourceUrl:safeTrackerAuditUrl(c.sourceUrl),
    peerSourceUrl:safeTrackerAuditUrl(c.peerSourceUrl),peerRetrievedAt:peerAt,period,omittedWindows,membership:date(c.membership??null,p.completedAt),
    observation:date(c.observation,p.completedAt),sourceThrough:date(c.sourceThrough,p.completedAt),publishedOn:date(c.publishedOn,p.completedAt),retrievedAt:c.retrievedAt};
  });
  result.set(r.id,checks);
 }
 return {completedAt:p.completedAt,items:result};
}
export function createIntakeAuditPreview({clock=Date.now,onChange=()=>{}}={}){
 let state={status:'idle',data:null},generation=0;
 async function open(file){
  const g=++generation;state={status:'loading',data:null};onChange();
  try{
   check(file&&/\.json$/i.test(file.name)&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=2*1024*1024);
   const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
   const parsed=parseIntakeAuditPreview(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),clock());
   if(g!==generation)return;state={status:'ready',data:parsed};
  }catch{if(g!==generation)return;state={status:'error',data:null};}
  onChange();
 }
 function clear({notify=true}={}){generation++;state={status:'idle',data:null};if(notify)onChange();}
 return {view:()=>state,open,clear};
}
export function intakeAuditSummary(reader,id){
 const state=reader.view();if(!state.data)return null;
 const checks=state.data.items.get(id);if(!checks)return null;
 if(!checks.length)return '선택한 계정 수집 진단에 해당 경로 근거 없음 · 별도 경로/미점검';
 return checks.map(c=>[c.feed,c.scope==='shared-feed'?'공용 경로':'지표 경로',c.status,c.kind,c.sourceUrl?'출처 '+c.sourceUrl:null,c.peerSourceUrl?'짝 원천 '+c.peerSourceUrl:null,c.peerRetrievedAt?'짝 원천 조회 '+c.peerRetrievedAt:null,c.period?'대상 분기 '+c.period:null,c.membership?'구성 기준 '+c.membership:null,c.omittedWindows?'추가 구간 '+c.omittedWindows+'개 원본 진단 참조':null,c.httpStatus===402?'HTTP 402 결제 요구':c.httpStatus?'HTTP '+c.httpStatus:null,c.observation?'관측 '+c.observation:null,c.sourceThrough?'원천 범위 '+c.sourceThrough:null,c.publishedOn?'발표 '+c.publishedOn:null,c.retrievedAt?'조회 '+c.retrievedAt:null].filter(Boolean).join(' · ')).join(' / ')+' · 계정 저장 확인 아님';
}
