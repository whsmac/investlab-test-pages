/* Volatile local research library. Imported review claims are historical, never approvals. */
(function(root){
"use strict";
const core=typeof module!=="undefined"&&module.exports?require("./research-ai-core.js"):root.INVESTLAB_RESEARCH;
const NOTE="INVESTLAB_RESEARCH_NOTE_V1",LIB="INVESTLAB_RESEARCH_LIBRARY_V1";
const kinds=["reported_actual","official_guidance","confirmed_event","risk_disclosure","external_estimate","unverified_claim"];
const states=["numeric_match","numeric_mismatch","needs_review","legacy_period_unconfirmed"];
const publicCodes=["GOOGL","AMZN","META","CRWV"];
const fail=m=>{throw Error(m)};
function fields(o,req,opt=[]){if(!o||typeof o!=="object"||Array.isArray(o)||!req.every(k=>Object.hasOwn(o,k))||Object.keys(o).some(k=>!req.includes(k)&&!opt.includes(k)))fail("연구노트 필드 오류")}
function canonical(o){if(Array.isArray(o))return "["+o.map(canonical).join(",")+"]";if(o!==null&&typeof o==="object")return "{"+Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+canonical(o[k])).join(",")+"}";return JSON.stringify(o)}
function guards(o){if(o.actual_alerts_enabled!==false||o.database_writes!==0||o.portfolio_writes!==0)fail("연구 전용 파일이 아닙니다")}
function validateNote(n,db){
 fields(n,["format","reviewed_by_user","narrative_verified","eligible_for_risk_signal","claims","actual_alerts_enabled","database_writes","portfolio_writes"]);
 guards(n);if(n.format!==NOTE||n.reviewed_by_user!==true||n.narrative_verified!==false||n.eligible_for_risk_signal!==false||!Array.isArray(n.claims)||n.claims.length<1||n.claims.length>30)fail("연구노트 형식 오류");
 const rawKeys=["original_id","original_issuer","claim","source_urls","numeric"];
 const summaries=n.claims.map((r,i)=>{
  fields(r,["id","issuer","asserted_kind","status","reference","reviewed_by_user","narrative_verified","eligible_for_risk_signal"],rawKeys);
  if(r.id!=="note-"+(i+1)||!(r.issuer===null||publicCodes.includes(r.issuer))||!kinds.includes(r.asserted_kind)||!states.includes(r.status)||r.reviewed_by_user!==true||r.narrative_verified!==false||r.eligible_for_risk_signal!==false)fail("검토 기록 형식 오류");
  if(r.reference!==null){
   const x=r.reference;fields(x,["accession","source_url","metric","period_start","period_end","unit","scope","reviewed_value"]);
   const fact=db.records.find(f=>f.issuer===r.issuer&&f.accession===x.accession&&f.source_url===x.source_url&&f.scope===x.scope);
   const p=fact?.periods.find(p=>p.start===x.period_start&&p.end===x.period_end);
   if(!p||!["cash_investment","operating_cashflow"].includes(x.metric)||x.unit!=="USD_millions"||p[x.metric]!==x.reviewed_value)fail("현재 공식 참조와 일치하지 않는 저장 기록");
  }
  const count=rawKeys.filter(k=>Object.hasOwn(r,k)).length;
  if(count!==0&&count!==rawKeys.length)fail("원문 필드 누락");
  let current=null;
  if(count){
   const c={id:r.original_id,issuer:r.original_issuer,kind:r.asserted_kind,claim:r.claim,source_urls:r.source_urls};
   if(r.numeric!==null)c.numeric=r.numeric;
   const expectedIssuer=publicCodes.includes(c.issuer)?c.issuer:null;
   if(expectedIssuer!==r.issuer)fail("원문 기업 코드 불일치");
   current=core.preview(JSON.stringify({format:c.numeric&&!Object.hasOwn(c.numeric,"period_start")?core.V1:core.V2,claims:[c]}),db)[0];
  }
  return {id:r.id,issuer:r.issuer,previous_status:r.status,current_status:current?.status||"historical_only",current_reference:current?.reference||null,raw_present:count>0,original_id:count?r.original_id:null,original_issuer:count?r.original_issuer:null,claim:count?r.claim:null,reviewed_in_this_session:false,eligible_for_risk_signal:false};
 });
 return {note:n,summaries};
}
function empty(){return {format:LIB,notes:[],actual_alerts_enabled:false,database_writes:0,portfolio_writes:0}}
function parse(raw,db){const o=core.strictParse(raw);
 if(o.format===NOTE)return [validateNote(o,db).note];
 fields(o,["format","notes","actual_alerts_enabled","database_writes","portfolio_writes"]);guards(o);
 if(o.format!==LIB||!Array.isArray(o.notes)||o.notes.length>30)fail("공동 연구 파일 형식 오류");
 return o.notes.map(n=>validateNote(n,db).note);
}
function merge(lib,incoming,db){
 const old=parse(JSON.stringify(lib),db),seen=new Set(old.map(canonical)),next=[...old];let duplicates=0,added=0;
 for(const n of incoming){validateNote(n,db);const key=canonical(n);if(seen.has(key)){duplicates++;continue}seen.add(key);next.push(JSON.parse(JSON.stringify(n)));added++}
 const result={...empty(),notes:next};
 if(next.length>30||next.reduce((n,p)=>n+p.claims.length,0)>300||new TextEncoder().encode(JSON.stringify(result)).length>65536)fail("연구 파일 용량 한도: 기존 파일을 백업하고 새 연구를 시작하세요");
 return {library:result,added,duplicates};
}
function describe(lib,db){
 const notes=parse(JSON.stringify(lib),db),versions=new Map();
 const batches=notes.map((n,i)=>{const d=validateNote(n,db);for(const r of n.claims){if(!Object.hasOwn(r,"original_id"))continue;const k=JSON.stringify([r.original_issuer,r.original_id]),v=canonical([r.asserted_kind,r.claim,r.source_urls,r.numeric]);if(!versions.has(k))versions.set(k,new Set());versions.get(k).add(v)}
 return {index:i,summaries:d.summaries}});
 return {batches,claims:notes.reduce((s,n)=>s+n.claims.length,0),raw_present:batches.some(b=>b.summaries.some(r=>r.raw_present)),possible_revision_groups:[...versions.values()].filter(v=>v.size>1).length};
}
function remove(lib,index,db){parse(JSON.stringify(lib),db);if(!Number.isInteger(index)||index<0||index>=lib.notes.length)fail("연구 기록 번호 오류");return {...empty(),notes:lib.notes.filter((_,i)=>i!==index)}}
function backup(lib,db,rawConsent=false){const d=describe(lib,db);if(!d.batches.length)fail("저장할 연구 기록이 없습니다");if(d.raw_present&&!rawConsent)fail("원문 포함 백업에 동의해야 합니다");return JSON.stringify(lib)}
// Storage proposal accepts only redacted summaries. Keep local source library unchanged.
function storageSummary(lib,db){
 const old=parse(JSON.stringify(lib),db);if(!old.length)fail("저장할 연구 기록이 없습니다");
 const safe=empty();let redacted=0,duplicates=0;const seen=new Set();
 for(const n of old){
  const {summaries}=validateNote(n,db);
  const claims=n.claims.map((r,i)=>{
   const s=summaries[i];if(s.raw_present)redacted++;
   const status=s.raw_present?s.current_status:r.status;
   const ref=s.raw_present?s.current_reference:r.reference;
   if(status!=="needs_review"&&(!ref||r.asserted_kind!=="reported_actual"))fail("공식 참조가 없는 수치 검토 기록");
   return {id:"note-"+(i+1),issuer:r.issuer,asserted_kind:r.asserted_kind,status,reference:ref,reviewed_by_user:true,narrative_verified:false,eligible_for_risk_signal:false}
  });
  const copy={format:NOTE,reviewed_by_user:true,narrative_verified:false,eligible_for_risk_signal:false,claims,actual_alerts_enabled:false,database_writes:0,portfolio_writes:0};
  const k=canonical(copy);if(seen.has(k)){duplicates++;continue}seen.add(k);safe.notes.push(copy);
 }
 const raw=JSON.stringify(safe);
 // Conservative margin for JSONB serialization spacing; DB checks actual 64 KiB.
 if(safe.notes.reduce((s,n)=>s+n.claims.length,0)>300||new TextEncoder().encode(raw).length>49152)fail("저장용 요약 한도 48KiB 초과");
 parse(raw,db);
 return {payload:safe,redacted,duplicates,notes:safe.notes.length};
}
const api={empty,parse,merge,describe,remove,backup,storageSummary,NOTE,LIB};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.INVESTLAB_RESEARCH_LIBRARY=api;
})(globalThis);
