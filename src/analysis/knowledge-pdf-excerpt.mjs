// Explicit, bounded, text-layer-only research excerpt; reuse the existing pinned local PDF.js loader.
// No rendering, OCR, document actions, upload, automatic note creation or credential storage.
import {loadLocalPdfJs,PDF_FILE_LIMIT} from '../ledger/pilot-pdf-reader.mjs';
import {privatePdfReference,readPrivatePdfReferences} from './knowledge-pdf-reference.mjs';
const fail=message=>{throw Error(message);};
export const PDF_EXCERPT_MAX_PAGE=100,PDF_EXCERPT_MAX_CHARS=24000;
export async function readResearchPdfPage(file,page,{engine,active=()=>true,signal}={}){
 const check=()=>{if(signal?.aborted||!active())fail('PDF 발췌가 취소되었습니다.');};
 if(!Number.isSafeInteger(page)||page<1||page>PDF_EXCERPT_MAX_PAGE)fail('1~100페이지 중 한 페이지를 지정하세요.');
 if(!file||!/\.pdf$/i.test(file.name??'')||!Number.isSafeInteger(file.size)||file.size<5||file.size>PDF_FILE_LIMIT)fail('텍스트 발췌는 8MB 이하 PDF만 지원합니다.');
 check();const bytes=new Uint8Array(await file.arrayBuffer());check();
 if(bytes.length!==file.size||new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')fail('PDF 파일 형식 또는 크기 오류');
 let runtime;try{runtime=engine??await loadLocalPdfJs();}catch{fail('로컬 PDF 판독 엔진 미연결 · 원본 연결은 유지됩니다.');}
 check();const {lib,assetRoot}=runtime;
 const task=lib.getDocument({data:bytes,cMapUrl:assetRoot+'cmaps/',cMapPacked:true,standardFontDataUrl:assetRoot+'standard_fonts/',wasmUrl:assetRoot+'wasm/',useSystemFonts:false,disableFontFace:true,stopAtErrors:true,isEvalSupported:false,enableXfa:false});
 let password=false,timer;
 const abort=()=>{void task.destroy().catch(()=>{});};signal?.addEventListener('abort',abort,{once:true});
 task.onPassword=()=>{password=true;void task.destroy().catch(()=>{});};
 const read=async()=>{
  const pdf=await task.promise;check();
  if(!Number.isSafeInteger(pdf.numPages)||pdf.numPages<page)fail('선택한 페이지가 PDF에 없습니다.');
  const current=await pdf.getPage(page);check();
  try{
   const content=await current.getTextContent();check();
   if(!Array.isArray(content.items)||content.items.length>10000)fail('PDF 텍스트 항목 한도 초과');
   const lines=[];let line='',total=0;
   function flush(){if(line.trim())lines.push(line.trim());line='';}
   for(const it of content.items){
    if(typeof it.str!=='string')continue;
    // Preserve engine reading order, not a guessed table or reconstructed layout.
    const str=it.str.replace(/[\r\n\u2028\u2029\x00-\x1f\x7f]/g,' ').trim();
    total+=str.length+1;if(total>PDF_EXCERPT_MAX_CHARS)fail('PDF 페이지 텍스트 한도 초과');
    if(str)line+=(line?' ':'')+str;if(it.hasEOL)flush();
   }
   flush();if(!lines.length)fail('선택 페이지에 텍스트층 없음 · 이미지형은 직접 확인하세요.');
   return {page,pages:pdf.numPages,lines};
  }finally{current.cleanup();}
 };
 try{
  return await Promise.race([read(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PDF 판독 시간 초과 · 원본 연결 유지')),20000);})]);
 }catch(e){check();if(password||e?.name==='PasswordException')fail('암호화 PDF는 자동 발췌하지 않습니다. 원본을 직접 확인하세요.');throw e;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);try{await task.destroy();}catch{}}
}

export function researchPdfExcerpt(body,meta,result,from,to){
 const reference=privatePdfReference(meta),refs=readPrivatePdfReferences(body);
 if(!reference||!refs?.some(x=>privatePdfReference(x)===reference))fail('연결한 PDF 지문과 본문이 다릅니다.');
 if(!Number.isSafeInteger(result?.page)||result.page<1||result.page>PDF_EXCERPT_MAX_PAGE||!Array.isArray(result.lines)||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<1||from>to||to>result.lines.length)fail('발췌 줄 범위를 확인하세요.');
 const selected=result.lines.slice(from-1,to);
 if(selected.some(x=>typeof x!=='string'||/[\r\n\u2028\u2029\x00-\x1f\x7f]/.test(x)))fail('발췌 텍스트 형식 오류');
 // Prefix every extracted line so a document cannot impersonate a canonical research reference.
 const excerpt='PDF 텍스트 발췌 · SHA-256 '+meta.sha256+' · '+result.page+'페이지 · '+from+'~'+to+'행 · 판독 순서, 직접 확인 필요\n'+selected.map(x=>'PDF | '+x).join('\n');
 const next=body+'\n'+excerpt;
 if(next.length>5000)fail('본문 5,000자 한도 · 발췌 범위를 줄이세요.');
 return {excerpt,body:next};
}
