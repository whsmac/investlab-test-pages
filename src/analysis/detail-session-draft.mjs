// Independent, explicit tab-local unfinished detailed draft, not a registered record.
import {exportDetailRecovery,restoreDetailRecovery,MAX_DETAIL_RECOVERY_BYTES} from './knowledge-backup.mjs';
import {QUICK_SESSION_TTL_MS} from './quick-session-draft.mjs';
const FORMAT='INVESTLAB_DETAIL_SESSION_V1';
function key(scope){
 if(typeof scope!=='string'||scope.length>256||!/^\/[a-zA-Z0-9_./-]*knowledge-center\.html$/.test(scope))throw Error('상세 작성 화면 확인 필요');
 return 'INVESTLAB-detail-session-v1:'+scope;
}
export function discardDetailSession(storage,scope){
 try{storage.removeItem(key(scope));return {status:'empty'};}catch{return {status:'unavailable'};}
}
export function readDetailSession(storage,scope,now=Date.now()){
 let raw;
 try{raw=storage.getItem(key(scope));}catch{return {status:'unavailable'};}
 if(raw===null)return {status:'empty'};
 let reason='invalid';
 try{
  if(typeof raw!=='string'||raw.length>MAX_DETAIL_RECOVERY_BYTES*3)throw Error();
  const p=JSON.parse(raw);
  if(!p||Object.keys(p).sort().join('|')!=='format|raw|savedAt|scope'||p.format!==FORMAT||p.scope!==scope||!Number.isSafeInteger(now)||!Number.isSafeInteger(p.savedAt)||p.savedAt<0||p.savedAt>now)throw Error();
  const draft=restoreDetailRecovery(p.raw,{consent:true,empty:true});
  if(now-p.savedAt>=QUICK_SESSION_TTL_MS){reason='expired';throw Error();}
  return {status:'available',draft,raw:exportDetailRecovery(draft,{consent:true})};
 }catch{return discardDetailSession(storage,scope).status==='empty'?{status:reason}:{status:'unavailable'};}
}
export function writeDetailSession(storage,scope,draft,{consent=false,now=Date.now()}={}){
 if(consent!==true)return {status:'not-consented'};
 if(draft===null)return discardDetailSession(storage,scope);
 let value;
 try{
  if(!Number.isSafeInteger(now)||now<0)throw Error();
  value=JSON.stringify({format:FORMAT,scope,savedAt:now,raw:exportDetailRecovery(draft,{consent:true})});
 }catch{return {status:'invalid'};}
 try{storage.setItem(key(scope),value);return {status:'saved'};}catch{return {status:'unavailable'};}
}
