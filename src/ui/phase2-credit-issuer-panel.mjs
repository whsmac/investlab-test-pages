import {reviewCreditRefinancing} from '../analysis/phase2-credit-refinancing-review.mjs';
import {reviewCorporateDefaultLead} from '../analysis/phase2-corporate-default-lead.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const root=$('ciOutput'),status=$('ciStatus'),file=$('ciFile'),consent=$('ciConsent'),mode=$('ciMode'),cutoff=$('ciAsOf');
const labels={'ig-oas':'IG 회사채 OAS','hy-oas':'HY 회사채 OAS','ccc-oas':'CCC 회사채 OAS','loan-spread':'대출 스프레드','lending-tightening-net':'대출태도 순응답','benchmark-funding-rate':'기준조달금리','common-included':'공통 포함','incomplete':'불완전','pending':'기준일 이후','included':'포함','explicit-missing':'명시 결측','availability-missing-or-late':'가용시각 누락/지연','no-declared-record':'선언 기록 없음','no-record':'기록 없음','ambiguous-latest':'최신판 중복','incomplete-fields':'항목 결측','default-input-incomplete':'부도율 입력 부족','outcome-pending-or-calendar-incomplete':'후속 관측 부족','index-input-incomplete':'지수 입력 부족'};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',label=x=>labels[x]??'미확인',state=x=>x===true?'충족':x===false?'미충족':'미확인';
let epoch=0;
function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';}
function reset(){clear();consent.checked=false;file.disabled=true;}
function table(parent,headers){const wrap=add(parent,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');for(const s of headers)add(tr,'th',s).scope='col';return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const v of values)add(tr,'td',String(v));}
function draw(r){
 const classification=r.classification==='synthetic'?'합성자료':'사용자 제공 미검증 자료';
 add(root,'p',classification+' · 기준시각 '+r.asOf+' · 계획 '+r.plannedCount+'개 / 공통 포함 '+r.commonCount+'개');
 for(const [k,n] of Object.entries(r.coverage))add(root,'p',label(k)+' '+n+'개');
 if(mode.value==='refinance'){
  add(root,'p','CCC 연구용 조건 '+fmt(r.cccResearchThresholdBp)+' bp · 경보 기준 아님. 가정 충격 '+fmt(r.shockBp)+' bp.');
  add(root,'p','선언된 12개월 만기도래 부채 전액 차환 가정의 연율 증분 비용입니다. 실제 이자비용이 아닙니다.');
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));add(d,'p','CCC 연구조건: '+state(w.cccResearchThresholdMet));const t=table(d,['지표','이전','현재','변화','단위']);for(const x of w.market)row(t,[label(x.role),fmt(x.prior.value),fmt(x.current.value),fmt(x.change),x.unit==='basis-points'?'bp':'%p']);const u=table(d,['기업','상태','만기 비중 (%)','이자/현금흐름 (%)','AI CAPEX/현금흐름 (%)','가정 연율 증분 (USD)']);for(const x of w.issuers)row(u,[x.issuerId,label(x.status),fmt(x.maturitySharePct),fmt(x.interestToOperatingCashFlowPct),fmt(x.aiCapexToOperatingCashFlowPct),fmt(x.fullRefinancingShockAnnualizedUsd)]);}
 }else{
  add(root,'p','관측값과 구분하여 제외한 전망 '+r.forecastExcludedCount+'건 · 선언 후속 '+r.design.horizonSessions+' 관측일 · 부도율 증가 '+fmt(r.design.increaseThresholdPp)+'%p · 기준 종가 대비 하락 '+fmt(r.design.downsideThresholdPct)+'%.');
  const t=table(root,['지수','공통 표본','적중 TP','오경보 FP','미탐 FN','비발생 TN','정밀도 (%)','오경보율 (%)','미탐률 (%)','평균 선행 관측일']);for(const x of r.summaries)row(t,[x.ticker,x.count,x.tp,x.fp,x.fn,x.tn,fmt(x.hitRatePct),fmt(x.falsePositiveRatePct),fmt(x.missRatePct),fmt(x.meanLeadSessions)]);
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));add(d,'p','부도율 변화 '+fmt(w.changePp)+'%p · 연구조건 '+state(w.signal));const q=table(d,['지수','상태','수익률 (%)','최대낙폭 (%)','최초 도달일']);for(const x of w.indices)row(q,[x.ticker,label(x.status),fmt(x.returnPct),fmt(x.maxDrawdownPct),x.firstDownsideDate??'미확인']);}
 }
 status.textContent=classification+' 계산 검토 · 실제 실증 미검증 · 자동 반영 없음';
}
consent.onchange=()=>{clear();file.disabled=!consent.checked};
mode.onchange=reset;cutoff.oninput=()=>{clear();file.disabled=!consent.checked};$('ciClear').onclick=reset;
file.onchange=async()=>{const f=file.files[0];clear();const n=epoch;try{if(!consent.checked||!f||f.size>4000000||!cutoff.value.trim())throw Error('조건');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;const review=mode.value==='refinance'?reviewCreditRefinancing:reviewCorporateDefaultLead;draw(review(p,{consent:true,asOf:cutoff.value.trim()}));}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 기준시각·파일 형식·자료 정의를 확인하세요.';}}};
const panel=$('evtPanel3');if(panel)new MutationObserver(()=>{if(panel.hidden)reset()}).observe(panel,{attributes:true,attributeFilter:['hidden']});reset();
