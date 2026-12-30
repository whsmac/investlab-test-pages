import {readIdentity,IdentityTransportError} from './phase15-account-read.mjs';
import {readAccountHistory,readReleases,HistoryTransportError,HistoryFormatError,HistoryAccessError,HistoryIdentityError,RELEASE_PREFIXES,restoredReleasePrefix} from './phase15-account-history.mjs';

// The public FOMC anchor contributes to the private policy-range projection.
// Wait for the already-running public read, without starting another one.
export function createPublicPolicyRead(){
 let pending=null,item=null;
 return {
  track(work){
   const tracked=Promise.resolve(work).finally(()=>{if(pending===tracked)pending=null;});
   pending=tracked;return tracked;
  },
  replace(next){
   // Only called with plain, JSON-backed public model items. Keep the exact
   // reference on equal rereads so the private archive retry scope is unchanged.
   if(!item||JSON.stringify(item)!==JSON.stringify(next))item=next;
   return item;
  },
  async ready(current=()=>true){
   while(current()&&pending)await pending;
   return current()?item:null;
  }
 };
}

// A deliberate disconnect of private indicators is not a tab hide or a
// transient read failure. Keep it for this session even if history retries.
export function createPrivateRestoreMode(){
 let enabled=true;
 return {
  allowed:()=>enabled,
  clear:()=>{enabled=false;},
  open:()=>{enabled=true;},
  reset:()=>{enabled=true;}
 };
}

// Coalesce pageshow and visibilitychange. Hiding the tab invalidates all pending results.
// Explicit clear persists until a session change. A manual file selection lasts one visit.
export function createRestoreTask(worker,{set=setTimeout,unset=clearTimeout,delays=[5000,30000]}={}){
 let generation=0,running=null,mode='auto',timer=null,pending=null,settled=false;
 const unschedule=()=>{if(timer!==null)unset(timer);timer=null;};
 const cancel=()=>{generation++;running=null;unschedule();pending=null;settled=false;};
 function run(){
  if(mode!=='auto')return;
  if(running)return running;
  if(settled)return;
  const batch=generation,current=()=>batch===generation;
  const {resume,attempt=0}=pending||{};
  unschedule();pending=null;
  let retry;
  const defer=bundle=>{
   if(!current())return false;
   // No identity confirmation means no cached rows can cross the retry.
   if(bundle instanceof IdentityTransportError){retry={attempt:attempt+1};return attempt<delays.length;}
   if(!retryInfo.has(bundle))return false;
   // Never retain an opened File array just to retry a different route.
   const ticket={};
   const info=retryInfo.get(bundle);retryInfo.set(ticket,{...info,automatic:true});
   retry={resume:ticket,attempt:attempt+1,manualOnly:info.manualOnly===true};return !retry.manualOnly&&attempt<delays.length;
  };
  running=Promise.resolve().then(()=>current()?worker(current,resume,defer):undefined).then(result=>{
   if(current()){
    // Retain only an in-memory retry ticket after the automatic budget is
    // exhausted. A passive pageshow must not restart completed/paused work.
    pending=retry??null;
    settled=!retry||retry.manualOnly||attempt>=delays.length;
    if(retry&&!settled)timer=set(()=>{if(current()&&pending===retry)void run();},delays[attempt]);
   }
   return result;
  }).finally(()=>{if(current())running=null;});
  return running;
 }
 return {
  run,
  online(){if(pending&&!settled)return run();},
  retryNow(){
   if(running)return running;
   if(mode==='auto'&&pending){
    // User explicitly re-arms the bounded retry without rerunning verified
    // routes; readAccountBundle still verifies the owner before reuse.
    unschedule();
    let resume=pending.resume;
    if(resume&&retryInfo.has(resume)){const manual={};retryInfo.set(manual,{...retryInfo.get(resume),automatic:false});resume=manual;}
    pending={resume,attempt:0};settled=false;
   }else{cancel();mode='auto';}
   return run();
  },
  manual(){cancel();mode='manual';},
  clear(){cancel();mode='clear';},
  hide(){cancel();if(mode==='manual')mode='auto';},
  reset(){cancel();mode='auto';}
 };
}

