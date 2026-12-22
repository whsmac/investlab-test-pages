import {reviewAiLaborStructure,laborDivergence} from '../analysis/phase2-ai-labor-structure.mjs';
import {reviewAiInflationExpectations,expectationPairs} from '../analysis/phase2-ai-inflation-expectations.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const root=$('alOutput'),status=$('alStatus'),file=$('alFile'),consent=$('alConsent'),mode=$('alMode'),cutoff=$('alAsOf');
const labels={'common-included':'공통 포함','partial':'일부 포함','excluded':'제외','pending':'기준일 이후','pending-anchor':'기준일 이후','pending-target':'후속기간 미완료','included':'포함','unavailable':'미확인','adoption-not-increasing':'도입률 증가 아님','adoption-up-productivity-up-employment-down':'도입률·생산성 상승, 고용 감소','adoption-up-productivity-up-employment-up':'도입률·생산성·고용 상승','other-observed-pattern':'기타 관측 방향','adoption':'AI 도입률','employment':'고용','openings':'구인','wages':'명목 임금','productivity':'노동생산성','unemployment':'실업률','initial-claims':'신규 실업수당 청구','gdp':'실질 GDP','market-compensation':'시장 인플레이션 보상','survey-expectation':'설문 기대 인플레이션','explicit-missing':'명시 결측','availability-missing-or-late':'가용시각 누락/지연','no-declared-observation':'관측 기록 없음','no-declared-record':'기록 없음','ambiguous-latest':'최신판 중복','forecast-only':'전망만 존재'};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',label=x=>labels[x]??'미확인',flag=x=>x===true?'예':x===false?'아니오':'미확인';
let epoch=0;
function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';}
function reset(){clear();consent.checked=false;file.disabled=true;}
function table(parent,headers){const wrap=add(parent,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');for(const s of headers)add(tr,'th',s).scope='col';return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const v of values)add(tr,'td',String(v));}
function measures(parent,items){const t=table(parent,['계열','이전 상태','현재 상태','변화','단위']);for(const x of items)row(t,[label(x.role),label(x.prior.status),label(x.current.status),fmt(x.value),x.unit==='percentage-point-change'?'%p':'전분기 비연율 %']);}
function draw(r){
 const classification=r.classification==='synthetic'?'합성자료':'사용자 제공 미검증 자료';
 add(root,'p',classification+' · 기준시각 '+r.asOf+' · 계획 '+r.plannedCount+'개');
 for(const [k,n] of Object.entries(r.coverage))add(root,'p',label(k)+' '+n+'개');
 if(mode.value==='labor'){
  add(root,'p','순고용 변화는 일자리 창출·소멸 총량이 아닙니다. 명목 임금은 실질 임금이 아니며 전국 지표는 별도 맥락입니다. GDP 방향은 경기침체 판정이 아닙니다.');
  const t=table(root,['시차 (분기)','업종','개별 표본','공통 표본','도입·생산성 상승/고용 감소','도입·생산성·고용 상승','GDP 양수 표본','GDP 비양수 표본']);for(const x of r.results)for(const s of x.sectors)row(t,[x.lag,s.sectorId,s.allIncluded.count,s.commonIncluded.count,s.commonIncluded.patterns['adoption-up-productivity-up-employment-down']??0,s.commonIncluded.patterns['adoption-up-productivity-up-employment-up']??0,s.commonIncluded.positiveGdpCount,s.commonIncluded.nonPositiveGdpCount]);
  add(root,'h4','도입률과 생산성이 함께 오른 업종의 순고용');
  add(root,'p','모든 시차와 업종에 자료가 있는 분기만 비교합니다. 업종별 순고용·구인·명목임금 변화는 전분기 대비 %입니다.');
  for(const v of laborDivergence(r)){
   const d=add(root,'details');
   add(d,'summary',v.lag+'분기 시차 · 순고용 증가와 감소가 갈린 분기 '+v.splitCount+' / '+v.rows.length);
   const q=table(d,['분기','업종','순고용','구인','명목임금']);
   for(const w of v.rows)for(const x of [...w.growing,...w.shrinking,...w.flat])row(q,[w.quarter,x.sector,fmt(x.jobs),fmt(x.openings),fmt(x.wages)]);
  }
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));if(w.status==='pending')continue;add(d,'p','전국 지표');measures(d,w.national);for(const x of w.lags){add(d,'p',x.lag+'분기 시차 · '+label(x.status));for(const s of x.sectors){add(d,'p',s.sectorId+' · '+label(s.pattern)+' · '+label(s.status));measures(d,s.measures);}}}
 }else{
  add(root,'p','시장 인플레이션 보상에는 위험·유동성 프리미엄이 포함될 수 있으며 보정하지 않습니다. 설문과 별도 비교합니다. 4분기 목표 중첩은 독립 표본이 아니며 연준 발언은 정책결정이 아닙니다.');
  add(root,'p','공통 포함 '+r.commonCount+'개 · 실현값은 검토 기준시각의 가용판으로 계산합니다. 예측력·정책 영향 입증 아님.');
  const pairs=expectationPairs(r);
  add(root,'h4','4분기 평가 기간 중복 제외');
  add(root,'p','계획 순서로 4분기를 먼저 확보합니다. 첫 계획에 결측이 있어도 겹친 기간으로 대체하지 않습니다.');
  add(root,'p','중복 제외 '+pairs.overlap+'건 · 양쪽 평가 가능 '+pairs.n+'건');
  if(pairs.n){
   add(root,'p','평균 절대오차 · 시장 보상 '+fmt(pairs.marketMae)+'%p / 설문 '+fmt(pairs.surveyMae)+'%p');
   add(root,'p','방향 일치 · 양쪽 '+pairs.both+'건 / 시장만 '+pairs.marketOnly+'건 / 설문만 '+pairs.surveyOnly+'건 / 둘 다 불일치 '+pairs.neither+'건');
  }
  const evidence=add(root,'details');add(evidence,'summary','평가 기간별 포함 근거');
  for(const w of pairs.audit)add(evidence,'p',w.quarter+' · '+(w.owner?w.owner+'와 중복':label(w.status)));
  const t=table(root,['계열','개별 표본','공통 표본','방향 일치','반대 방향','생산성·도입률 상승/기대 하락']);for(const x of r.results)row(t,[label(x.role),x.allIncluded.count,x.commonIncluded.count,x.commonIncluded.agreementCount,x.commonIncluded.oppositeCount,x.commonIncluded.productivityUpAdoptionUpExpectationDownCount]);
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));if(w.status==='pending-anchor')continue;add(d,'p','생산성 '+fmt(w.productivityGrowthPct)+'% · 도입률 '+fmt(w.adoptionChangePp)+'%p · 당시 물가 '+fmt(w.knownInflation?.value)+'% · 후속 물가 '+fmt(w.outcome?.value)+'%');const c=w.policyContext?.counts;if(c)add(d,'p','선언된 연준 발언: 매파 '+c.hawkish+' · 중립 '+c.neutral+' · 비둘기파 '+c.dovish+' · 미분류/충돌 '+c.unclassifiedOrConflicting+' · 별도 투표 '+w.policyContext.declaredVotes);const q=table(d,['계열','상태','이전/현재 자료 상태','기대 변화 (%p)','후속 물가 변화 (%p)','방향 일치','수준 차이 (%p)']);for(const x of w.expectations)row(q,[label(x.role),label(x.status),label(x.prior.status)+' / '+label(x.current.status),fmt(x.rollingExpectationChangePp),fmt(x.futureInflationChangePp),flag(x.directionAgreement),fmt(x.levelGapPp)]);}
 }
 status.textContent=classification+' 계산 검토 · 실제 인과·실증 미검증 · 자동 반영 없음';
}
consent.onchange=()=>{clear();file.disabled=!consent.checked};
mode.onchange=reset;cutoff.oninput=()=>{clear();file.disabled=!consent.checked};$('alClear').onclick=reset;
file.onchange=async()=>{const f=file.files[0];clear();const n=epoch;try{if(!consent.checked||!f||f.size>4000000||!cutoff.value.trim())throw Error('조건');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;const review=mode.value==='labor'?reviewAiLaborStructure:reviewAiInflationExpectations;draw(review(p,{consent:true,asOf:cutoff.value.trim()}));}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 기준시각·파일 형식·자료 정의를 확인하세요.';}}};
const panel=$('evtPanel3');if(panel)new MutationObserver(()=>{if(panel.hidden)reset()}).observe(panel,{attributes:true,attributeFilter:['hidden']});reset();
