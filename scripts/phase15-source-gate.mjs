// Runtime preflight for network requests from the account collector.
// B217: the scheduled CLI uses registered public tracker routes with no daily
// attestation. A supplied scoped manifest retains its explicit decisions.
import {trackerRoute} from './phase15-tracker-routes.mjs';
const decisions=new Set(['eligible','rights-hold','definition-hold']);
const day=at=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(at);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const word=x=>typeof x==='string'&&x.trim().length>0&&x.length<=2000;
function https(raw){
 if(typeof raw!=='string')throw Error('invalid-source-gate');
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.port)throw Error('invalid-source-gate');
 return u;
}
function validateRule(r){
 if(!record(r)||!decisions.has(r.decision)||!word(r.reason)||!word(r.definition))throw Error('invalid-source-gate');
 const h=https(r.origin);
 if(h.origin!==r.origin||h.pathname!=='/'||h.search)throw Error('invalid-source-gate');
 // Yahoo's canonical symbol includes an encoded caret. Never accept
 // arbitrary escaped paths, a wildcard symbol or an alternate host here.
 const exactVix=r.match==='exact'&&r.origin==='https://query1.finance.yahoo.com'&&r.path==='/v8/finance/chart/%5EVIX';
 if(!word(r.path)||!r.path.startsWith('/')||r.path==='/'||r.path.includes('?')||r.path.includes('#')||
    r.path.includes('\\')||(r.path.includes('%')&&!exactVix)||r.path.includes('..')||
    new URL(r.path,h).pathname!==r.path||!['exact','prefix'].includes(r.match)||
    r.match==='prefix'&&!r.path.endsWith('/'))throw Error('invalid-source-gate');
 if(r.query!==undefined&&(!record(r.query)||!Object.entries(r.query).every(([k,v])=>word(k)&&word(v))))throw Error('invalid-source-gate');
 // Eligible means BOTH use rights and the precise definition have been checked for
 // automated access and private retention; a held route may not have a terms URL.
 if(r.decision==='eligible'&&(!word(r.termsUrl)||r.automatedAccess!==true||r.privateRetention!==true||r.definitionVerified!==true))throw Error('invalid-source-gate');
 if(r.termsUrl!==undefined&&r.termsUrl!==null)https(r.termsUrl);
 return Object.freeze({...r,query:Object.freeze({...r.query})});
}
export function createSourceGate(manifest,{now=new Date(),tracker=false}={}){
 const runDay=day(now);
 if(!record(manifest)||manifest.schemaVersion!==1||manifest.runDay!==runDay||
    !Array.isArray(manifest.rules)||manifest.rules.length>200)throw Error('invalid-source-gate');
 const rules=manifest.rules.map(validateRule),events=new Map();
 function authorize(raw){
  const u=https(raw);
  const matches=rules.filter(r=>r.origin===u.origin&&
    (r.match==='exact'?u.pathname===r.path:u.pathname.startsWith(r.path))&&
    Object.entries(r.query).every(([k,v])=>u.searchParams.getAll(k).length===1&&u.searchParams.get(k)===v));
  // Explicit holds override broad positive scopes; ambiguity is not permission.
  const denied=matches.find(r=>r.decision==='rights-hold')||matches.find(r=>r.decision==='definition-hold');
  const allowed=matches.filter(r=>r.decision==='eligible');
  const status=denied?.decision||(tracker&&matches.length===0&&trackerRoute(u)?'tracker':null)||(allowed.length===1?'eligible':allowed.length>1?'ambiguous-source-gate':'unreviewed-source');
  // No query values, body, private keys or credential-bearing URL ever enters this audit.
  const key=JSON.stringify([u.origin,u.pathname,status]);
  const old=events.get(key);
  events.set(key,{origin:u.origin,path:u.pathname,status,count:(old?.count??0)+1});
  if(status!=='eligible'&&status!=='tracker')throw Error(status);
  return u.href;
 }
 return Object.freeze({runDay,authorize,report:()=>[...events.values()]});
}
// Reuse an identical successful public response only inside this execution. Failure
// is evicted, so a later independent retry is not suppressed.
export function guardedLoader(gate,load){
 const cache=new Map();
 return async (raw,max)=>{
  if(!gate)throw Error('source-gate-missing');
  const url=gate.authorize(raw);
  if(url!==raw||!Number.isSafeInteger(max)||max<=0)throw Error('invalid-source-request');
  if(!cache.has(url)){
   const pending=Promise.resolve().then(()=>load(url,max)).then(r=>{
    if(r?.url!==url||!Number.isSafeInteger(r.body?.byteLength)||r.body.byteLength>max)throw Error('invalid-source-response');
    return r;
   });
   cache.set(url,pending);
   pending.catch(()=>{if(cache.get(url)===pending)cache.delete(url);});
  }
  const r=await cache.get(url);
  if(r.body.byteLength>max)throw Error('invalid-source-response');
  return r;
 };
}
