const check=ok=>{if(!ok)throw Error('계정 이력 확인 실패')};
// One retry for intermittent network/server failures. Never retry authentication or access errors.
export const retryable=status=>status===0||status===408||status===429||status>=500&&status<600;
export async function readPage(get,current){
 check(current());
 let first;
 try{first=await get();}catch(e){if(!(e instanceof TypeError))throw e;first={status:e.status??e.response?.status??0,error:e};}
 check(current());
 const status=first.status??first.error?.status;
 if(first.error&&retryable(status)){
  const again=await get();check(current());return again;
 }
 return first;
}
