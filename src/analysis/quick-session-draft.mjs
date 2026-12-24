// Explicit, tab-local recovery for an unfinished standalone quick entry only.
import {exportQuickRecovery,restoreQuickRecovery,MAX_QUICK_RECOVERY_BYTES} from './knowledge-backup.mjs';
export const QUICK_SESSION_TTL_MS=2*60*60*1000;
const format='INVESTLAB_QUICK_SESSION_V1';
const prefix='INVESTLAB-quick-session-v1:';
function key(scope){
 if(typeof scope!=='string'||scope.length>256||!/^\/[a-zA-Z0-9_./-]+\.html$/.test(scope))throw Error('화면 주소 확인 필요');
 return prefix+scope;
}
export function discardQuickSession(storage,scope){
 try{storage.removeItem(key(scope));return {status:'empty'};}catch{return {status:'unavailable'};}
}
export function readQuickSession(storage,scope,now=Date.now()){
 let raw;
 try{raw=storage.getItem(key(scope));}catch{return {status:'unavailable'};}
 if(raw===null)return {status:'empty'};
 let reason='invalid';
 try{
  if(typeof raw!=='string'||raw.length>MAX_QUICK_RECOVERY_BYTES*2)throw Error();
  const p=JSON.parse(raw);
  if(!p||Object.keys(p).sort().join('|')!=='format|raw|savedAt|scope'||p.format!==format||p.scope!==scope||!Number.isSafeInteger(p.savedAt)||p.savedAt<0||!Number.isSafeInteger(now)||p.savedAt>now)throw Error();
  const body=restoreQuickRecovery(p.raw,'',{consent:true});
  if(now-p.savedAt>=QUICK_SESSION_TTL_MS){reason='expired';throw Error();}
  return {status:'available',body};
 }catch{
  return discardQuickSession(storage,scope).status==='empty'?{status:reason}:{status:'unavailable'};
 }
}
export function writeQuickSession(storage,scope,body,{consent=false,now=Date.now()}={}){
 if(consent!==true)return {status:'not-consented'};
 if(body==='')return discardQuickSession(storage,scope);
 let value;
 try{
  if(!Number.isSafeInteger(now)||now<0)throw Error();
  value=JSON.stringify({format,scope,savedAt:now,raw:exportQuickRecovery(body,{consent:true})});
 }catch{return {status:'invalid'};}
 try{storage.setItem(key(scope),value);return {status:'saved'};}catch{return {status:'unavailable'};}
}
