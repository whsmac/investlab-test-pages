import {valuationExpiresAt} from './valuation-signal.mjs';
import {currentVersions} from '../analysis/phase25-market-forecast.mjs';

// Re-evaluate only the in-memory publication. Do not refetch prices, reload
// the page, change the selected model or discard a form on expiry.
export function modelDeadline(model,now){
 if(!Object.hasOwn(currentVersions,model))return null;
 if(model==='datedValuation'||model==='memoryConfirmation'||model==='jointDecline')return Date.parse(valuationExpiresAt);
 return Math.floor(now/86400000)*86400000+86400000;
}
export function watchModel(model,expire,view=document,host=window,clock=Date){
 const start=clock.now(),end=modelDeadline(model,start);
 if(!end||end<=start)return ()=>{};
 let stopped=false,timer;
 function stop(){
  stopped=true;host.clearTimeout(timer);
  view.removeEventListener('visibilitychange',check);
  host.removeEventListener('pageshow',check);
 }
 function check(){
  if(stopped)return;
  host.clearTimeout(timer);
  const left=end-clock.now();
  if(left>0){timer=host.setTimeout(check,left);return;}
  stop();expire();
 }
 view.addEventListener('visibilitychange',check);
 host.addEventListener('pageshow',check);
 check();
 return stop;
}
