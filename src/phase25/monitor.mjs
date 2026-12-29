// A single visible-tab refresh loop reuses the existing page load. No
// background service, push notification or parallel price collector.
export function monitor(refresh,enabled,view=document,clock=Date,interval=3600000){
 let busy=false,last=null;
 async function check(){
  if(view.hidden||busy||!enabled())return;
  const now=clock.now();
  if(last!==null&&now>=last&&now-last<interval)return;
  busy=true;
  try{await refresh();last=clock.now();}
  finally{busy=false;}
 }
 function started(){last=clock.now();}
 function mount(){
  const timer=setInterval(check,Math.min(interval,60000));
  view.addEventListener('visibilitychange',check);
  return ()=>{clearInterval(timer);view.removeEventListener('visibilitychange',check);};
 }
 return {check,started,mount};
}
