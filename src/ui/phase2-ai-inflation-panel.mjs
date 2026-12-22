import {reviewAiDemandCostInflation,demandExpansion} from '../analysis/phase2-ai-demand-cost-inflation.mjs';
import {reviewAiInflationPressures,inflationDirectionPairs} from '../analysis/phase2-ai-inflation-pressure-review.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const root=$('apOutput'),status=$('apStatus'),file=$('apFile'),consent=$('apConsent'),mode=$('apMode'),cutoff=$('apAsOf');
const labels={'common-included':'공통 포함','partial':'일부 포함','excluded':'제외','pending':'기준일 이후','included':'포함','incomplete':'불완전','unavailable':'미확인','pattern-present':'조건 관측','other-observed-pattern':'다른 관측 방향','declared-price-down-quantity-up':'가격 하락·수량 증가','other-observed-direction':'다른 관측 방향','data-center-capex':'데이터센터 명목 투자','electricity-demand':'전력 수요','ai-service-demand':'AI 서비스 수량','ai-processing-price':'AI 처리 가격','funding-rate':'조달금리','semiconductor-price':'반도체 가격','electronics-price':'전자제품 가격','software-price':'소프트웨어 가격','service-price':'서비스 가격','core-cpi':'핵심 CPI','core-pce':'핵심 PCE','accelerating':'가속','decelerating':'둔화','unchanged':'유지','explicit-missing':'명시 결측','availability-missing-or-late':'가용시각 누락/지연','no-declared-observation':'관측 기록 없음','no-declared-record':'기록 없음','ambiguous-latest':'최신판 중복','quality-mismatch':'품질조건 불일치','forecast-only':'전망만 존재'};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',label=x=>labels[x]??'미확인',flag=x=>x===true?'있음':x===false?'없음':'미확인';
let epoch=0;
function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';}
function reset(){clear();consent.checked=false;file.disabled=true;}
function table(parent,headers){const wrap=add(parent,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');for(const s of headers)add(tr,'th',s).scope='col';return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const v of values)add(tr,'td',String(v));}
function changes(parent,items){const t=table(parent,['계열','이전 상태','현재 상태','변화','단위']);for(const x of items)row(t,[label(x.role),label(x.prior.status),label(x.current.status),fmt(x.value),x.unit==='basis-point-change'?'bp':'전분기 비연율 %']);}
function draw(r){
 const classification=r.classification==='synthetic'?'합성자료':'사용자 제공 미검증 자료';
 add(root,'p',classification+' · 기준시각 '+r.asOf+' · 계획 '+r.plannedCount+'개 / 공통 포함 '+r.commonCount+'개');
 for(const [k,n] of Object.entries(r.coverage))add(root,'p',label(k)+' '+n+'개');
 if(mode.value==='demand'){
  add(root,'p','명목 CAPEX는 실물 수량이 아닙니다. 조달금리는 bp 변화, 나머지는 전분기 비연율 변화율입니다. 전국 가격은 별도 맥락이며 물가 기여도·최적 시차를 산출하지 않습니다.');
  const t=table(root,['시차 (분기)','개별 표본','공통 표본','공통 가격 하락·수량 증가','기타 관측']);for(const x of r.results)row(t,[x.lag,x.allIncluded.count,x.commonIncluded.count,x.commonIncluded.priceDownQuantityUpCount,x.commonIncluded.otherObservedCount]);
  add(root,'h4','처리 단가 하락과 서비스 수량 증가가 겹친 분기');
  add(root,'p','그중 명목 투자액과 전력 수요가 모두 증가한 분기를 조달금리 방향별로 나눕니다.');
  const rates=table(root,['시차','단가 하락·수량 증가','투자·전력 동반 증가','금리 상승','금리 하락','금리 보합','동반 증가 기준 분기']);
  for(const x of demandExpansion(r))row(rates,[x.lag,x.matches.length,x.both,x.higher,x.lower,x.flat,x.matches.filter(v=>v.capexUp&&v.powerUp).map(v=>v.quarter).join(', ')||'—']);
  for(const x of r.results){const d=add(root,'details');add(d,'summary',x.lag+'분기 시차 · 공통 동시 발생 사례의 전국 가격 방향');const q=table(d,['계열','상승','하락','유지']);for(const v of x.commonIncluded.nationalPriceDirections)row(q,[label(v.role),v.up,v.down,v.unchanged]);}
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));changes(d,w.nationalPrices);for(const x of w.lags){add(d,'p',x.lag+'분기 시차 · '+label(x.coexistence)+' · '+label(x.status));changes(d,x.inputs);}}
 }else{
  add(root,'p','하락 방향: 생산성 증가·처리 가격 하락. 상승 방향: 서비스 수량·전력 수요·명목 CAPEX 증가. 순물가 압력 점수나 AI 기여도 산출 없음.');
  add(root,'p','동시 관측 '+r.patterns.both+'개 · 하락 방향만 '+r.patterns.downwardOnly+'개 · 상승 방향만 '+r.patterns.upwardOnly+'개 · 양쪽 조건 미충족 '+r.patterns.neither+'개');
  add(root,'h4','근원 CPI와 근원 PCE의 상승률 변화');
  add(root,'p','공통 분기를 한 번씩 집계합니다. 상승률 둔화와 가격 하락은 구분합니다.');
  const paired=table(root,['관측 조건','분기 수','동반 가속','동반 둔화','양쪽 유지','한쪽 유지','서로 반대','반대 분기와 CPI 방향']);
  const patterns={both:'양쪽 동시',downwardOnly:'하락 방향만',upwardOnly:'상승 방향만',neither:'둘 다 없음'};
  for(const x of inflationDirectionPairs(r))row(paired,[patterns[x.pattern],x.quarters.length,x.accelerating,x.decelerating,x.flat,x.oneFlat,x.opposite.length,x.opposite.map(v=>v.quarter+' '+(v.cpi==='accelerating'?'가속':'둔화')).join(', ')||'—']);
  const t=table(root,['물가 계열','공통 표본','가속','둔화','유지','하락방향 반대사례','상승방향 반대사례']);for(const x of r.priceContext)row(t,[label(x.role),x.count,x.accelerating,x.decelerating,x.unchanged,x.downwardCounterexamples,x.upwardCounterexamples]);
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));if(!w.downward||!w.upward)continue;add(d,'p','하락 방향 '+label(w.downward.status)+' · 연속 '+fmt(w.downward.consecutiveQuarters)+'분기 · 생산성 '+fmt(w.downward.productivityGrowthPct)+'% · 처리 가격 '+fmt(w.downward.processingPriceChangePct)+'%');add(d,'p','상승 방향 '+label(w.upward.status)+' · 연속 '+fmt(w.upward.consecutiveQuarters)+'분기 · 수요 '+fmt(w.upward.demandGrowthPct)+'% · 전력 '+fmt(w.upward.powerGrowthPct)+'% · 명목 투자 '+fmt(w.upward.nominalCapexGrowthPct)+'% · 조달금리 '+fmt(w.upward.fundingRateChangeBp)+' bp');const q=table(d,['계열','전분기 성장률 (%)','현재 성장률 (%)','가속도 (%p)','방향','하락방향 반대사례','상승방향 반대사례']);for(const x of w.prices)row(q,[label(x.role),fmt(x.previousGrowthPct),fmt(x.growthPct),fmt(x.accelerationPp),label(x.direction),flag(x.downwardCounterexample),flag(x.upwardCounterexample)]);}
 }
 status.textContent=classification+' 계산 검토 · 실제 인과·실증 미검증 · 자동 반영 없음';
}
consent.onchange=()=>{clear();file.disabled=!consent.checked};
mode.onchange=reset;cutoff.oninput=()=>{clear();file.disabled=!consent.checked};$('apClear').onclick=reset;
file.onchange=async()=>{const f=file.files[0];clear();const n=epoch;try{if(!consent.checked||!f||f.size>4000000||!cutoff.value.trim())throw Error('조건');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;const review=mode.value==='demand'?reviewAiDemandCostInflation:reviewAiInflationPressures;draw(review(p,{consent:true,asOf:cutoff.value.trim()}));}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 기준시각·파일 형식·자료 정의를 확인하세요.';}}};
const panel=$('evtPanel3');if(panel)new MutationObserver(()=>{if(panel.hidden)reset()}).observe(panel,{attributes:true,attributeFilter:['hidden']});reset();
