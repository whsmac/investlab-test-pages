// Runtime preflight for network requests from the account collector.
// B220: an explicit tracker run uses registered routes. B219 scoped
// manifests remain binding, even when supplied for a tracker run.
import {trackerRoute,safeTrackerAuditUrl} from './phase15-tracker-routes.mjs';
import {terminalHttpStatus,usableTerminalRetryRecord} from './phase15-terminal-retry.mjs';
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
export function createSourceGate(manifest,{now=new Date(),tracker=false,registeredOnly=false}={}){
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
  const fredSeries=u.origin==='https://fred.stlouisfed.org'&&u.pathname==='/graph/fredgraph.csv';
  const yahooVix=u.origin==='https://query1.finance.yahoo.com';
  // A provider-wide affirmative rule is not a series-specific definition review.
  // An explicit broad hold still applies to all covered requests.
  const allowed=matches.filter(r=>r.decision==='eligible'&&(!registeredOnly||
   (!fredSeries||r.match==='exact'&&r.query.id===u.searchParams.get('id'))&&
   (!yahooVix||r.match==='exact'&&r.query.interval==='1d'&&r.query.includePrePost==='false')));
  const registered=trackerRoute(u);
  const status=(registeredOnly&&!registered?'unregistered-source':null)||denied?.decision||(tracker&&matches.length===0&&registered?'tracker':null)||(allowed.length===1?'eligible':allowed.length>1?'ambiguous-source-gate':'unreviewed-source');
  // No query values, body, private keys or credential-bearing URL ever enters this audit.
  // Only known nonsecret symbol identifiers from the registered FRED endpoint may
  // distinguish otherwise identical audit paths. Arbitrary query values are never logged.
  const series=registered&&fredSeries?u.searchParams.get('id'):null;
  const key=JSON.stringify([u.origin,u.pathname,series,status]);
  const old=events.get(key);
  events.set(key,{origin:u.origin,path:u.pathname,...(series?{series}:{}),status,count:(old?.count??0)+1});
  if(status!=='eligible'&&status!=='tracker')throw Error(status);
  return u.href;
 }
 return Object.freeze({runDay,authorize,report:()=>[...events.values()]});
}
// B219: production account collection needs both a registered tracker route and
// an explicit scoped review. A missing manifest is an empty approval set, not a
// fallback to the historical tracker-only mode. The latter remains for replay.
export function createAccountSourceGate(manifest,{now=new Date()}={}){
 return createSourceGate(manifest??{schemaVersion:1,runDay:day(now),rules:[]},{now,registeredOnly:true});
}
// The mode is an execution choice, never an assertion of rights or storage success.
export function scheduledSourceGate(manifest,{now=new Date(),mode='reviewed'}={}){
 if(mode!=='tracker'&&mode!=='reviewed')throw Error('invalid-intake-mode');
 if(mode==='reviewed'||manifest!==undefined)return createAccountSourceGate(manifest,{now});
 return createSourceGate({schemaVersion:1,runDay:day(now),rules:[]},{now,registeredOnly:true,tracker:true});
}
// Reuse an identical successful public response only inside this execution.
// The scheduled runner may also retain explicit terminal HTTP failures for this
// run; transient failures are still evicted and retryable.
// Classify only an observed HTTP status, never infer a paywall from a generic failure.
export function publicHttpFailure(status){
 const reason=({402:'payment-required-http',401:'authentication-required-http',403:'access-denied-http',404:'not-found-http',410:'gone-http',429:'rate-limited-http'})[status]||
  (status>=500&&status<600?'server-error-http':status>=300&&status<400?'redirect-http':'http-status');
 const e=Error(reason);e.httpStatus=status;return e;
}
// Only observed HTTP status is propagated; never include raw exception text or URLs.
export function httpIssueFields(error){
 const status=error?.httpStatus;
 if(!Number.isInteger(status)||status<300||status>599)return {};
 const issue={httpStatus:status,reason:publicHttpFailure(status).message};
 const url=safeTrackerAuditUrl(error?.sourceUrl),at=error?.httpObservedAt;
 if(url)issue.sourceUrl=url;
 if(typeof at==='string'&&Number.isFinite(Date.parse(at))&&new Date(at).toISOString()===at){
  issue.httpObservedAt=at;if(error.reusedHttpFailure===true)issue.reusedHttpFailure=true;
 }
 return issue;
}
const copyBody=body=>{
 if(Buffer.isBuffer(body))return Buffer.from(body);
 if(body instanceof ArrayBuffer)return body.slice(0);
 if(ArrayBuffer.isView(body))return new Uint8Array(body.buffer,body.byteOffset,body.byteLength).slice();
 throw Error('invalid-source-response');
};
export function guardedLoader(gate,load,{reuseTerminalHttpFailures=false,priorTerminal=[],positiveUrls=[],hasPositive,onTerminal=async()=>{},clock=()=>new Date()}={}){
 const cache=new Map(),issues=new Map(),terminal=new Map(),prior=new Map(),ambiguous=new Set(),positive=new Set(positiveUrls);let capture=null;
 for(const r of priorTerminal){
  if(!reuseTerminalHttpFailures||!usableTerminalRetryRecord(r,clock())||!hasPositive&&positive.has(r.url))continue;
  if(prior.has(r.url))ambiguous.add(r.url);else prior.set(r.url,{...r});
 }
 for(const url of ambiguous)prior.delete(url);
 const issueKey=(url,status)=>{
  const u=new URL(url),series=u.origin==='https://fred.stlouisfed.org'&&u.pathname==='/graph/fredgraph.csv'&&trackerRoute(u)?u.searchParams.get('id'):null;
  return {key:JSON.stringify([u.origin,u.pathname,series,status]),origin:u.origin,path:u.pathname,...(series?{series}:{})};
 };
 function note(url,status,at,reused){
  const {key,...location}=issueKey(url,status),old=issues.get(key);
  issues.set(key,{...location,httpStatus:status,reason:publicHttpFailure(status).message,
   attempts:(old?.attempts??0)+(reused?0:1),...(old?.coalesced?{coalesced:old.coalesced}:{}),...(reused||old?.reused?{reused:(old?.reused??0)+(reused?1:0)}:{}),
   ...(at?{lastObservedAt:!old?.lastObservedAt||at>old.lastObservedAt?at:old.lastObservedAt}:{})});
  return key;
 }
 const marked=(status,url,at,reused)=>Object.assign(publicHttpFailure(status),{sourceUrl:url,httpObservedAt:at,...(reused?{reusedHttpFailure:true}:{})});
 async function retain(record){try{await onTerminal({...record});}catch{}}

 const read=async (raw,max)=>{
  if(!gate)throw Error('source-gate-missing');
  const url=gate.authorize(raw);
  if(url!==raw||!Number.isSafeInteger(max)||max<=0)throw Error('invalid-source-request');
  capture?.add(url);
  const stopped=terminal.get(url);
  if(stopped){
   // A previous-run terminal status reused for a narrow consumer must
   // not suppress a still-valid positive response for a wider consumer.
   // A terminal response observed in this run remains binding.
   if(!stopped.fromPrior||!hasPositive?.(url,max)&&usableTerminalRetryRecord({url,status:stopped.status,observedAt:stopped.observedAt},clock())){
    note(url,stopped.status,stopped.observedAt,true);throw marked(stopped.status,url,stopped.observedAt,true);
   }
   terminal.delete(url);
  }
  const earlier=prior.get(url);
  // A positive retry response can expire while earlier lanes are running.
  // Test usability at the actual consumer, not only at runner startup.
  // Once a response is coalesced in this execution, do not override it.
  if(earlier&&!cache.has(url)&&!hasPositive?.(url,max)){
   prior.delete(url);
   if(usableTerminalRetryRecord(earlier,clock())){
    terminal.set(url,{...earlier,fromPrior:true});note(url,earlier.status,earlier.observedAt,true);
    await retain(earlier);throw marked(earlier.status,url,earlier.observedAt,true);
   }
  }
  const joined=cache.has(url);
  if(!joined){
   const pending=Promise.resolve().then(()=>load(url,max)).then(r=>{
    if(r?.url!==url||!Number.isSafeInteger(r.body?.byteLength)||r.body.byteLength>max)throw Error('invalid-source-response');
    return {...r,body:copyBody(r.body)};
   }).catch(async error=>{
    const status=error?.httpStatus;
    if(Number.isInteger(status)&&status>=300&&status<=599){
     const observedAt=clock().toISOString();
     note(url,status,observedAt,false);
     if(reuseTerminalHttpFailures&&terminalHttpStatus(status)){
      const record={url,status,observedAt};terminal.set(url,record);await retain(record);
     }
     throw marked(status,url,observedAt,false);
    }
    throw error;
   });
   cache.set(url,pending);
   pending.catch(()=>{if(cache.get(url)===pending)cache.delete(url);});
  }
  let r;
  try{r=await cache.get(url);}
  catch(error){
   // A concurrent consumer joined the same in-flight response, not a
   // second HTTP attempt. Preserve the original source/time and distinguish
   // this count from later terminal-cache reuse.
   if(joined&&error?.sourceUrl===url&&Number.isInteger(error.httpStatus)&&error.httpObservedAt){
    const {key}=issueKey(url,error.httpStatus),entry=issues.get(key);
    if(entry){issues.set(key,{...entry,coalesced:(entry.coalesced??0)+1});throw marked(error.httpStatus,url,error.httpObservedAt,true);}
   }
   throw error;
  }
  if(r.body.byteLength>max)throw Error('invalid-source-response');
  return {...r,body:copyBody(r.body)};
 };
 // Inspection only: never calls the downloader nor authorizes a new URL.
 read.peek=async url=>{try{const p=cache.get(url);if(!p)return null;const r=await p;return {...r,body:copyBody(r.body)};}catch{return null;}};
 read.issues=()=>[...issues.values()].map(r=>({...r}));
 read.beginCapture=()=>{if(capture)throw Error('capture-already-active');const urls=new Set();capture=urls;return ()=>{if(capture===urls)capture=null;return [...urls];};};
 return read;
}
// Actual phase 1.5 scheduled CLI default under Hansuk's tracker-mode directive.
// A configured review manifest or explicit reviewed mode remains binding.
export function scheduledIntakeMode(env={}){
 const requested=env.PHASE15_INTAKE_MODE;
 if(requested!==undefined&&requested!=='tracker'&&requested!=='reviewed')throw Error('invalid-intake-mode');
 return env.PHASE15_SOURCE_GATE!==undefined?'reviewed':requested??'tracker';
}
