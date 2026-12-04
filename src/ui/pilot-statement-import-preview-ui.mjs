import {headers,normalizeStatementCsv} from '../ledger/pilot-statement-import-preview.mjs';
import {planStatementAppend} from '../ledger/pilot-statement-import-commit.mjs';
import {readSamsungStatementPdf} from '../ledger/pilot-samsung-statement-pdf.mjs';
export function mountStatementImportPreview({getDb,getOwner,commit}){
 const $=id=>document.getElementById(id),root=$('statementImportPanel'),account=$('entryAccount'),privateRoot=$('ledgerPrivate'),file=$('statementFile'),status=$('statementStatus'),body=$('statementRows'),target=$('statementAccount');
 if(!root||!account||!privateRoot)return;
 let generation=0,controller=null,pending=null,busy=false;
 const register=$('statementRegister'),balance=$('statementBalance'),ack=$('statementAck');
 const password=$('statementPassword');
 const updateAccount=()=>{target.textContent=account.selectedOptions[0]?.textContent||'선택된 계좌 없음';};
 function clear(message='자료를 선택하세요.'){
  generation++;pending=null;register.disabled=true;ack.checked=false;balance.replaceChildren();controller?.abort();controller=null;password.value='';file.value='';body.replaceChildren();status.textContent=message;updateAccount();
 }
 const visible=()=>!privateRoot.hidden;
 const f=n=>n===null||n===undefined?'—':String(n);
 function draw(rows){
  const review=planStatementAppend(getDb(),rows,account.value);
  pending=null;register.disabled=true;ack.checked=false;balance.replaceChildren();
  const reviewed=new Map(review.report.map(r=>[r.row,r]));
  body.replaceChildren();const valid=rows.filter(r=>r.ok),warnings=valid.filter(r=>r.warnings.length);
  status.textContent='총 '+rows.length+'건 · 변환 성공 '+valid.length+'건 (확인 필요 '+warnings.length+'건) · 형식 오류 '+(rows.length-valid.length)+'건. 원장에 저장되지 않았습니다.';
  status.textContent+=' 신규 후보 '+review.counts.new+'건 · 중복 '+review.counts.duplicate+'건 · 확인 필요 '+review.counts.blocked+'건. '+(review.validationError?'잔고 검증 실패: '+review.validationError:review.ready?'전체 신규 후보의 수량·현금 검증 통과':'일괄등록 불가 또는 신규 거래 없음');
  const fragment=document.createDocumentFragment();
  for(const row of rows){
   const r=row.record;const cells=row.ok?[row.row,r.date,r.type,r.symbol||'—',r.qty||'—',r.price||'—',r.currency,r.settlementAmount??r.amount,r.toCurrency?r.toCurrency+' '+r.toAmount:'—',f(r.postQty),Object.entries(r.postCash).map(([k,v])=>k+' '+v).join(' / ')||'—',[...row.warnings,reviewed.get(row.row)?.message].filter(Boolean).join(' / ')]: [row.row,'—','—','—','—','—','—','—','—','—','—',row.error];
   const tr=document.createElement('tr');
   for(const item of cells){const td=document.createElement('td');td.textContent=String(item);tr.append(td);}fragment.append(tr);
  }body.append(fragment);
  if(review.ready){
   const line=(label,before,after)=>{const el=document.createElement('p');el.textContent=label+': '+before+' → '+after;balance.append(el);};
   for(const cur of ['USD','KRW'])line(cur+' 현금잔고',review.before.cash[cur].toLocaleString('en-US',{maximumFractionDigits:cur==='USD'?2:0}),review.after.cash[cur].toLocaleString('en-US',{maximumFractionDigits:cur==='USD'?2:0}));
   const b=new Map(review.before.holdings.map(h=>[h.symbol,h.qty])),a=new Map(review.after.holdings.map(h=>[h.symbol,h.qty]));
   for(const symbol of [...new Set([...b.keys(),...a.keys()])].sort())line(symbol+' 보유수량',b.get(symbol)||0,a.get(symbol)||0);
   const owner=getOwner();if(owner)pending={rows,accountId:account.value,snapshot:review.snapshot,owner,count:review.counts.new};
   register.textContent='신규 거래 '+review.counts.new+'건 일괄등록';
  }
 }
 file.addEventListener('change',async()=>{
  const selected=file.files[0];let secret=password.value;clear();if(!selected)return;
  const ticket=generation,id=account.value;
  if(!visible()||!id){status.textContent='원장에 로그인하고 거래 입력의 대상 계좌를 선택하세요.';return;}
  const isPdf=/\.pdf$/i.test(selected.name),isCsv=/\.csv$/i.test(selected.name);
  if((!isPdf&&!isCsv)||selected.size>(isPdf?15000000:2000000)){status.textContent='15MB 이하 PDF 또는 2MB 이하 UTF-8 CSV 파일을 선택하세요.';return;}
  const active=new AbortController();controller=active;
  status.textContent='파일 분석 중… 원장에는 저장하지 않습니다.';
  try{
   let raw,metadata=null;
   if(isPdf){const pending=readSamsungStatementPdf(selected,{password:secret,signal:active.signal});secret='';metadata=await pending;raw=metadata.csv;}
   else {secret='';raw=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());}
   if(ticket!==generation||id!==account.value||!visible())return;
   const rows=normalizeStatementCsv(raw,id);
   draw(rows);
   if(metadata)status.textContent='삼성증권 원본 '+metadata.sourceCount+'건 · '+metadata.period.start+'~'+metadata.period.end+' · '+status.textContent;
  }catch(e){if(ticket===generation&&visible())status.textContent='미리보기 실패: '+e.message;}
  finally{secret='';if(controller===active)controller=null;}
 });
 ack.addEventListener('change',()=>{register.disabled=!ack.checked||!pending||busy;});
 register.addEventListener('click',async()=>{
  if(busy||!pending||!ack.checked||!visible())return;
  const plan=pending,ticket=generation;
  if(plan.owner!==getOwner()||plan.accountId!==account.value){clear('계정 또는 계좌 변경. 다시 분석하세요.');return;}
  if(!window.confirm(target.textContent+' 계좌에 신규 '+plan.count+'건만 등록합니다. 원본 계좌와 일치하며 모든 거래를 확인하셨습니까?'))return;
  busy=true;register.disabled=true;ack.disabled=true;
  status.textContent='등록 직전 재검증 및 서버 저장 중…';
  try{const result=await commit(plan);if(visible()&&plan.owner===getOwner())clear(result.message);}
  catch(e){if(ticket===generation&&visible())clear('등록 중단: '+e.message);}
  finally{busy=false;ack.disabled=false;register.disabled=true;}
 });
 account.addEventListener('change',()=>clear('대상 계좌가 바뀌었습니다. 파일을 다시 선택하세요.'));
 new MutationObserver(()=>{if(!visible())clear();}).observe(privateRoot,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(()=>clear('계좌 목록이 갱신되었습니다. 파일을 다시 선택하세요.')).observe(account,{childList:true});
 window.addEventListener('storage',e=>{if(e.key===null||e.key==='investlab_shared_data_auth_v1')clear();});
 $('statementClear').addEventListener('click',()=>clear());
 $('statementTemplate').addEventListener('click',()=>{
  const example=['2026-01-02','BUY','XYZ','2','12.50','USD','','','','0.10','25.10','2','74.90','','1','1','가상 예시'];
  const blob=new Blob(['\uFEFF'+headers.join(',')+'\r\n'+example.join(',')+'\r\n'],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='investlab-statement-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 updateAccount();
}
