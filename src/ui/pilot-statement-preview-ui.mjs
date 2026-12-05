import {extractSamsungClippedLayout} from '../ledger/pilot-samsung-clipped-layout.mjs?v=20261205-r3';
import {auditSamsungStatement,samsungLayoutSummary,formatSamsungAudit} from '../ledger/pilot-samsung-statement-audit.mjs?v=20261205-r3';
import {extractSamsungPdfRows,SAMSUNG_PDF_PARSER_VERSION} from '../ledger/pilot-samsung-pdf-table.mjs?v=20261205-r3';
import {extractPdfPages} from '../ledger/pilot-pdf-reader.mjs?v=20261205-r3';
import {isSamsungExtractedRows,convertSamsungExtractedRows,SAMSUNG_EXTRACTED_CSV} from '../ledger/pilot-samsung-statement.mjs?v=20261205-r3';
import {parseStatementCsv,normalizeStatementRows} from '../ledger/pilot-statement-normalize.mjs?v=20261205-r3';
import {previewStatementAppend} from '../ledger/pilot-statement-append.mjs?v=20261205-r3';
import {projectLedger} from '../ledger/pilot-portfolio-projection.mjs';
import {CREDIT_TYPES,DEBIT_TYPES,tradeSettlement} from '../ledger/pilot-brokerage-settlement.mjs';

export const TEMPLATE_COLUMNS=Object.freeze(Object.fromEntries(['reference','sequence','date','type','currency','postCash','page','amount','symbol','qty','price','settlementAmount','postQty','commissionUsd','toCurrency','toAmount','toPostCash'].map(k=>[k,k])));
const TYPE_MAP=Object.freeze(Object.fromEntries(['BUY','SELL','FX',...CREDIT_TYPES,...DEBIT_TYPES].map(k=>[k,k])));
export const TEMPLATE_CSV='\uFEFF'+Object.keys(TEMPLATE_COLUMNS).join(',')+'\r\n';
export const FILE_LIMIT=8_000_000;

