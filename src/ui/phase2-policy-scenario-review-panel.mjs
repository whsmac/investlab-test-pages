import {researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';
import {reviewPolicyCutCauses,POLICY_CAUSES} from '../analysis/phase2-policy-cut-cause-review.mjs';
import {reviewCompoundMacroScenarios,scenarioTransitions} from '../analysis/phase2-compound-macro-scenarios.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const root=$('psOutput'),status=$('psStatus'),file=$('psFile'),consent=$('psConsent'),mode=$('psMode'),cutoff=$('psAsOf');
const names={...POLICY_CAUSES,overlap:'관측창 중첩 제외','productivity-soft-landing':'생산성 향상·연착륙형','other-soft-landing':'기타 연착륙형','soft-landing-unspecified':'연착륙 세부 원인 미확인','productivity-price-stability':'생산성 향상·물가 안정','ai-inflation-persistence':'AI 투자·물가 상승 지속 후보','credit-employment-deterioration':'신용·고용 악화','ai-expectation-collapse-candidate':'AI 기대 악화 후보','common-included':'공통 포함','incomplete':'불완전','included':'포함','excluded':'제외','pending':'기준일 이후','event-unavailable':'이벤트 가용시점 미확인','non-cut-context-only':'인하 아닌 맥락','rationale-unavailable-at-event':'당시 원인 근거 미확인','missing-pre-event-close':'이벤트 전 종가 없음','outcome-pending-or-calendar-incomplete':'후속기간 또는 달력 미완료','index-input-incomplete':'지수 자료 불완전','no-below-anchor-close':'기준 종가 하회 없음','not-recovered-in-window':'기간 내 미회복','recovered':'회복','missing-or-late':'결측/지연','no-record':'기록 없음','pattern-present':'조건 관측','other-observed-pattern':'조건 불충족','unavailable':'미확인','labor-productivity':'노동생산성','core-inflation-yoy':'핵심 물가 전년비','unemployment-rate':'실업률','high-yield-oas':'HY OAS','core-cpi':'핵심 CPI','core-pce':'핵심 PCE','ai-processing-price':'AI 처리 가격','ai-capex':'AI 명목 투자','ai-demand':'AI 수량','unemployment':'실업률','hy-oas':'HY OAS','policy-rate':'정책금리','ai-growth-expectation':'AI 성장 기대','up':'상승','down':'하락','accelerating':'가속','decelerating':'둔화','unchanged':'유지','growth-acceleration-pp':'성장률 가속도 %p','percentage-point-change':'%p','basis-point-change':'bp','quarterly-percent-change':'분기 변화 %','index-points':'지수 포인트','percent':'%p','basis-points':'bp'};
const label=x=>names[x]??'미확인',fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',flag=x=>x===true?'예':x===false?'아니오':'미확인';
let epoch=0;
function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';}
function reset(){clear();consent.checked=false;file.disabled=true;}
function table(parent,headers){const wrap=add(parent,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');for(const s of headers)add(tr,'th',s).scope='col';return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const v of values)add(tr,'td',String(v));}
function draw(r){
 const classification=r.classification==='synthetic'?'합성자료':'사용자 제공 미검증 자료';
 add(root,'p',classification+' · 기준시각 '+r.asOf+' · 계획 '+r.plannedCount+'개 / 공통 포함 '+r.commonCount+'개');
 if(mode.value==='policy'){
  add(root,'p','선언 원인 6가지: '+Object.values(r.taxonomy).join(' · '));add(root,'p','동결은 인상 종료 확정이 아니며 전망 후퇴는 실제 결정이 아닙니다. 중첩 제외 '+r.overlapExcludedCount+'개 · 후속 '+researchObservationPeriod(r.horizonSessions)+'. 기간 전체 저점 이후 기준 종가 회복만 비교합니다.');
  for(const [title,cohorts] of [['공통 시장자료',r.cohorts],['당시 근거 4종 완비',r.completeEvidenceCohorts]]){add(root,'h4',title);const t=table(root,['원인','지수','표본','평균 수익률 (%)','평균 최대낙폭 (%)','하회 없음','회복','미회복','평균 회복 관측일']);for(const c of cohorts)for(const x of c.indices)row(t,[label(c.cohort),x.ticker,x.count,fmt(x.meanReturnPct),fmt(x.meanMaxDrawdownPct),x.noBelowAnchorCount,x.recoveredCount,x.notRecoveredCount,fmt(x.meanRecoverySessionsFromTrough)]);}
  const blocked=Object.entries(r.exclusions);
  if(blocked.length)add(root,'p','공통 비교 제외 '+(r.plannedCount-r.commonCount)+'건 · '+blocked.map(([k,n])=>label(k)+' '+n+'건').join(' · '));
  showCutEvidence(root,r);
  for(const w of r.audit){
   if(w.eventId===null){add(root,'p','사건 정보 보류 · '+label(w.status));continue;}
   const d=add(root,'details');
   add(d,'summary',w.eventId+' · '+(w.cause===null?'원인 분류 보류':label(w.cause))+' · '+label(w.exclusion??w.status));
   if(w.cause===null||w.status==='non-cut-context-only')continue;
   for(const x of w.indices)if(x.missingDates.length)add(d,'p',researchIndexLabel(x.ticker)+' 종가 미확인 '+x.missingDates.length+'건 · 첫 날짜 '+x.missingDates[0]);
   if(w.paired)add(d,'p','나스닥100 (NDX) − S&P500 (SPX) · 수익률 차이 '+fmt(w.paired.returnGapPp)+'%p · 최대낙폭 차이 '+fmt(w.paired.drawdownGapPp)+'%p');
   add(d,'p','관측창 '+(w.startDate??'미확인')+' ~ '+(w.endDate??'미확인')+' · 중첩 '+flag(w.overlap)+' · 근거 완비 '+flag(w.completeEvidence));add(d,'p','생산성·안정 조건 '+flag(w.productivityStabilityPattern)+' · 고용·신용 악화 조건 '+flag(w.employmentCreditStressPattern));const t=table(d,['근거','상태','변화','단위']);for(const e of w.evidence)row(t,[label(e.role),label(e.status),fmt(e.change),label(e.unit)]);const q=table(d,['지수','상태','수익률 (%)','최대낙폭 (%)','저점','회복','회복 관측일']);for(const x of w.indices)row(q,[x.ticker,label(x.status),fmt(x.returnPct),fmt(x.maxDrawdownPct),x.troughDate??'미확인',label(x.recoveryStatus),fmt(x.recoverySessionsFromTrough)]);}
 }else{
  add(root,'p','조건은 중첩 가능하며 확률이나 목표 지수로 변환하지 않습니다. 기대 하락은 붕괴 입증이 아닙니다. 복수 조건 관측 '+r.multiplePatternsCount+'개 · 전망 제외 '+r.forecastExcludedCount+'건.');
  add(root,'h4','직전 분기와 비교한 조건 변화');
  add(root,'p','조건별로 두 분기 모두 판단할 수 있을 때만 비교합니다. 첫 관측과 분기 공백은 보류합니다.');
  const changes=table(root,['조건','새로 충족','충족 종료','유지 (분기)','연속 미충족 (분기)','비교 보류 (분기)']);
  for(const x of scenarioTransitions(r))row(changes,[label(x.id),x.entered.join(', ')||'—',x.left.join(', ')||'—',x.continued.length,x.absent.length,x.unknown.length]);
  const t=table(root,['조건','공통 가용','관측','불충족','미확인']);for(const s of r.commonObserved)row(t,[label(s.id),s.availableCount,s.presentCount,s.otherCount,s.unavailableCount]);
  showCreditEmployment(root,r.creditEmployment);
  add(root,'p','전망 기간 연결 (일정만 표시) · '+researchIndexLabel(r.ticker)+' · '+r.baseDate);const h=table(root,['기간 (개월)','목표일','확률','목표 지수']);for(const x of r.horizons)row(h,[x.months,x.targetDate,'미산출','미산출']);
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));if(w.status==='pending')continue;add(d,'p','정책금리 방향 (맥락) '+label(w.policyContext));const q=table(d,['조건','상태','세부 조건','기대 방향','관측 방향','일치']);for(const s of w.scenarios)for(const x of s.checks)row(q,[label(s.id),label(s.status),label(x.role),label(x.expected),label(x.actual),flag(x.match)]);const m=table(d,['지표','상태','변화','단위']);for(const x of w.measures)row(m,[label(x.role),label(x.status),fmt(x.value),label(x.unit)]);}
 }
 status.textContent=classification+' 계산 검토 · 실제 인과·실증 미검증 · 자동 반영 없음';
}
consent.onchange=()=>{clear();file.disabled=!consent.checked};mode.onchange=reset;cutoff.oninput=()=>{clear();file.disabled=!consent.checked};$('psClear').onclick=reset;
file.onchange=async()=>{const f=file.files[0];clear();const n=epoch;try{if(!consent.checked||!f||f.size>4000000||!cutoff.value.trim())throw Error('조건');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;const review=mode.value==='policy'?reviewPolicyCutCauses:reviewCompoundMacroScenarios;draw(review(p,{consent:true,asOf:cutoff.value.trim()}));}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 기준시각·파일 형식·자료 정의를 확인하세요.';}}};
const panel=$('evtPanel3');if(panel)new MutationObserver(()=>{if(panel.hidden)reset()}).observe(panel,{attributes:true,attributeFilter:['hidden']});reset();

function showCutEvidence(parent,r){
 const box=add(parent,'details');box.id='psCutPatterns';
 add(box,'summary','입력 원인과 당시 지표 대조 · 공통 '+r.commonCount+'건');
 add(box,'p','두 지수의 관측이 끝나고 중첩되지 않은 사례만 표시합니다. 당시 지표로 입력 원인을 바꾸지 않습니다.');
 if(!r.commonCount)return;
 add(box,'p','최대낙폭은 음수로 표시합니다. 차이가 양수이면 나스닥100의 낙폭이 더 작습니다. 수익률이 0인 경우 부호 반대로 세지 않습니다.');
 add(box,'p','생산성·안정은 생산성 상승과 근원물가 상승률·실업률·하이일드 스프레드의 비상승입니다. 고용·신용 악화는 실업률과 스프레드가 모두 상승한 경우입니다. 네 지표 중 하나라도 부족하면 별도로 표시합니다.');
 add(box,'p','기준 종가 첫 하회부터 추적합니다. 첫 회복 뒤 다시 하락하면 전체 기간 최저점 이후의 회복일과 다를 수 있습니다.');
 const paths=table(box,['사건','지수','첫 하회','첫 회복','재하회','최저점 후 회복','종료 시 기준가 미만']);
 for(const w of r.audit.filter(x=>!x.exclusion))for(const x of w.indices)row(paths,[w.eventId,x.ticker,x.firstBelow??'—',x.firstReturn??'—',x.relapseDate??'—',x.recoveryDate??'—',flag(x.endedBelow)]);
 const patterns={'productivity-stability':'생산성·안정','employment-credit-stress':'고용·신용 악화',neither:'두 조건 모두 미충족',incomplete:'지표 부족'};
 for(const group of r.byEvidence){
  const section=add(box,'section');section.dataset.pattern=group.pattern;
  add(section,'h4',label(group.cohort)+' · '+patterns[group.pattern]+' · '+group.count+'건');
  add(section,'p','포함 사건 '+group.ids.join(', '));
  add(section,'p','나스닥100 (NDX) − S&P500 (SPX) · 평균 수익률 차이 '+fmt(group.paired.meanReturnGapPp)+'%p · 평균 최대낙폭 차이 '+fmt(group.paired.meanDrawdownGapPp)+'%p · 수익률 부호 반대 '+group.paired.oppositeSigns+'건');
  const t=table(section,['지수','평균 수익률 (%)','평균 최대낙폭 (%)','기준가 회복 / 하회','저점 후 평균 회복 관측일']);
  for(const x of group.indices){
   const below=x.recoveredCount+x.notRecoveredCount;
   row(t,[x.ticker,fmt(x.meanReturnPct),fmt(x.meanMaxDrawdownPct),below?x.recoveredCount+' / '+below:'하회 없음',
    x.recoveredCount?fmt(x.meanRecoverySessionsFromTrough):'—']);
  }
 }
 add(box,'p','회복 소요 기간은 관측창 전체의 저점 이후 기준가를 회복한 사례에 한정합니다. 원인과 지표의 일치 여부만으로 인과관계를 판단할 수 없습니다.');
}


function showCreditEmployment(parent,history){
 const box=add(parent,'details');box.id='psCreditEmployment';
 add(box,'summary','하이일드 스프레드·실업률 동반 상승 '+history.jointCount+'분기 · 전체 지표 완비 '+history.commonJoint+'분기');
 const labels={'credit-first':'직전 분기 신용만 악화','labor-first':'직전 분기 고용만 악화',together:'두 지표 함께 상승 전환',continuing:'동반 상승 지속',missing:'이번 분기 자료 부족','not-joint':'동반 상승 아님','no-prior':'첫 비교 분기',gap:'분기 공백','prior-missing':'직전 분기 자료 부족',revised:'공통 분기 수정판으로 순서 판단 보류'};
 const n=k=>history.counts[k]??0;
 add(box,'p','비교 가능한 동반 상승 시작 '+history.comparableStarts+'건 · 직전 신용만 악화 '+n('credit-first')+'건 · 고용만 악화 '+n('labor-first')+'건 · 함께 전환 '+n('together')+'건');
 add(box,'p','동반 상승 중 생산성·물가 안정 조건이 함께 관측된 분기 '+history.concurrentStability+'개 · 해당 조건 미확인 '+history.stabilityUnknown+'개');
 add(box,'p','변화는 전 분기 대비입니다. 연속 길이는 같은 판으로 대조 가능한 동반 상승 분기 수입니다. 분기 내 발표 순서나 경기 침체를 확정하지 않습니다.');
 const t=table(box,['분기','신용 변화 (bp)','실업률 변화 (%p)','직전 분기와 비교','연속 길이','정책금리','생산성·물가 안정']);
 for(const x of history.rows)row(t,[x.quarter,fmt(x.spreadBp),fmt(x.unemploymentPp),labels[x.state],x.run??'미확인',label(x.policy),label(x.stability)]);
}
