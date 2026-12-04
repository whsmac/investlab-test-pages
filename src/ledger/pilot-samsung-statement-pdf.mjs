import {statementRowsFromWords,samsungRowsToCsv} from './pilot-samsung-statement-adapter.mjs';
const root=new URL('../../assets/pdfjs/',import.meta.url);
export const PDFJS_VERSION='6.5.438';
export function positionedWords(content,viewport){
 const words=[];
 for(const item of content.items){
  if(typeof item.str!=='string'||!item.str.trim())continue;
  const [a,b,c,d,x,y]=item.transform;
  const h=Math.hypot(c,d);
  if(!Number.isFinite(h)||h<=0||Math.abs(b)>0.01||Math.abs(c)>0.01)throw Error('회전 또는 비표준 텍스트 양식입니다.');
  const point=viewport.convertToViewportPoint(x,y);
  words.push({text:item.str,x:point[0],y:point[1]-0.9*h});
 }
 return words;
}
export function verifyStatementPages(pages){
 const first=pages[0]||[];
 const join=ws=>ws.sort((a,b)=>a.x-b.x).map(w=>w.text).join('').replace(/\s/g,'');
 const periodLabel=first.find(w=>w.text.replace(/\s/g,'')==='조회일자');
 if(!periodLabel)throw Error('조회기간을 찾을 수 없습니다.');
 const periodText=join(first.filter(w=>w.x>=530&&w.x<705&&Math.abs(w.y-periodLabel.y)<3));
 const m=periodText.match(/^(\d{4}-\d{2}-\d{2})~(\d{4}-\d{2}-\d{2})$/);
 if(!m)throw Error('조회기간 판독 실패: 단일 연도 원본을 선택하세요.');
 for(let i=0;i<pages.length;i++){
  const page=pages[i];
  const footer=join(page.filter(w=>w.x>=390&&w.x<460&&w.y>550&&w.y<580));
  if(footer!==(i+1)+'/'+pages.length)throw Error('PDF 페이지 번호 또는 누락 여부를 확인하세요.');
 }
 return {start:m[1],end:m[2]};
}
export async function readSamsungStatementPdf(file,{password='',signal}={}){
 if(!file||file.size>15000000)throw Error('15MB 이하 PDF 파일을 선택하세요.');
 if(signal?.aborted)throw Error('분석 취소');
 let pdfjs;
 try{pdfjs=await import(new URL('pdf.mjs',root).href);}catch{throw Error('PDF 읽기 구성요소가 설치되지 않았습니다. TEST 배포 검증이 필요합니다.');}
 if(pdfjs.version!==PDFJS_VERSION)throw Error('PDF 읽기 구성요소 버전이 일치하지 않습니다.');
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.mjs',root).href;
 const data=new Uint8Array(await file.arrayBuffer());
 if(signal?.aborted)throw Error('분석 취소');
 const task=pdfjs.getDocument({data,password,isEvalSupported:false,enableXfa:false,useSystemFonts:false,disableFontFace:true,cMapUrl:new URL('cmaps/',root).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',root).href,wasmUrl:new URL('wasm/',root).href});
 password='';
 const cancel=()=>{void task.destroy().catch(()=>{});};
 signal?.addEventListener('abort',cancel,{once:true});
 try{
  const pdf=await task.promise;
  if(pdf.numPages<1||pdf.numPages>200)throw Error('PDF는 200페이지까지 지원합니다.');
  const pages=[];
  for(let i=1;i<=pdf.numPages;i++){
   if(signal?.aborted)throw Error('분석 취소');
   const page=await pdf.getPage(i),view=page.getViewport({scale:1});
   if(Math.abs(view.width-842)>2||Math.abs(view.height-595)>2||page.rotate!==0)throw Error('지원하지 않는 PDF 페이지 크기 또는 회전');
   pages.push(positionedWords(await page.getTextContent(),view));page.cleanup();
  }
  const period=verifyStatementPages(pages);
  const rows=statementRowsFromWords(pages,period);
  return {csv:samsungRowsToCsv(rows),sourceCount:rows.length,period};
 }catch(e){
  if(e?.name==='PasswordException')throw Error('PDF 암호가 없거나 올바르지 않습니다. 암호 입력 후 파일을 다시 선택하세요.');
  throw e;
 }finally{signal?.removeEventListener('abort',cancel);await task.destroy().catch(()=>{});}
}
