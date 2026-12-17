// Local attachment envelope. Preliminary signature check only, not full parsing/malware scanning.
// Never renders embedded file bytes or performs network activity.
export const NOTEBOOK_ATTACHMENT_MAX=1024*1024;
export const NOTEBOOK_ATTACHMENT_TOTAL_MAX=2*1024*1024;
const req=(v,m)=>{if(!v)throw Error(m);};
const types={'application/pdf':['pdf'],'image/jpeg':['jpg','jpeg'],'image/png':['png'],'image/webp':['webp']};
function nameOK(name,mime){return typeof name==='string'&&name.length>0&&name.length<=180&&name.trim()===name&&!/[\\/\x00-\x1f\x7f]/.test(name)&&Object.hasOwn(types,mime)&&types[mime].includes(name.split('.').at(-1).toLowerCase());}
function checkBytes(bytes,mime){
 req(bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=NOTEBOOK_ATTACHMENT_MAX,'첨부 파일은 1MB 이하만 가능');
 const at=(i,s)=>s.every((v,j)=>bytes[i+j]===v);
 const ok=mime==='application/pdf'?at(0,[37,80,68,70,45]):mime==='image/png'?at(0,[137,80,78,71,13,10,26,10]):mime==='image/jpeg'?at(0,[255,216,255]):mime==='image/webp'?at(0,[82,73,70,70])&&at(8,[87,69,66,80]):false;
 req(ok,'PDF / 이미지 시작 바이트 형식 불일치');
}
function encode(bytes){let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw);}
export function createNotebookAttachment(name,mime,bytes){
 req(nameOK(name,mime),'지원하지 않는 파일명/형식 (PDF, PNG, JPEG, WebP)');checkBytes(bytes,mime);return {name,mime,size:bytes.length,base64:encode(bytes)};
}
export function readNotebookAttachment(value){
 req(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===4&&['name','mime','size','base64'].every(k=>Object.hasOwn(value,k))&&nameOK(value.name,value.mime)&&Number.isSafeInteger(value.size)&&value.size>0&&value.size<=NOTEBOOK_ATTACHMENT_MAX&&typeof value.base64==='string'&&value.base64.length===4*Math.ceil(value.size/3),'첨부 파일 형식/크기 오류');
 let raw;try{raw=atob(value.base64);}catch{throw Error('첨부 파일 인코딩 오류');}
 req(raw.length===value.size&&btoa(raw)===value.base64,'첨부 파일 인코딩/크기 불일치');
 const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));checkBytes(bytes,value.mime);return bytes;
}
