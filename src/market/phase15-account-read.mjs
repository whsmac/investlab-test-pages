const check=ok=>{if(!ok)throw Error('계정 이력 확인 실패')};
// One retry for intermittent network/server failures. Never retry authentication or access errors.
export const retryable=status=>status===0||status===408||status===429||status>=500&&status<600;
export const manualHttpFailure=status=>Number.isInteger(status)&&status>=400&&status<500&&!retryable(status);
// An explicit access denial always wins over an outer transport status.
export function errorStatus(r){
 const codes=[r?.status,r?.error?.status,r?.response?.status,r?.error?.response?.status];
 // An outer success status must not hide an explicit nested failure.
 // Some client adapters resolve with a TypeError instead of rejecting. Apply
 // the existing network-error policy to that shape too, only after explicit
 // HTTP failures (particularly access denials) have taken precedence.
 return codes.find(c=>c===401||c===403)??codes.find(manualHttpFailure)??codes.find(c=>Number.isInteger(c)&&c>=400&&c<600)??codes.find(c=>c===0)??
  (r instanceof TypeError||r?.error instanceof TypeError?0:undefined)??codes.find(c=>c!=null);
}
export class IdentityTransportError extends Error{}
// A returned foreign document is not a missing or corrupt same-owner edition.
// Consumers that retain validated partial slices must invalidate that session.
export class DocumentIdentityError extends Error{constructor(message='계정 자료 소유자 또는 모듈 확인 실패'){super(message);}}
export function checkDocumentAccess(result){
 if([401,403].includes(errorStatus(result)))throw new DocumentIdentityError('계정 자료 접근 거부');
}
export function checkDocumentScope(row,owner){
 if(row?.user_id!==owner||row?.module!=='research_reference')throw new DocumentIdentityError();
}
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
 const attempt=async()=>{
  try{
   const result=await get(),status=errorStatus(result);
   // An explicit HTTP failure is not a successful empty page, even if an
   // adapter omitted its error object or returned stale data alongside it.
   if(!result?.error&&(status===0||Number.isInteger(status)&&status>=400&&status<600))
    return {...result,data:null,count:null,error:{status}};
   return result;
  }catch(e){
   const status=errorStatus(e);
   // Some adapters reject with an ordinary Error carrying an HTTP status.
   // Keep explicit HTTP evidence on the same bounded retry/access path.
   // Unclassified programming errors are still propagated.
   if(!(e instanceof TypeError)&&!(status===0||Number.isInteger(status)&&status>=400&&status<600))throw e;
   return {status:status??0,error:e};
  }
 };
 const first=await attempt();
 check(current());
 const status=errorStatus(first);
 if(first.error&&retryable(status)){
  const again=await attempt();check(current());return again;
 }
 return first;
}

// A null total cannot distinguish a capped result from missing documents.
// Each continuation requests only unseen keys and must make progress.
export async function readExactDocuments(client,owner,keys,current){
 check(current()&&typeof owner==='string'&&owner.length&&keys.length>0&&keys.length<=20&&
  keys.every(k=>typeof k==='string'&&k.length)&&new Set(keys).size===keys.length);
 const missing=new Set(keys),rows=[];
 let remaining,unknownTotal=false;
 do{
  const requested=[...missing];
  const result=await readPage(()=>client.from('investlab_phase2_documents')
   .select('user_id,module,document_key,revision,payload',{count:'exact'})
   .eq('user_id',owner).eq('module','research_reference')
   .in('document_key',requested).limit(requested.length+1),current);
  checkDocumentAccess(result);
  const {data,error,count}=result;
  check(!error&&current()&&Array.isArray(data));
  for(const r of data)checkDocumentScope(r,owner);
  check(data.length<=requested.length);
  if(count==null)unknownTotal=true;
  if(count!=null){
   check(Number.isSafeInteger(count)&&count>=data.length&&count<=requested.length&&
    (remaining===undefined||count===remaining));
   remaining=count;
  }
  for(const r of data){
   check(missing.delete(r.document_key));
   rows.push(r);
  }
  if(remaining===undefined){
   if(unknownTotal&&data.length&&missing.size)continue;
   break;
  }
  check(data.length<=remaining&&(!remaining||data.length>0));
  remaining-=data.length;
 }while(remaining===undefined||remaining>0);
 check(current());
 return rows;
}
