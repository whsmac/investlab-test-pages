/* Disabled-by-default storage contract; transport must bind each request to verified session.
No real Supabase client, tokens, network, or account data in this module. */
(function(root){
"use strict";
const lib=typeof module!=="undefined"&&module.exports?require("./research-ai-library.js"):root.INVESTLAB_RESEARCH_LIBRARY;
const TABLE="investlab_research_snapshots_v1";
function fail(s){throw new Error(s)}
function uuid(s){return typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)}
function slot(n){if(!Number.isInteger(n)||n<1||n>10)fail("invalid slot");return n}
function canon(x){if(Array.isArray(x))return "["+x.map(canon).join(",")+"]";if(x!==null&&typeof x==="object")return "{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canon(x[k])).join(",")+"}";return JSON.stringify(x)}
function create({gateway,db,enabled=false,onReset=()=>{}}){
 let epoch=0,session=null,busy=false,closed=false;
 const reset=()=>{epoch++;session=null;onReset()};
 const unsubscribe=gateway.subscribe(()=>reset()); // synchronous invalidation, never async auth in event callback
 function valid(s){return s&&uuid(s.userId)&&uuid(s.sessionId)&&s.isAnonymous===false}
 function unchanged(e){if(closed||e!==epoch)fail("session changed; discard response")}
 async function guarded(fn){
  if(!enabled||closed)fail("account storage disabled");
  if(busy)fail("another operation in progress");busy=true;const e=epoch;
  try{
   const s=await gateway.authorize();unchanged(e);
   if(!valid(s)){reset();fail("verified non-anonymous session required")}
   if(session&&(session.userId!==s.userId||session.sessionId!==s.sessionId)){reset();fail("session changed; restart operation")}
   session={userId:s.userId,sessionId:s.sessionId};
   const check=()=>unchanged(e);
   const result=await fn(s,check);check();return result;
  }finally{busy=false}
 }
 function safePayload(p){
  const r=lib.storageSummary(p,db).payload;
  if(canon(r)!==canon(p))fail("unexpected stored payload; must be exact summary");return r;
 }
 function row(r,s){
  if(!r||r.user_id!==s.userId||typeof r.created_at!=="string"||!/^\d{4}-\d{2}-\d{2}T/.test(r.created_at)||!Number.isFinite(Date.parse(r.created_at)))fail("invalid returned row");
  return {slot:slot(r.slot),created_at:r.created_at,payload:safePayload(r.payload)};
 }
 return {
  list:()=>guarded(async(s,check)=>{
   check();const rs=await gateway.list(TABLE,s);check();if(!Array.isArray(rs)||rs.length>10)fail("invalid list");
   const result=rs.map(r=>row(r,s));if(new Set(result.map(r=>r.slot)).size!==result.length)fail("duplicate slots");return result.sort((a,b)=>a.slot-b.slot)
  }),
  save:(n,library,confirmed=false)=>guarded(async(s,check)=>{
   if(confirmed!==true)fail("explicit save confirmation required");
   const payload=lib.storageSummary(library,db).payload;slot(n);check();
   // Gateway MUST pin bearer session to s, use insert only, return actual row. No upsert or retry.
   const r=row(await gateway.insert(TABLE,s,{slot:n,payload}),s);check();
   if(r.slot!==n||canon(r.payload)!==canon(payload))fail("save response mismatch; refresh list before retry");
   return r
  }),
  restore:(n)=>guarded(async(s,check)=>{slot(n);check();const r=row(await gateway.get(TABLE,s,n),s);check();if(r.slot!==n)fail("slot mismatch");return r.payload}),
  remove:(n,createdAt,confirmed=false)=>guarded(async(s,check)=>{
   slot(n);if(confirmed!==true||typeof createdAt!=="string"||!Number.isFinite(Date.parse(createdAt)))fail("explicit delete confirmation required");
   check();const r=await gateway.remove(TABLE,s,{slot:n,created_at:createdAt});check();
   if(!r||r.user_id!==s.userId||r.slot!==n||r.created_at!==createdAt)fail("record changed or unavailable; refresh list");
   return {removed:true,slot:n}
  }),
  close:()=>{closed=true;reset();unsubscribe()}
 }
}
const api={create,TABLE};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.INVESTLAB_RESEARCH_ACCOUNT=api;
})(globalThis);
