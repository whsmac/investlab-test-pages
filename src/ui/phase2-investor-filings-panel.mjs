import {mountStoredReleaseDisplay} from './phase2-stored-release-display-panel.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {readInvestorPacket,compareInvestorQuarters,reviewStatementHoldings} from '../analysis/phase2-investor-filings.mjs';
const $=id=>document.getElementById(id);
const section=$('investorFilingsReview'),active=()=>!section.hidden&&$('institutionTab').value==='flows';
const readJson=async f=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
let packets=[],comparison=null,statementReview=null,epoch=0,statementEpoch=0,warning='',statementWarning='';
function line(root,tag,t){const x=document.createElement(tag);x.textContent=t;root.append(x);return x;}
const fmt=v=>v===null?'미확인':String(v).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const names={'present-both':'양 분기 보고','newly-reported':'새로 보고','no-longer-reported':'이번 분기 미보고'};
const kind=k=> (k[2]==='SH'?'주식 수':'원금 수량')+' · '+({'NONE':'옵션 아님','Put':'풋','Call':'콜'}[k[3]]);
function show(){
 const root=$('ifResults');root.replaceChildren();
 $('ifStatus').textContent=packets.length?'로컬 입력 공시 '+packets.length+'건 · 독립 원문 검증 0건 · 모델 반영 없음':'공시자료 미연결';
 $('ifStatus').textContent+=warning+statementWarning;
 $('ifFile').disabled=!active()||!$('ifConsent').checked;
 $('ifStatementFile').disabled=!active()||!comparison||!$('ifConsent').checked;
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
 if(statementReview){
  const r=statementReview,s=r.statement,l=r.link,c=r.counts,a=line(root,'article','');a.className='claim';
  line(a,'h3','기관 발표 전망과 분기 보고 보유량 비교 · 로컬 검토');
  line(a,'p','발표기관 '+s.institution+' · 연구부서 '+l.researchUnit+' · 운용주체 '+l.managementUnit+' · CIK '+l.cik);
  line(a,'p','주체 관계 '+(l.relation==='same-entity'?'동일 주체로 입력':'관계사로 입력')+' · 연결 근거 '+l.reference+' · 독립 검증 없음');
  line(a,'p','투자목적 '+(l.investmentPurpose??'미확인')+' · 원발표 '+s.publishedAt+' · 목표 '+s.target+' ('+s.precision+') · '+researchIndexLabel(s.ticker)+' · '+s.scenario+' · '+s.value+(s.unit==='return_pct'?'%':s.unit==='index_points'?' 포인트':''));
  line(a,'p','발표 원본 후보 '+s.sourceUrl+' · '+s.sourceTitle);
  line(a,'p','보유 기준일 '+r.previousPeriod+' → '+r.currentPeriod+' · 공시 접수 '+r.previousAcceptedAt+' / '+r.currentAcceptedAt);
  line(a,'p','보고 주식 항목: 증가 '+c.increased+' · 감소 '+c.decreased+' · 동일 '+c.unchanged+' · 새로 보고 '+c.newlyReported+' · 이번 분기 미보고 '+c.noLongerReported+' · 옵션/원금 등 별도 '+c.otherInstrument);
  line(a,'p','항목 수이며 종목 수·순매수·전체 자산배분이 아닙니다. 실제 매매·기업행위·투자목적 독립 확인 및 전망 일치 점수 없음. 모델·위험점수 미반영.');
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
function clear(){++epoch;++statementEpoch;packets=[];comparison=null;statementReview=null;warning='';statementWarning='';$('ifStatementFile').value='';$('ifFile').value='';$('ifSearch').value='';show();}
function reset(){$('ifConsent').checked=false;clear();}
$('ifConsent').onchange=clear;
$('ifClear').onclick=reset;
$('ifSearch').oninput=show;
$('ifFile').onchange=async()=>{
 const token=++epoch;++statementEpoch;packets=[];comparison=null;statementReview=null;warning='';statementWarning='';$('ifStatementFile').value='';show();
 try{
  const files=[...$('ifFile').files];if(!files.length||files.length>2||files.some(f=>!f.size||f.size>8000000)||!active()||!$('ifConsent').checked)throw Error('공시 JSON 1~2개 및 이용조건 확인 필요');
  const opts={consent:true,asOf:new Date().toISOString()};
  const input=await Promise.all(files.map(async f=>readInvestorPacket(await readJson(f),opts)));
  if(token!==epoch||!active()||!$('ifConsent').checked)return;
  if(new Set(input.map(p=>p.cik+'|'+p.accession)).size!==input.length)throw Error('동일 공시 중복');
  packets=input;
  if(input.length===2){try{comparison=compareInvestorQuarters(...input,opts);}catch(e){warning=' · 분기 비교 보류: '+e.message;}}
  show();
 }catch(e){if(token===epoch)$('ifStatus').textContent='등록 보류: '+e.message;}
 finally{if(token===epoch)$('ifFile').value='';}
};
$('ifStatementFile').onchange=async()=>{
 const token=++statementEpoch,filingEpoch=epoch;statementReview=null;statementWarning='';show();
 try{
  const files=[...$('ifStatementFile').files];
  if(!active()||!comparison||!$('ifConsent').checked||files.length!==1||!files[0].size||files[0].size>8000000)throw Error('두 분기 공시 및 연결 JSON 1개 필요');
  const raw=await readJson(files[0]);
  if(token!==statementEpoch||filingEpoch!==epoch||!active()||!$('ifConsent').checked)return;
  statementReview=reviewStatementHoldings(...packets,raw,{consent:true,asOf:new Date().toISOString()});show();
 }catch(e){if(token===statementEpoch&&filingEpoch===epoch){statementWarning=' · 전망 연결 보류: '+e.message;show();}}
 finally{if(token===statementEpoch)$('ifStatementFile').value='';}
};
function tab(){section.hidden=$('institutionTab').value!=='flows';if(section.hidden)reset();else show();}
$('institutionTab').addEventListener('change',tab);
new MutationObserver(records=>{if(section.hidden||records.some(r=>r.oldValue===null))reset();}).observe(section,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
window.addEventListener('pagehide',reset);tab();

// Existing owner-scoped TFF archive, completely separate from manually supplied SEC filings.
const tffRoot=$('institutionTffReview');
if(tffRoot){
 const tff=mountStoredReleaseDisplay(tffRoot,{family:'tff',isActive:()=>!tffRoot.hidden&&$('institutionTab').value==='flows'});
 function tffTab(){
  tffRoot.hidden=$('institutionTab').value!=='flows';
  if(tffRoot.hidden){tff.deactivate();tffRoot.open=false;}
 }
 $('institutionTab').addEventListener('change',tffTab);
 tffTab();
}
