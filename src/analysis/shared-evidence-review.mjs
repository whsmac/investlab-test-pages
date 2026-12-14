// D9-A3: public evidence metadata only. No file upload, external fetch, or model promotion.
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const text=(v,n)=>typeof v==='string'&&v.length<=n;
export const REVIEW_FILE_MAX=10*1024*1024;
const mimeExt={'application/pdf':['pdf'],'image/jpeg':['jpg','jpeg'],'image/png':['png'],'image/webp':['webp']};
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
   let u;try{u=new URL(item.url);}catch{throw Error('출처 URL 오류');}
   req(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search&&!u.port&&u.hostname.includes('.')&&!/^\d|^\[/.test(u.hostname)&&!/(^|\.)(local|localhost|internal|test|invalid)$/.test(u.hostname),'공개 HTTPS 주소만 허용 · 인증정보/쿼리 제외');
   normalized={...base,kind:'url',url:u.href};key='url:'+u.href;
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
