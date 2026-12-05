import {auditSamsungStatement,samsungLayoutSummary,formatSamsungAudit} from '../ledger/pilot-samsung-statement-audit.mjs?v=20261205-r3';
import {extractSamsungStatementPdf,SAMSUNG_DISPATCH_VERSION} from '../ledger/pilot-samsung-pdf-dispatch.mjs?v=20261206-r4';
import {extractPdfPages} from '../ledger/pilot-pdf-reader.mjs?v=20261205-r3';
const $=id=>document.getElementById(id);
$('pdfVersion').textContent='PDF 분석기 '+SAMSUNG_DISPATCH_VERSION;
let generation=0,pages=[];
function reset({file=false,password=true}={}){
 generation++;pages=[];$('pdfTableStatus').textContent='';$('pdfLayout').textContent='';$('pdfAudit').textContent='';$('pdfResult').hidden=true;$('pdfText').hidden=true;$('pdfText').textContent='';$('pdfPage').replaceChildren();$('pdfSummary').textContent='';$('pdfRead').disabled=false;
 if(file)$('pdfFile').value='';if(password)$('pdfPassword').value='';
}
function displayPage(){
 const page=pages[Number($('pdfPage').value)];
 // Sort for visual review, not transaction extraction.
 $('pdfText').textContent=$('pdfText').hidden||!page?'':page.items.slice().sort((a,b)=>Math.round(a.y/2)-Math.round(b.y/2)||a.x-b.x).map(x=>x.text).join('\n');
}
$('pdfFile').addEventListener('change',()=>{reset();$('pdfStatus').textContent='암호가 있으면 입력 후 읽기 테스트를 누르세요.';});
$('pdfPassword').addEventListener('input',()=>{reset({password:false});$('pdfStatus').textContent='읽기 테스트를 누르세요.';});
$('pdfClear').addEventListener('click',()=>{reset({file:true});$('pdfStatus').textContent='자료를 지웠습니다.';});
$('pdfPage').addEventListener('change',displayPage);
$('pdfShow').addEventListener('click',()=>{$('pdfText').hidden=!$('pdfText').hidden;displayPage();});
window.addEventListener('pagehide',()=>reset({file:true}));
$('pdfRead').addEventListener('click',async()=>{
 const file=$('pdfFile').files?.[0],password=$('pdfPassword').value;
 reset();const token=generation,active=()=>generation===token;
 $('pdfRead').disabled=true;$('pdfStatus').textContent='브라우저에서 PDF 읽는 중…';
 try{
  const result=await extractPdfPages(file,{password,active});
  if(!active())return;
  pages=result;
  const count=pages.reduce((s,p)=>s+p.items.length,0);
  $('pdfSummary').textContent='총 '+pages.length+'페이지 · 텍스트 항목 '+count.toLocaleString('ko-KR')+'개 · 원장 변경 없음';
  for(const [i,p] of pages.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=p.page+'페이지 ('+p.items.length+'개)';$('pdfPage').append(o);}
  $('pdfResult').hidden=false;$('pdfStatus').textContent='PDF 읽기 성공';
  $('pdfLayout').textContent=JSON.stringify(samsungLayoutSummary(pages),null,1);
  try{const t=extractSamsungStatementPdf(pages);$('pdfTableStatus').textContent='거래표 추출 '+t.rows.length+'건 · 페이지별 '+t.counts.join(' / ')+'건 · '+(t.layout==='CLIPPED_A4'?'잘림형 A4':'기본형');try{$('pdfAudit').textContent=formatSamsungAudit(auditSamsungStatement(t.rows));}catch(error){$('pdfAudit').textContent='원본 내부 검산 보류: '+error.message;}}catch(error){$('pdfTableStatus').textContent='거래표 추출 보류: '+error.message;}
 }catch(error){if(active())$('pdfStatus').textContent='읽기 실패: '+error.message;}
 finally{if(active())$('pdfRead').disabled=false;}
});
