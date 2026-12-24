import {inspectEvidenceBytes,REVIEW_FILE_MAX} from './shared-evidence-review.mjs';
export const PDF_REFERENCE_LIMIT=3;
export const PDF_TAB_BYTES=3*REVIEW_FILE_MAX;
const prefix='PDF 원본 지문: ';
const valid=(x)=>x&&typeof x.sha256==='string'&&/^[a-f0-9]{64}$/.test(x.sha256)&&Number.isSafeInteger(x.size)&&x.size>0&&x.size<=REVIEW_FILE_MAX;
export function privatePdfReference(x){return valid(x)?prefix+x.sha256+' / '+x.size+' bytes':'';}
export function readPrivatePdfReferences(body){
 if(typeof body!=='string'||body.length>30000)return null;
 const vals=[];
 for(const line of body.split('\n')){
  if(!line.trimStart().startsWith('PDF 원본 지문:'))continue;
  const m=/^PDF 원본 지문: ([a-f0-9]{64}) \/ ([1-9][0-9]*) bytes$/.exec(line);
  if(!m)return null;
  const x={sha256:m[1],size:Number(m[2])};
  if(!valid(x)||privatePdfReference(x)!==line||vals.some(v=>v.sha256===x.sha256)||vals.length>=PDF_REFERENCE_LIMIT)return null;
  vals.push(x);
 }
 return vals;
}
export function appendPrivatePdfReference(body,meta){
 const refs=readPrivatePdfReferences(body),line=privatePdfReference(meta);
 if(!refs||!line)return null;
 const prior=refs.find(x=>x.sha256===meta.sha256);
 if(prior)return prior.size===meta.size?body:null;
 if(refs.length>=PDF_REFERENCE_LIMIT)return null;
 const next=(body.trim()?body:'PDF 연구자료')+'\n'+line;
 return next.length<=5000?next:null;
}
export async function inspectPrivatePdf(file){
 if(!file||typeof file.name!=='string'||file.name.length<5||file.name.length>180||file.name.trim()!==file.name||/[\\/\x00-\x1f\x7f]/.test(file.name)||!file.name.toLowerCase().endsWith('.pdf')||
  !['application/pdf',''].includes(file.type)||!Number.isSafeInteger(file.size)||file.size<5||file.size>REVIEW_FILE_MAX)throw Error('10MB 이하 PDF 파일명을 확인하세요.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length!==file.size)throw Error('파일의 크기가 일치하지 않습니다.');
 const {sha256,size}=await inspectEvidenceBytes(bytes,'application/pdf');
 return {sha256,size};
}
