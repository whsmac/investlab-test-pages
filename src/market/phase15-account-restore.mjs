import {readAccountHistory,readReleases,HistoryTransportError} from './phase15-account-history.mjs';

// Coalesce pageshow and visibilitychange. Hiding the tab invalidates all pending results.
// Explicit clear persists until a session change. A manual file selection lasts one visit.
export function createRestoreTask(worker){
 let generation=0,running=null,mode='auto';
 const cancel=()=>{generation++;running=null;};
 return {
  run(){
   if(mode!=='auto')return;
   if(running)return running;
   const batch=generation,current=()=>batch===generation;
   running=Promise.resolve().then(()=>current()?worker(current):undefined).finally(()=>{if(current())running=null;});
   return running;
  },
  manual(){cancel();mode='manual';},
  clear(){cancel();mode='clear';},
  hide(){cancel();if(mode==='manual')mode='auto';},
  reset(){cancel();mode='auto';}
 };
}

export async function readAccountBundle(client,current,{history=readAccountHistory,extra=readReleases}={}){
 async function user(){
  if(!current())throw Error('cancelled');
  const r=await client.auth.getUser();
  if(!current()||r.error||!r.data?.user?.id||r.data.user.is_anonymous)throw Error('account');
  return r.data.user.id;
 }
 const owner=await user();
 let rejected=0;
 const unavailable=[];
 const [files,updates]=await Promise.all([
  history(client,current,owner).catch(error=>{
   if(!current()||!(error instanceof HistoryTransportError))throw error;
   return null;
  }),
  extra(client,current,{expectedOwner:owner,onInvalid:()=>rejected++,onUnavailable:prefix=>unavailable.push(prefix)}).then(rows=>({ok:true,rows}),()=>({ok:false,rows:[]}))
 ]);
 if(await user()!==owner||!current())throw Error('changed-account');
 if(files===null){
  if(!updates.ok)throw Error('account-unavailable');
  return {files:[],...updates,rejected,unavailable:['history',...unavailable]};
 }
 return {files,...updates,rejected,...(unavailable.length?{unavailable}:{})};
}
