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

// A limited response and a genuinely absent document are different. Only
// continue if the server confirms more matching keys than were returned.
export async function readExactDocuments(client,owner,keys,current){
 check(current()&&typeof owner==='string'&&owner.length&&keys.length>0&&keys.length<=20&&
  keys.every(k=>typeof k==='string'&&k.length)&&new Set(keys).size===keys.length);
 const missing=new Set(keys),rows=[];
 let remaining;
 do{
  const requested=[...missing];
  const {data,error,count}=await readPage(()=>client.from('investlab_phase2_documents')
   .select('user_id,module,document_key,revision,payload',{count:'exact'})
   .eq('user_id',owner).eq('module','research_reference')
   .in('document_key',requested).limit(requested.length+1),current);
  check(!error&&current()&&Array.isArray(data)&&data.length<=requested.length);
  if(count!=null){
   check(Number.isSafeInteger(count)&&count>=data.length&&count<=requested.length&&
    (remaining===undefined||count===remaining));
   remaining=count;
  }
  for(const r of data){
   check(r?.user_id===owner&&r.module==='research_reference'&&missing.delete(r.document_key));
   rows.push(r);
  }
  if(remaining===undefined)break;
  check(data.length<=remaining&&(!remaining||data.length>0));
  remaining-=data.length;
 }while(remaining);
 check(current());
 return rows;
}
