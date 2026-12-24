// Only generated Phase 2 reports. Never retry source-price reads here.
const limits=new Map([
 ['./research/model-review.json',150000],
 ['./research/macro-research-summary.json',150000],
 ['./research/forward-review.json',30000],
 ['./research/index-forward-history.json',5000000],
 ['./research/index-forward-summary.json',150000],
 ['./research/index-operations.json',20000]
]);
function failure(kind,waitUntil=0){
 return Object.assign(new Error('연구 결과 확인 불가'),{kind,waitUntil});
}
function deadline(value){
 if(!value)return 0;
 const ms=/^\d+$/.test(value)?Date.now()+Number(value)*1000:Date.parse(value);
 return Number.isFinite(ms)&&ms<=8640000000000000?ms:Infinity;
}
// Limit the decoded JSON before assembling it, including chunked responses.
async function readBody(response,max,signal){
 const reader=response.body?.getReader();
 if(!reader)throw failure('invalid');
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let text='';
 try{
  for(;;){
   const {value,done}=await reader.read();
   signal.throwIfAborted();
   try{text+=decoder.decode(value,{stream:!done});}catch{throw failure('invalid');}
   if(text.length>max)throw failure('invalid');
   if(done)break;
  }
  try{return JSON.parse(text);}catch{throw failure('invalid');}
 }catch(error){
  reader.cancel().catch(()=>{});
  throw error;
 }finally{reader.releaseLock();}
}
export async function readFixedReview(file,{fetcher=fetch,timeout=15000}={}){
 const max=limits.get(file);
 if(!max)throw Error('지원하지 않는 연구 결과');
 const controller=new AbortController(),{signal}=controller;
 const timer=setTimeout(()=>controller.abort(),timeout);
 const aborted=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
 try{
  for(let attempt=0;attempt<2;attempt++){
   const r=await Promise.race([fetcher(file,{credentials:'omit',cache:'no-store',redirect:'error',signal}),aborted]);
   if(!r.ok){
    r.body?.cancel().catch(()=>{});
    const wait=r.headers.get('retry-after');
    if(!attempt&&[502,503,504].includes(r.status)&&!wait){
     await Promise.race([new Promise(resolve=>setTimeout(resolve,400)),aborted]);
     continue;
    }
    throw failure(r.status===404?'missing':'unavailable',deadline(wait));
   }
   return await Promise.race([readBody(r,max,signal),aborted]);
  }
 }finally{clearTimeout(timer);}
}
export function readFailureTime(){
 return ' · 화면 확인 실패 '+new Date().toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})+' (한국시간)';
}

// One control per panel. A successful sibling is never cleared on retry.
export function reportReader(status,caption,load,onError=()=>{}){
 const button=document.createElement('button');
 button.type='button';button.textContent=caption+' 다시 확인';button.hidden=true;
 button.style.minHeight='44px';status.after(button);
 let busy=false,waitUntil=0;
 function unlock(){
  const left=waitUntil-Date.now();
  button.disabled=busy||left>0;
  if(left>0&&Number.isFinite(left))setTimeout(unlock,Math.min(left,2147483647));
 }
 async function run(){
  if(busy||Date.now()<waitUntil)return;
  busy=true;button.disabled=true;status.textContent='자료 확인 중…';
  try{
   await load();button.hidden=true;
  }catch(e){
   waitUntil=e.waitUntil||0;
   const reason=e.name==='AbortError'?'응답 시간 초과':e.kind==='missing'?'미게시 · 확인 불가':
    e.kind==='invalid'?'파일 형식 또는 크기 확인 필요':e.kind==='mismatch'?'두 보고서의 기준일 또는 실행 번호 불일치':'확인 불가';
   const wait=waitUntil===Infinity?' · 잠시 후 페이지를 다시 열어 주세요.':
    waitUntil>Date.now()?' · '+new Date(waitUntil).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})+' (한국시간) 이후 다시 확인 가능':'';
   status.textContent=caption+' '+reason+readFailureTime()+wait;
   button.hidden=waitUntil===Infinity;
   onError(e);
  }finally{busy=false;unlock();}
 }
 button.onclick=run;
 return run;
}
