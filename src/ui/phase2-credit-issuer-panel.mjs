import {researchObservationPeriod} from './phase2-research-display.mjs';
import {reviewCreditRefinancing,bondSpreadGaps} from '../analysis/phase2-credit-refinancing-review.mjs';
import {reviewCorporateDefaultLead,pairedIndexOutcomes} from '../analysis/phase2-corporate-default-lead.mjs';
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
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));add(d,'p','CCC 연구조건: '+state(w.cccResearchThresholdMet));const t=table(d,['지표','이전','현재','변화','단위']);for(const x of w.market)row(t,[label(x.role),fmt(x.prior.value),fmt(x.current.value),fmt(x.change),x.unit==='basis-points'?'bp':'%p']);if(w.market.length){
   const spread=table(d,['회사채 등급 간 차이','이전 (bp)','현재 (bp)','변화 (bp)']);
   for(const g of bondSpreadGaps(w))row(spread,[label(g.high)+' − '+label(g.low),fmt(g.prior),fmt(g.current),fmt(g.change)]);
  }
  const u=table(d,['기업','상태','만기 비중 (%)','이자/현금흐름 (%)','AI CAPEX/현금흐름 (%)','가정 연율 증분 (USD)','증분 / 최근 12개월 영업현금흐름 (%)']);for(const x of w.issuers)row(u,[x.issuerId,label(x.status),fmt(x.maturitySharePct),fmt(x.interestToOperatingCashFlowPct),fmt(x.aiCapexToOperatingCashFlowPct),fmt(x.fullRefinancingShockAnnualizedUsd),fmt(x.shockToCashFlowPct)]);}
 }else{
  add(root,'p','관측값과 구분하여 제외한 전망 '+r.forecastExcludedCount+'건 · 선언 후속 '+researchObservationPeriod(r.design.horizonSessions)+' · 부도율 증가 '+fmt(r.design.increaseThresholdPp)+'%p · 기준 종가 대비 하락 '+fmt(r.design.downsideThresholdPct)+'%.');
  const t=table(root,['지수','공통 표본','적중 TP','오경보 FP','미탐 FN','비발생 TN','정밀도 (%)','오경보율 (%)','미탐률 (%)','평균 선행 관측일']);for(const x of r.summaries)row(t,[x.ticker,x.count,x.tp,x.fp,x.fn,x.tn,fmt(x.hitRatePct),fmt(x.falsePositiveRatePct),fmt(x.missRatePct),fmt(x.meanLeadSessions)]);
  add(root,'h4','같은 분기에서 두 지수의 하락 기준 도달 여부');
  add(root,'p','차이는 NDX에서 SPX를 뺀 값입니다. 최대낙폭 차이가 음수면 NDX 낙폭이 더 컸습니다. 도달 시차는 양쪽 모두 하락 기준에 도달한 경우만 계산합니다.');
  for(const group of pairedIndexOutcomes(r)){
   add(root,'p','부도율 증가 조건 '+state(group.signal)+' '+group.rows.length+'건 · 양쪽 '+group.both+' / NDX만 '+group.ndxOnly+' / SPX만 '+group.spxOnly+' / 양쪽 미도달 '+group.neither);
   if(!group.rows.length)continue;
   const paired=table(root,['분기','기준 도달','수익률 차이 (%p)','최대낙폭 차이 (%p)','도달 시차 (관측일)']);
   for(const w of group.rows)row(paired,[w.quarter,w.ndx?(w.spx?'양쪽':'NDX'):(w.spx?'SPX':'미도달'),fmt(w.returnGapPp),fmt(w.drawdownGapPp),w.leadGap??'—']);
  }
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));add(d,'p','부도율 변화 '+fmt(w.changePp)+'%p · 연구조건 '+state(w.signal));const q=table(d,['지수','상태','수익률 (%)','최대낙폭 (%)','최초 도달일']);for(const x of w.indices)row(q,[x.ticker,label(x.status),fmt(x.returnPct),fmt(x.maxDrawdownPct),x.firstDownsideDate??'미확인']);}
 }
 status.textContent=classification+' 계산 검토 · 실제 실증 미검증 · 자동 반영 없음';
}
consent.onchange=()=>{clear();file.disabled=!consent.checked};
mode.onchange=reset;cutoff.oninput=()=>{clear();file.disabled=!consent.checked};$('ciClear').onclick=reset;
file.onchange=async()=>{const f=file.files[0];clear();const n=epoch;try{if(!consent.checked||!f||f.size>4000000||!cutoff.value.trim())throw Error('조건');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;const review=mode.value==='refinance'?reviewCreditRefinancing:reviewCorporateDefaultLead;draw(review(p,{consent:true,asOf:cutoff.value.trim()}));}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 기준시각·파일 형식·자료 정의를 확인하세요.';}}};
const panel=$('evtPanel3');if(panel)new MutationObserver(()=>{if(panel.hidden)reset()}).observe(panel,{attributes:true,attributeFilter:['hidden']});reset();
