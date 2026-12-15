import {reviewAiProductivityAssociation} from '../analysis/phase2-ai-productivity-association.mjs';
import {reviewAiUnitCosts} from '../analysis/phase2-ai-unit-cost-review.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const root=$('aeOutput'),status=$('aeStatus'),file=$('aeFile'),consent=$('aeConsent'),mode=$('aeMode'),cutoff=$('aeAsOf');
const labels={'common-included':'공통 포함','partial':'일부 포함','excluded':'제외','pending':'기준일 이후','included':'포함','explicit-missing':'명시 결측','availability-missing-or-late':'가용시각 누락/지연','no-declared-record':'선언 기록 없음','no-declared-observation':'관측 기록 없음','ambiguous-latest':'최신판 중복','quality-mismatch':'품질조건 불일치','forecast-only':'전망만 존재','inference-price':'추론 공급가격','inference-production-cost':'추론 생산원가','training-price':'학습 공급가격','training-production-cost':'학습 생산원가','enterprise-unit-production-cost':'기업 단위 생산원가','unit-labor-cost':'단위노동비용'};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',label=x=>labels[x]??'미확인';
let epoch=0;
function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';}
function reset(){clear();consent.checked=false;file.disabled=true;}
function table(parent,headers){const wrap=add(parent,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');for(const s of headers)add(tr,'th',s).scope='col';return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const v of values)add(tr,'td',String(v));}
function draw(r){
 const classification=r.classification==='synthetic'?'합성자료':'사용자 제공 미검증 자료';
 add(root,'p',classification+' · 기준시각 '+r.asOf+' · 계획 '+r.plannedCount+'개 / 공통 포함 '+r.commonCount+'개');
 for(const [k,n] of Object.entries(r.coverage))add(root,'p',label(k)+' '+n+'개');
 if(mode.value==='productivity'){
  add(root,'p','AI 도입률 변화는 %p, 생산성·실질 GDP 변화는 전분기 대비 비연율 %입니다. GDP는 전국 맥락이며 경기침체 판정이 아닙니다. 상관계수 최소 3개는 계산 조건일 뿐 통계적 충분성을 뜻하지 않습니다. 최적 시차 선정 없음.');
  const t=table(root,['시차 (분기)','개별 표본','공통 표본','공통 생산성 상관','공통 GDP 상관','GDP 양수 표본','GDP 비양수 표본']);for(const x of r.results)row(t,[x.lag,x.allIncluded.count,x.commonIncluded.count,fmt(x.commonIncluded.adoptionProductivityCorrelation),fmt(x.commonIncluded.adoptionGdpCorrelation),x.commonByGdpDirection.positive.count,x.commonByGdpDirection.nonPositive.count]);
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));if(w.productivity)add(d,'p','생산성 '+fmt(w.productivity.value)+'% · GDP '+fmt(w.gdp.value)+'%');const q=table(d,['시차','도입률 변화 (%p)','이전 값 상태','현재 값 상태','포함']);for(const x of w.lags)row(q,[x.lag,fmt(x.adoptionChangePp),label(x.adoption.priorStatus),label(x.adoption.currentStatus),label(x.status)]);}
 }else{
  add(root,'p','공급가격·생산원가·단위노동비용은 별개입니다. 동일 선언 품질·계열의 변화율만 비교하며 서로 다른 단위의 절대값은 비교하지 않습니다. 명목 USD는 실질비용이 아닙니다.');
  const t=table(root,['계열','종류','단위','개별 표본','공통 표본','공통 평균 변화 (%)']);for(const x of r.results)row(t,[x.definition.id,label(x.definition.role),x.definition.unit,x.allIncluded.count,x.commonIncluded.count,fmt(x.commonIncluded.meanQuarterlyChangePct)]);
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));const q=table(d,['계열','이전 상태','현재 상태','변화 (%)','전망 수 (현재)']);for(const x of w.series)row(q,[x.seriesId,label(x.prior.status),label(x.current.status),fmt(x.changePct),x.current.availableForecastCount]);}
 }
 status.textContent=classification+' 계산 검토 · 실제 인과·실증 미검증 · 자동 반영 없음';
}
consent.onchange=()=>{clear();file.disabled=!consent.checked};
mode.onchange=reset;cutoff.oninput=()=>{clear();file.disabled=!consent.checked};$('aeClear').onclick=reset;
file.onchange=async()=>{const f=file.files[0];clear();const n=epoch;try{if(!consent.checked||!f||f.size>4000000||!cutoff.value.trim())throw Error('조건');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;const review=mode.value==='productivity'?reviewAiProductivityAssociation:reviewAiUnitCosts;draw(review(p,{consent:true,asOf:cutoff.value.trim()}));}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 기준시각·파일 형식·자료 정의를 확인하세요.';}}};
const panel=$('evtPanel3');if(panel)new MutationObserver(()=>{if(panel.hidden)reset()}).observe(panel,{attributes:true,attributeFilter:['hidden']});reset();
