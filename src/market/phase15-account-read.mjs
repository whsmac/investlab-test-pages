const check=ok=>{if(!ok)throw Error('계정 이력 확인 실패')};
// One retry for intermittent network/server failures. Never retry authentication or access errors.
export const retryable=status=>status===0||status===408||status===429||status>=500&&status<600;
// An explicit access denial always wins over an outer transport status.
export function errorStatus(r){
 const codes=[r?.status,r?.error?.status,r?.response?.status,r?.error?.response?.status];
 return codes.find(c=>c===401||c===403)??codes.find(c=>c!=null);
}
export class IdentityTransportError extends Error{}
export async function readIdentity(client,current){
 const r=await readPage(()=>client.auth.getUser(),current).catch(error=>{
  if(current()&&error instanceof TypeError&&retryable(errorStatus(error)??0))throw new IdentityTransportError();
  throw error;
 });
 if(current()&&r.error&&retryable(errorStatus(r)))throw new IdentityTransportError();
 return r;
}
export async function readPage(get,current){
 check(current());
 let first;
 try{first=await get();}catch(e){if(!(e instanceof TypeError))throw e;first={status:errorStatus(e)??0,error:e};}
 check(current());
 const status=errorStatus(first);
 if(first.error&&retryable(status)){
  const again=await get();check(current());return again;
 }
 return first;
}
