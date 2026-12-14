import {readInvestorPacket,compareInvestorQuarters} from '../analysis/phase2-investor-filings.mjs';
const $=id=>document.getElementById(id);
let packets=[],comparison=null,epoch=0,warning='';
function line(root,tag,t){const x=document.createElement(tag);x.textContent=t;root.append(x);return x;}
const fmt=v=>v===null?'미확인':String(v).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const names={'present-both':'양 분기 보고','newly-reported':'새로 보고','no-longer-reported':'이번 분기 미보고'};
const kind=k=> (k[2]==='SH'?'주식 수':'원금 수량')+' · '+({'NONE':'옵션 아님','Put':'풋','Call':'콜'}[k[3]]);
function show(){
 const root=$('ifResults');root.replaceChildren();
 $('ifStatus').textContent=packets.length?'로컬 입력 공시 '+packets.length+'건 · 독립 원문 검증 0건 · 모델 반영 없음':'공시자료 미연결';
 $('ifStatus').textContent+=warning;
 const q=$('ifSearch').value.trim().toLowerCase();
 const match=(...values)=>!q||values.some(v=>String(v).toLowerCase().includes(q));
 for(const p of packets){
  const a=line(root,'article','');a.className='claim';
  line(a,'h3',p.form+' · CIK '+p.cik);
  line(a,'p','보유/보고 기준일 '+p.period+' · 접수 '+p.acceptedAt);
  line(a,'p','공시번호 '+p.accession+' · 원본 후보 주소 '+p.sourceIndexUrl);
  if(p.form.endsWith('/A'))line(a,'p','개정 공시 · 원본과 대조 필요');
  if(p.format==='INVESTLAB_13F_LOCAL_V1'){
   line(a,'p','보고 항목 '+p.holdings.length+'건 · 원본 단위 '+(p.valueUnitDeclared==='USD'?'달러':'천 달러')+' · 완전성 '+(p.coverageDeclared?'확인 입력값':'미확인'));
   const rows=p.holdings.filter(r=>match(r.issuer,r.key[0],r.key[1]));
   const d=line(a,'details','');line(d,'summary','보유항목 '+rows.length+'건 조회');
   for(const r of rows.slice(0,50))line(d,'p',r.issuer+' · '+r.key[0]+' · '+kind(r.key)+' '+fmt(r.quantity)+' · 평가액 $'+fmt(r.valueUsd));
   if(rows.length>50)line(d,'p','최대 50건 표시 · 종목명 또는 CUSIP로 검색하세요.');
  }else{
   line(a,'p','신고인 '+p.reportingOwners.map(o=>o.name+' (CIK '+o.cik+')').join(', '));
   const rows=p.transactions.filter(r=>match(r.security,r.code,r.transactionDate));
   line(a,'p','거래 기록 '+rows.length+'건 · P/S는 공개시장 또는 사적 거래 코드, 의도 미확인');
   for(const r of rows.slice(0,50))line(a,'p',r.transactionDate+' · '+r.security+' · '+(r.category==='derivative'?'파생':'비파생')+' · '+r.code+'/'+r.acquiredDisposed+' · 수량 '+r.shares+' · 주당 '+(r.pricePerShare??'미확인')+' · '+(r.ownership??'소유형태 미확인'));
   if(rows.length>50)line(a,'p','최대 50건 표시 · 검색으로 좁혀 주세요.');
   line(a,'p','각주·거래계획·개정판 및 공동 신고인별 배분 미검증.');
  }
 }
 if(comparison){
  const a=line(root,'article','');a.className='claim';line(a,'h3','분기 보유량 및 평가액 비교');
  line(a,'p',comparison.previousPeriod+' → '+comparison.currentPeriod+' · 주식분할 등 기업행위 미확인');
  const rows=comparison.rows.filter(r=>match(r.issuer,r.key[0],r.key[1]));
  line(a,'p','비교 항목 '+rows.length+'건 · 미보고는 매도/0주로 해석하지 않습니다.');
  for(const r of rows.slice(0,50)){
   const d=line(a,'details','');line(d,'summary',r.issuer+' · '+r.key[0]+' · '+names[r.status]);
   line(d,'p',kind(r.key)+' '+fmt(r.previousQuantity)+' → '+fmt(r.currentQuantity)+' · 증감 '+fmt(r.quantityChange));
   line(d,'p','평가액(USD) '+fmt(r.previousValueUsd)+' → '+fmt(r.currentValueUsd)+' · 증감 '+fmt(r.valueChangeUsd));
  }
  if(rows.length>50)line(a,'p','최대 50건 표시 · 검색으로 좁혀 주세요.');
 }
}
function clear(){++epoch;packets=[];comparison=null;warning='';$('ifFile').value='';$('ifSearch').value='';show();}
$('ifConsent').onchange=()=>{clear();$('ifFile').disabled=!$('ifConsent').checked;};
$('ifClear').onclick=()=>{$('ifConsent').checked=false;$('ifFile').disabled=true;clear();};
$('ifSearch').oninput=show;
$('ifFile').onchange=async()=>{
 const token=++epoch;packets=[];comparison=null;warning='';show();
 try{
  const files=[...$('ifFile').files];if(!files.length||files.length>2||files.some(f=>f.size>8000000)||!$('ifConsent').checked)throw Error('공시 JSON 1~2개 및 이용조건 확인 필요');
  const opts={consent:true,asOf:new Date().toISOString()};
  const input=await Promise.all(files.map(async f=>readInvestorPacket(JSON.parse(await f.text()),opts)));
  if(token!==epoch||!$('ifConsent').checked)return;
  if(new Set(input.map(p=>p.cik+'|'+p.accession)).size!==input.length)throw Error('동일 공시 중복');
  packets=input;
  if(input.length===2){try{comparison=compareInvestorQuarters(...input,opts);}catch(e){warning=' · 분기 비교 보류: '+e.message;}}
  show();
 }catch(e){if(token===epoch)$('ifStatus').textContent='등록 보류: '+e.message;}
 finally{if(token===epoch)$('ifFile').value='';}
};
function tab(){$('investorFilingsReview').hidden=$('institutionTab').value!=='flows';}
$('institutionTab').addEventListener('change',tab);tab();show();
