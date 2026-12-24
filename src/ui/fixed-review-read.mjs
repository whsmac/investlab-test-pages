// Only the three generated Phase 2 reports. Never retry source-price reads here.
const limits=new Map([
 ['./research/model-review.json',150000],
 ['./research/macro-research-summary.json',150000],
 ['./research/forward-review.json',30000]
]);
export async function readFixedReview(file,{fetcher=fetch,timeout=15000}={}){
 const max=limits.get(file);
 if(!max)throw Error('지원하지 않는 연구 결과');
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeout);
 try{
  for(let attempt=0;attempt<2;attempt++){
   const r=await fetcher(file,{credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
   if(!r.ok){
    await r.body?.cancel().catch(()=>{});
    if(!attempt&&[502,503,504].includes(r.status)&&!r.headers.get('retry-after')){
     await new Promise(resolve=>setTimeout(resolve,400));
     controller.signal.throwIfAborted();
     continue;
    }
    throw Error('미게시 또는 일시 중단');
   }
   const text=await r.text();
   if(text.length>max)throw Error('자료 크기 제한');
   return JSON.parse(text);
  }
 }finally{clearTimeout(timer);}
}
export function readFailureTime(){
 return ' · 화면 확인 실패 '+new Date().toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})+' (한국시간)';
}