// Only an incomplete read from this session may request a scoped retry.
// Never persist owner IDs, files or rows in browser storage.
const retryInfo=new WeakMap();
const revokedTokens=new WeakSet();
export async function readAccountBundle(client,current,{history=readAccountHistory,extra=readReleases,resume}={}){
 async function user(){
  if(!current())throw Error('cancelled');
  const r=await readIdentity(client,current);
  if(!current())throw Error('cancelled');
  if(r.error||!r.data?.user?.id||r.data.user.is_anonymous)throw new HistoryIdentityError();
  return r.data.user.id;
 }
 const previous=resume&&retryInfo.get(resume);
 const token=previous?.token||{};
 try{
 const owner=await user();
 if(resume&&(previous?.owner!==owner||revokedTokens.has(token)))throw new HistoryIdentityError();
 const skip=new Set(previous?.automatic?previous.manualMissing??[]:[]);
 const attempted=previous?.missing.filter(k=>!skip.has(k)),only=attempted?.filter(k=>k!=='history');
 const priorRejected=previous?.rejected||0;
 const priorByPrefix=new Map(previous?.invalidByPrefix??[]),newInvalid=new Map();
 const legacyPrior=priorRejected-[...priorByPrefix.values()].reduce((a,b)=>a+b,0);let legacyNew=0;
 const unavailable=previous?.missing.filter(k=>skip.has(k))??[];
 const manualMissing=new Set(unavailable);
 const pageFormatMissing=new Set((previous?.pageFormatMissing??[]).filter(k=>skip.has(k)));
 let historyIssue=skip.has('history')?previous?.historyIssue:undefined;
 const [files,updates]=await Promise.all([
  previous&&!attempted.includes('history')?undefined:history(client,current,owner,token).catch(error=>{
   if(!current()||!(error instanceof HistoryTransportError))throw error;
   if(error.manualOnly===true)manualMissing.add('history');
   historyIssue=error instanceof HistoryFormatError?'archive-format':error instanceof HistoryAccessError?'archive-access':'archive-transport';
   return null;
  }),
  only?.length===0?{ok:true,rows:[]}:extra(client,current,{expectedOwner:owner,only,onInvalid:prefix=>{if(RELEASE_PREFIXES.includes(prefix))newInvalid.set(prefix,(newInvalid.get(prefix)??0)+1);else legacyNew++;},onUnavailable:(prefix,detail)=>{unavailable.push(prefix);if(detail?.manualOnly)manualMissing.add(prefix);if(detail?.reason==='page-format')pageFormatMissing.add(prefix);}})
   .then(rows=>({ok:true,rows}),error=>{
    if(!current()||(error instanceof IdentityTransportError||error instanceof HistoryIdentityError))throw error;
    // All rows from this failed call are discarded. A non-transport failure is
    // not automatically retried, but a user retry can skip already verified files.
    newInvalid.clear();legacyNew=0;
    // A whole-call schema/transport failure still discards that attempted
    // subset; keep other verified prefixes and any explicitly skipped routes.
    unavailable.splice(0,unavailable.length,...skip,...(only??RELEASE_PREFIXES));
    for(const k of only??RELEASE_PREFIXES){manualMissing.add(k);pageFormatMissing.delete(k);}
    return {ok:false,rows:[]};
   })
 ]);
 if(await user()!==owner)throw new HistoryIdentityError();
 if(!current())throw Error('cancelled');
 // Identity was rechecked above. Even if both independent lanes failed,
 // retain the scoped retry ticket; do not discard previously verified rows
 // or the immutable archive's partial slices. No data is promoted as complete.
 if(files===null)unavailable.unshift('history');
 const completedPrefixes=new Set(updates.ok?(only??RELEASE_PREFIXES).filter(k=>!unavailable.includes(k)):[]);
 // Replace the prior partial slice only after the attempted prefix was read
 // in full. A transport/page failure retains its earlier validated rows.
 const retained=previous?previous.rows.filter(r=>!completedPrefixes.has(restoredReleasePrefix(r))):[];
 const rows=[...retained,...updates.rows].sort((a,b)=>(b.published||b.asOf||'').localeCompare(a.published||a.asOf||''));
 const invalidByPrefix=new Map([...priorByPrefix].filter(([k])=>!completedPrefixes.has(k)));
 for(const [k,n] of newInvalid)invalidByPrefix.set(k,n);
 for(const k of invalidByPrefix.keys()){if(!unavailable.includes(k))unavailable.push(k);manualMissing.add(k);}
 const rejected=legacyPrior+legacyNew+[...invalidByPrefix.values()].reduce((a,b)=>a+b,0);
 // undefined means the file reader already succeeded. Do not reopen all 41 files.
 const manual=unavailable.filter(k=>manualMissing.has(k)),pageFormat=unavailable.filter(k=>pageFormatMissing.has(k));
 const result={files:files===null?[]:files,ok:updates.ok,rows,rejected,...(unavailable.length?{unavailable}:{}),...(manual.length?{manualUnavailable:manual}:{}),...(historyIssue?{historyIssue}:{}),...(pageFormat.length?{pageFormatUnavailable:pageFormat}:{})};
 if(unavailable.length)retryInfo.set(result,{owner,token,missing:[...unavailable],rows:rows.slice(),rejected,invalidByPrefix:[...invalidByPrefix],historyIssue,pageFormatMissing:pageFormat,manualMissing:manual,manualOnly:manual.length===unavailable.length});
 return result;
 }catch(error){
  // A foreign owner/module is a trust-boundary failure, not a missing lane.
  // Revoke all aliases of the retry ticket and let the UI clear the session view.
  if(error instanceof HistoryIdentityError){revokedTokens.add(token);throw Error('changed-account: '+error.message);}
  throw error;
 }
}


// Counts describe opened data, not completion if any account route is missing or invalid.
export function restoreCompletion(view,{ok=false,rejected=0,unavailable=[]}={}){
 return view.status==='complete'&&view.openedGroups===37&&view.openedFiles===39&&
  view.selectedCount===41&&view.unknownCount===0&&view.duplicateCount===0&&
  ok===true&&rejected===0&&unavailable.length===0?'복원 완료':'일부 미복원';
}
