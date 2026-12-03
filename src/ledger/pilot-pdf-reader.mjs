// PDF reader: memory only. Caller supplies bytes and document password.
export const PDF_VERSION='6.5.438';
export const PDF_FILE_LIMIT=8_000_000;
export async function loadLocalPdfJs(){
 const root=new URL('../../vendor/pdfjs/',import.meta.url);
 const lib=await import(new URL('pdf.mjs',root).href);
 if(lib.version!==PDF_VERSION)throw Error('PDF 엔진 버전 불일치');
 lib.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',root).href;
 return {lib,assetRoot:root.href};
}
export async function extractPdfPages(file,{password='',engine,active=()=>true}={}){
 if(!file||!/\.pdf$/i.test(file.name||'')||!Number.isFinite(file.size)||file.size<=0||file.size>PDF_FILE_LIMIT)throw Error('8MB 이하 PDF 파일을 선택하세요.');
 const check=()=>{if(!active())throw Error('PDF 분석이 취소되었습니다.');};
 check();const bytes=new Uint8Array(await file.arrayBuffer());check();
 if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('PDF 파일 형식 오류');
 const {lib,assetRoot}=engine||await loadLocalPdfJs();check();
 const task=lib.getDocument({data:bytes,password,cMapUrl:assetRoot+'cmaps/',cMapPacked:true,standardFontDataUrl:assetRoot+'standard_fonts/',wasmUrl:assetRoot+'wasm/',useSystemFonts:false,disableFontFace:true,stopAtErrors:true});
 let requested=null;
 task.onPassword=(_update,reason)=>{
  requested=reason===lib.PasswordResponses.INCORRECT_PASSWORD?'PDF 암호가 올바르지 않습니다.':'PDF 암호를 입력하세요.';
  void task.destroy().catch(()=>{});
 };
 try{
  const pdf=await task.promise;check();
  if(pdf.numPages<1||pdf.numPages>100)throw Error('PDF는 최대 100페이지까지 지원합니다.');
  const pages=[];
  for(let p=1;p<=pdf.numPages;p++){
   check();const page=await pdf.getPage(p);check();
   const view=page.getViewport({scale:1});
   const content=await page.getTextContent();check();
   const items=content.items.filter(x=>typeof x.str==='string'&&x.str.trim()).map(x=>{
    const t=x.transform;
    const [a,b,c,d,e,f]=view.transform;
    const px=a*t[4]+c*t[5]+e,py=b*t[4]+d*t[5]+f;
    return {text:x.str,x:px,y:py,width:x.width,height:x.height};
   });
   if(!items.length)throw Error(p+'페이지 텍스트 없음 · 이미지형 PDF는 별도 처리 필요');
   if(items.length>50000||items.some(x=>![x.x,x.y,x.width,x.height].every(Number.isFinite)))throw Error('PDF 텍스트 좌표 또는 항목 수 오류');
   pages.push({page:p,width:view.width,height:view.height,items});
   page.cleanup();
  }
  return pages;
 }catch(error){
  if(requested)throw Error(requested);
  if(error?.name==='PasswordException')throw Error('PDF 암호를 확인하세요.');
  throw error;
 }finally{try{await task.destroy();}catch{}}
}