export async function readStatementFile(file){
 if(!file||typeof file.name!=='string'||!Number.isFinite(file.size)||file.size<=0||file.size>FILE_LIMIT)throw Error('파일은 8MB 이하로 선택하세요.');
 if(/\.(pdf|xlsx|xls)$/i.test(file.name))throw Error('PDF/Excel 원본 서식 검증 전입니다. 현재는 표준 UTF-8 CSV만 미리보기할 수 있습니다.');
 if(!/\.csv$/i.test(file.name))throw Error('지원하지 않는 파일 형식입니다.');
 // Reject wrong encoding or binary files; never send source to another service.
 const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
 return parseStatementCsv(text);
}
export function buildStatementPreview(ledger,rows,{broker,accountId,accountVerified}){
 const samsung=isSamsungExtractedRows(rows);
 if(samsung&&!['samsung','hana'].includes(broker))throw Error('삼성증권 추출 표는 삼성증권 또는 외환하나를 선택해야 합니다.');
 if(samsung)broker='samsung';
 const entries=normalizeStatementRows(samsung?convertSamsungExtractedRows(rows):rows,{broker,accountId,accountVerified,columns:TEMPLATE_COLUMNS,typeMap:TYPE_MAP});
 const result=previewStatementAppend(ledger,{accountId,entries});
 const before=projectLedger(ledger,accountId),after=projectLedger(result.candidate,accountId);
 const ids=new Set(result.duplicateIds);
 return {result,before,after,request:{accountId,entries},entries:entries.map(e=>({date:e.date,type:e.type,symbol:e.symbol||'',qty:e.qty??null,currency:e.currency,amount:['BUY','SELL'].includes(e.type)?tradeSettlement(e):e.amount,toCurrency:e.toCurrency??null,toAmount:e.toAmount??null,duplicate:ids.has(e.id)}))};
}
export function createStatementPreviewUi({getLedger,authorize,getOwner,registrationEnabled=false,commitPreview,doc=document}){
 const $=id=>doc.getElementById(id);
 if($('statementVersion'))$('statementVersion').textContent='PDF 분석기 20261205-r3 (기본 '+SAMSUNG_PDF_PARSER_VERSION+')';
 let generation=0,rawRows=[],rawPage=0,prepared=null,committing=false;
 const setCommitButton=()=>{if($('statementCommit'))$('statementCommit').disabled=!(registrationEnabled&&typeof commitPreview==='function'&&prepared?.preview.addedCount>0&&$('statementFinalCheck')?.checked&&!committing);};
 const setStatus=s=>$('statementStatus').textContent=s;
 const clearResult=()=>{if($('statementAudit'))$('statementAudit').textContent='';if($('statementLayout'))$('statementLayout').textContent='';prepared=null;if($('statementFinalCheck'))$('statementFinalCheck').checked=false;setCommitButton();rawRows=[];rawPage=0;if($('statementRawResult')){$('statementRawResult').hidden=true;$('statementRawRows').replaceChildren();$('statementRawCounts').textContent='';}$('statementRows').replaceChildren();$('statementHoldings').replaceChildren();$('statementResult').hidden=true;$('statementCounts').textContent='';$('statementCash').textContent='';$('statementLimit').textContent='';};
 function invalidate({clearFile=false}={}){
  generation++;clearResult();setStatus('');$('statementAnalyze').disabled=false;
  if(clearFile){$('statementFile').value='';$('statementVerified').checked=false;if($('statementPassword'))$('statementPassword').value='';}
 }
 function refresh(){
  invalidate({clearFile:true});
  const s=$('statementAccount'),old=s.value;
  s.replaceChildren();
  for(const a of getLedger().accounts){const o=doc.createElement('option');o.value=a.id;o.textContent=a.name;s.append(o);}
  s.value=getLedger().accounts.some(a=>a.id===old)?old:(getLedger().accounts[0]?.id||'');
 }
 function cell(row,v){const td=doc.createElement('td');td.textContent=String(v??'—');row.append(td);}
 const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:6});
 function displayRaw({rows,counts}){
  if(!$('statementRawResult'))return;
  $('statementRawCounts').textContent='PDF '+counts.length+'페이지 · 추출 '+rows.length+'건 · 페이지별 '+counts.join(' / ')+'건 · 원본과 직접 비교 필요';
  rawRows=rows;rawPage=0;renderRawPage();
  $('statementRawResult').hidden=false;
 }
 function renderRawPage(){
  $('statementRawRows').replaceChildren();
  const n=Math.max(1,Math.ceil(rawRows.length/50));
  if($('statementRawPage')){$('statementRawPage').textContent=(rawPage+1)+' / '+n+' · 총 '+rawRows.length+'건';$('statementRawPrev').disabled=rawPage===0;$('statementRawNext').disabled=rawPage+1>=n;}
  for(const r of rawRows.slice(rawPage*50,(rawPage+1)*50)){
   const tr=doc.createElement('tr');
   for(const v of [r['원본페이지'],r['거래일자'],r['거래번호'],r['거래명'],r['종목명'],r['거래수량'],r['거래단가'],r['외화거래금액'],r['외화정산금액'],r['잔고수량'],r['외화예수금액'],r['원화정산금액'],r['원화제세금'],r['원화현금잔액']])cell(tr,v);
   $('statementRawRows').append(tr);
  }
 }
 $('statementRawPrev')?.addEventListener('click',()=>{if(rawPage>0){rawPage--;renderRawPage();}});
 $('statementRawNext')?.addEventListener('click',()=>{if((rawPage+1)*50<rawRows.length){rawPage++;renderRawPage();}});
 function display(p){
  prepared={preview:p.result,request:p.request,owner:getOwner(),token:generation};setCommitButton();
  const {result,before,after,entries}=p;
  $('statementCounts').textContent='전체 '+entries.length+'건 · 신규 '+result.addedCount+'건 · 동일 중복 '+result.duplicateCount+'건'+(result.legacyMatches?.length?' (기존 원본 대조 '+result.legacyMatches.length+'건 포함)':'')+' · 잔고 검산 일치';
  $('statementCash').textContent=['USD','KRW'].map(c=>c+' '+fmt(before.cash[c])+' → '+fmt(after.cash[c])).join(' / ');
  for(const e of entries.slice(0,100)){
   const tr=doc.createElement('tr');
   for(const v of [e.date,e.type,e.symbol||'—',e.qty===null?'—':fmt(e.qty),e.currency+' '+fmt(e.amount)+(e.toCurrency?' → '+e.toCurrency+' '+fmt(e.toAmount):''),e.duplicate?'중복':'신규'])cell(tr,v);
   $('statementRows').append(tr);
  }
  const b=new Map(before.holdings.map(h=>[h.symbol,h.qty])),a=new Map(after.holdings.map(h=>[h.symbol,h.qty]));
  for(const symbol of [...new Set([...b.keys(),...a.keys()])].sort()){
   const tr=doc.createElement('tr');for(const v of [symbol,fmt(b.get(symbol)||0),fmt(a.get(symbol)||0)])cell(tr,v);$('statementHoldings').append(tr);
  }
  $('statementLimit').textContent=entries.length>100?'거래 미리보기는 처음 100건만 표시합니다. 검산은 전체 '+entries.length+'건에 적용했습니다.':'전체 거래 미리보기';
  $('statementResult').hidden=false;
 }
 for(const id of ['statementAccount','statementBroker','statementFile'])$(id).addEventListener('change',()=>{invalidate();$('statementVerified').checked=false;if($('statementPassword'))$('statementPassword').value='';});
 $('statementPassword')?.addEventListener('input',()=>invalidate());
 $('statementVerified').addEventListener('change',()=>invalidate());
 $('statementClear').addEventListener('click',()=>invalidate({clearFile:true}));
 $('statementTemplate').addEventListener('click',()=>{
  const samsung=['samsung','hana'].includes($('statementBroker').value);
  const url=URL.createObjectURL(new Blob([samsung?SAMSUNG_EXTRACTED_CSV:TEMPLATE_CSV],{type:'text/csv;charset=utf-8'}));const a=doc.createElement('a');a.href=url;a.download=samsung?'investlab-samsung-extracted-template.csv':'investlab-statement-template.csv';a.click();URL.revokeObjectURL(url);
 });
 $('statementFinalCheck')?.addEventListener('change',setCommitButton);
 $('statementCommit')?.addEventListener('click',async()=>{
  if(!registrationEnabled||committing||!prepared||!$('statementFinalCheck')?.checked||!prepared.preview.addedCount)return;
  const p=prepared,active=()=>p.token===generation&&p.owner===getOwner();
  if(!active())return;
  committing=true;setCommitButton();
  try{
   if(await authorize()!==p.owner||!active())throw Error('계정이 변경되었습니다.');
   const result=await commitPreview({owner:p.owner,request:p.request,preview:p.preview,active,confirmed:true});
   setStatus('신규 '+result.addedCount+'건 서버 등록 완료 · 기존 거래 유지');
  }catch(error){if(active()){invalidate({clearFile:true});setStatus('등록 중단: '+error.message);}}
  finally{committing=false;setCommitButton();}
 });
 $('statementAnalyze').addEventListener('click',async()=>{
  invalidate();const token=generation,owner=getOwner(),accountId=$('statementAccount').value,broker=$('statementBroker').value,file=$('statementFile').files?.[0],accountVerified=$('statementVerified').checked;
  $('statementAnalyze').disabled=true;
  const active=()=>token===generation&&owner&&owner===getOwner();
  try{
   if(!owner||!accountId||!accountVerified)throw Error('로그인·계좌 선택 및 원본 계좌 확인이 필요합니다.');
   if(await authorize()!==owner||!active())throw Error('로그인 계정이 변경되었습니다.');
   if(/\.pdf$/i.test(file?.name||'')){
    if(!['samsung','hana'].includes(broker))throw Error('PDF 직접 읽기는 삼성증권 발급 양식만 지원합니다.');
    const password=$('statementPassword')?.value||'';
    if($('statementPassword'))$('statementPassword').value='';
    const pages=await extractPdfPages(file,{password,active});
    if(!active())return;
    if(await authorize()!==owner||!active())return;
    if($('statementLayout'))$('statementLayout').textContent=JSON.stringify(samsungLayoutSummary(pages),null,1);
    let extracted;
    try{const clipped=pages[0].items.some(w=>String(w.text).replace(/\s/g,'')==='래일자'&&w.x<66);extracted=clipped?extractSamsungClippedLayout(pages):extractSamsungPdfRows(pages);}catch(error){setStatus('PDF '+pages.length+'페이지 읽기 성공 · 거래표 추출 중단: '+error.message+' · 원장 변경 없음');return;}
    displayRaw(extracted);
    try{const audit=auditSamsungStatement(extracted.rows);if($('statementAudit'))$('statementAudit').textContent=formatSamsungAudit(audit);}catch(error){if($('statementAudit'))$('statementAudit').textContent='원본 내부 검산 보류: '+error.message;setStatus('거래표 '+extracted.rows.length+'건 추출 · 원본 내부 검산 보류 · 원장 변경 없음');return;}
    try{
     const p=buildStatementPreview(getLedger(),extracted.rows,{broker,accountId,accountVerified});
     if(!active())return;
     display(p);setStatus('거래표 추출 및 원장 검산 완료 · 검토 전용 · 원장 변경 없음');
    }catch(error){setStatus('거래표 '+extracted.rows.length+'건 추출 · 원장 검산/대조 보류: '+error.message+' · 원장 변경 없음');}
    return;
   }
   const rows=await readStatementFile(file);
   if(!active())return;
   if(await authorize()!==owner||!active())throw Error('로그인 계정이 변경되었습니다.');
   const p=buildStatementPreview(getLedger(),rows,{broker,accountId,accountVerified});
   if(!active())return;
   display(p);setStatus('검토 전용입니다. 기존 원장과 서버에 저장하지 않았습니다.');
  }catch(error){if(token===generation){clearResult();setStatus('검토 중단: '+error.message);}}
  finally{if(token===generation)$('statementAnalyze').disabled=false;}
 });
 return {refresh,invalidate};
}
