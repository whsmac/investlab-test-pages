// Individual provider requests must finish before the page's shared refresh deadline.
// A blocked or slow provider must not cancel a successful response from another.
export async function withQuoteDeadline(parent,timeoutMs,request){
 const controller=new AbortController();
 const stop=()=>controller.abort(parent?.reason);
 if(parent?.aborted)stop();else parent?.addEventListener('abort',stop,{once:true});
 let timer,abort;
 try{
  const cancelled=new Promise((_,reject)=>{
   abort=()=>reject(controller.signal.reason||Error('시세 조회 취소'));
   if(controller.signal.aborted)abort();else controller.signal.addEventListener('abort',abort,{once:true});
  });
  timer=setTimeout(()=>controller.abort(Error('시세 조회 시간 초과')),timeoutMs);
  return await Promise.race([cancelled,Promise.resolve().then(()=>{
   if(controller.signal.aborted)throw controller.signal.reason;
   return request(controller.signal);
  })]);
 }finally{clearTimeout(timer);parent?.removeEventListener('abort',stop);controller.signal.removeEventListener('abort',abort);}
}
