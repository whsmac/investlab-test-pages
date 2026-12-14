// D9-A3: public evidence metadata only. No file upload, external fetch, or model promotion.
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const text=(v,n)=>typeof v==='string'&&v.length<=n;
export const REVIEW_FILE_MAX=10*1024*1024;
const mimeExt={'application/pdf':['pdf'],'image/jpeg':['jpg','jpeg'],'image/png':['png'],'image/webp':['webp']};
// Explicit public video/post identifiers only. No external network access.
export function normalizePublicEvidenceUrl(raw){
 req(text(raw,2048),'출처 형식 오류');
 let u;try{u=new URL(raw);}catch{throw Error('출처 URL 오류');}
 req(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&!/^\d|^\[/.test(u.hostname)&&!/(^|\.)(local|localhost|internal|test|invalid)$/.test(u.hostname),'공개 HTTPS 주소만 허용');
 const h=u.hostname,p=u.pathname;
 if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(h)){
  let id=null;
  if(h==='youtu.be')id=/^\/([A-Za-z0-9_-]{11})\/?$/.exec(p)?.[1];
  else if(p==='/watch'&&u.searchParams.getAll('v').length===1)id=u.searchParams.get('v');
  else id=/^\/(?:shorts|live)\/([A-Za-z0-9_-]{11})\/?$/.exec(p)?.[1];
  req(typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id),'유튜브 공개 영상 주소 확인 필요');
  return 'https://www.youtube.com/watch?v='+id;
 }
 if(['x.com','www.x.com','twitter.com','www.twitter.com','mobile.twitter.com'].includes(h)){
  const match=/^\/(?:[A-Za-z0-9_]{1,15}|i\/web)\/status\/([0-9]{1,22})\/?$/.exec(p);
  req(match,'X 공개 게시물 주소 확인 필요');
  return 'https://x.com/i/web/status/'+match[1];
 }
 req(!u.hash&&!u.search,'일반 출처는 인증정보·쿼리·fragment 제외');
 return u.href;
}
// Magic-byte and digest checks are preliminary, not malware scanning or full parsing.
export async function inspectEvidenceBytes(bytes,mime){
 req(bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=REVIEW_FILE_MAX&&Object.hasOwn(mimeExt,mime),'파일 크기 또는 형식 오류');
 const at=(offset,signature)=>signature.every((b,i)=>bytes[offset+i]===b);
 const ok=mime==='application/pdf'?at(0,[37,80,68,70,45]):
  mime==='image/jpeg'?at(0,[255,216,255]):
  mime==='image/png'?at(0,[137,80,78,71,13,10,26,10]):
  mime==='image/webp'?at(0,[82,73,70,70])&&at(8,[87,69,66,80]):false;
 req(ok,'확장자와 실제 파일 시작 형식 불일치');
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return {mime,size:bytes.length,sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),reviewStatus:'unverified',uploadStatus:'not_uploaded'};
}
export function normalizeEvidence(items,{entryId,consent=false}={}){
 req(consent===true&&uuid(entryId),'공동자료 연결 및 공개 동의 필요');
 req(Array.isArray(items)&&items.length<=10,'첨부는 최대 10건');
 const seen=new Set(),ids=new Set();
 return items.map(item=>{
  req(item&&uuid(item.id)&&!ids.has(item.id)&&day(item.observedDate)&&text(item.label,160),'첨부 식별 또는 수집일 오류');
  ids.add(item.id);let normalized,key;
  const base={id:item.id,label:item.label.trim(),observedDate:item.observedDate};
  if(item.kind==='url'){
   req(exact(item,['id','kind','label','observedDate','url'])&&text(item.url,2048),'출처 형식 오류');
   const url=normalizePublicEvidenceUrl(item.url);
   normalized={...base,kind:'url',url};key='url:'+url;
  }else if(item.kind==='file'){
   req(exact(item,['id','kind','label','observedDate','name','mime','size','sha256'])&&text(item.name,180)&&item.name.trim()===item.name&&item.name.length>0&&!/[\\/\x00-\x1f\x7f]/.test(item.name)&&Object.hasOwn(mimeExt,item.mime)&&mimeExt[item.mime].includes(item.name.split('.').at(-1).toLowerCase())&&Number.isSafeInteger(item.size)&&item.size>0&&item.size<=REVIEW_FILE_MAX&&typeof item.sha256==='string'&&/^[a-f0-9]{64}$/.test(item.sha256),'파일 메타데이터 오류');
   normalized={...base,kind:'file',name:item.name,mime:item.mime,size:item.size,sha256:item.sha256};key='file:'+item.sha256;
  }else{
   req(item.kind==='ai_exchange'&&exact(item,['id','kind','label','observedDate','question','answer'])&&text(item.question,10000)&&text(item.answer,30000)&&item.question.trim()&&item.answer.trim(),'AI 질문/답변 오류');
   normalized={...base,kind:'ai_exchange',question:item.question.trim(),answer:item.answer.trim()};key=JSON.stringify(['ai',normalized.question,normalized.answer]);
  }
  req(!seen.has(key),'동일 근거자료 중복');seen.add(key);
  return {...normalized,entryId,reviewStatus:'unverified',modelEligible:false,uploadStatus:'not_uploaded'};
 });
}
