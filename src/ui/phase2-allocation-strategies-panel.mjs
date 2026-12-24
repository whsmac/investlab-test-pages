import {researchIndexLabel} from './phase2-research-display.mjs';
import {instruments,compareStressWindows,publishedFx,attachSessionCoverage} from '../analysis/phase2-history-stress.mjs';
import {setAllocationPreview} from './phase2-quarter-alternatives.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {drawTrackerChart,updateTrackerHistoricalEvents} from './pilot-tracker-chart.mjs';
import {readLongHistoricalEvents,openLongHistoricalEvent,subscribeLongHistoricalEvents} from './phase2-long-price-context.mjs';
import {rankStrategyOutcomes} from '../simulator/strategy-outcome-ranking.mjs';
import {replayAllocationBlocks,replayAllocation,replayAllocationPeriods,allocationTradeoff,replayReferenceIndexRows} from '../analysis/phase2-allocation-replay.mjs';
import {replayPriceCycles} from '../analysis/phase2-price-cycle-allocation.mjs';
import {compareAllocationThresholds,describeMixedAllocation,describeCashReserveFormation,RISK_STATES} from '../analysis/phase2-allocation-strategies.mjs';
import {PATH_ASSETS,PATH_SCENARIOS,portfolioPathMonths} from '../analysis/phase2-portfolio-paths.mjs';
import {readPortfolioPathInputs} from './phase2-portfolio-paths-panel.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={hold:'장기보유','fixed-cash':'일정 현금비율','risk-cash':'위험 상태 연동','dip-staged':'하락 후 분할매수',mixed:'성장·방어 혼합',periodic:'정기 리밸런싱'},paths={optimistic:'낙관',base:'기준',pessimistic:'비관'},risk={low:'낮음',neutral:'중간',high:'높음',unknown:'미확인'},actions={hold:'유지','fixed-cash':'현금 조정','prior-risk':'이전 상태 적용','unknown-skip':'미확인 · 유지',rebalance:'재배분','prior-dip':'이전 하락 기준 충족','zero-price-skip':'가격 0 · 보류'};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:d}):'미확인';
const ids=['asFixed','asLow','asNeutral','asHigh','asDip1','asDip2','asGrowth','asDefensive','asLeveraged','asCash','asFeePct'];
const feeLabel=document.createElement('label');feeLabel.textContent='가상 매매비용률 % (선택 · 0~5)';const feeInput=add(feeLabel,'input');feeInput.id='asFeePct';feeInput.type='number';feeInput.min='0';feeInput.max='5';feeInput.step='any';$('asRun').before(feeLabel);
function number(id){const e=$(id);if(e.value.trim()===''||!e.validity.valid||!Number.isFinite(Number(e.value)))throw Error('전략 입력 범위를 확인하세요.');return Number(e.value);}
function clear(){setAllocationPreview(null);$('asOutput').replaceChildren();$('asStatus').textContent='가상 전략 조건 입력 필요';}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const s of headers)add(h,'th',s);return add(t,'tbody');}
function row(b,a){const tr=add(b,'tr');for(const s of a)add(tr,'td',String(s));}
function states(){const root=$('asStates');root.replaceChildren();const m=portfolioPathMonths(Number($('lsHorizon').value));const body=table(root,['가상 경로','기준일 상태','경과 '+m[0]+'개월 상태','경과 '+m[1]+'개월 상태']);for(const k of PATH_SCENARIOS){const tr=add(body,'tr');add(tr,'td',paths[k]);for(let i=0;i<3;i++){const s=add(add(tr,'td'),'select');s.id='as-'+k+'-'+i;s.setAttribute('aria-label',paths[k]+' 이전 관측점 '+i+' 위험 상태 가정');for(const v of RISK_STATES){const o=add(s,'option',risk[v]);o.value=v;}s.value='unknown';}}clear();}
function reset(){for(const id of ids)$(id).value='';$('asEvery').value='1';states();}
function render(){clear();try{
 const input=readPortfolioPathInputs({usePlan:false});
 const config={...readSettings(),riskStates:Object.fromEntries(PATH_SCENARIOS.map(k=>[k,[0,1,2].map(i=>$('as-'+k+'-'+i).value)]))};
 const options=$('asFeePct').value.trim()===''?null:{feePct:number('asFeePct'),consent:true};
 const {gross:r,fee,net,before,after,changes}=compareAllocationThresholds(input,config,options);
 const root=$('asOutput');
 add(root,'p',researchIndexLabel(r.ticker)+' · '+r.baseDate+' → '+r.targetDate+' · 가상 초기 총액 '+fmt(r.total,0)+'원 · 최소 현금 '+fmt(r.reserveFloor,0)+'원');
 const effect=add(root,'details');effect.id='asTradeoff';effect.open=true;
 add(effect,'summary','장기보유 대비 손실 감소와 상승 기회비용');
 add(effect,'p',(net?'가상 비용 반영 '+fmt(net.feePct,4)+'%':'비용 미반영')+' · 같은 초기 총액을 기준으로 만기 손실과 이익을 분리합니다. 손실 감소가 음수이면 손실이 늘었습니다. 순차이는 손실 감소와 추가 이익을 더하고 상승 포기액을 뺀 값입니다.');
 const impacts=table(effect,['경로','전략','손실 감소(원)','추가 이익(원)','상승 포기액(원)','순차이(원)']);
 for(const path of (net??r).results){
  const hold=path.strategies.find(x=>x.strategy==='hold');
  for(const s of path.strategies.filter(x=>x!==hold)){
   const a=allocationTradeoff(r.total,hold.finalValue,s.finalValue);
   row(impacts,[paths[path.scenario],labels[s.strategy],fmt(a.lossReduction,0),fmt(Math.max(0,a.gainChange),0),fmt(a.forgoneGain,0),fmt(s.differenceVsHold,0)]);
  }
 }
 const b=table(root,['경로','전략','최종 평가액 원','수익률 %','관측 MDD %','최종 현금 원','최종 현금 %','유지 대비 원','최초 매매액 원','이후 매매액 원','총 매매액 원','목표 충족','허용낙폭 초과']);
 for(const p of r.results)for(const s of p.strategies)row(b,[paths[p.scenario],labels[s.strategy],fmt(s.finalValue,0),fmt(s.finalReturnPct),fmt(s.maxDrawdownPct),fmt(s.remainingCash,0),fmt(s.rows.at(-1).cashPct),fmt(s.differenceVsHold,0),fmt(s.initialTurnover,0),fmt(s.subsequentTurnover,0),fmt(s.totalTurnover,0),s.goalMet?'예':'아니오',s.lossLimitExceeded?'예':'아니오']);
 for(const p of r.results){const d=add(root,'details');add(d,'summary',paths[p.scenario]+' 단계별 전략 상세');const t=table(d,['경과 월','전략','평가액 원','현금 원','가용 현금 원','현금 부족 원','관측 고점 대비 %','가상 매매액 원','행동','이전 위험 가정','이전 하락폭 %']);for(let i=0;i<3;i++)for(const s of p.strategies){const x=s.rows[i];row(t,[x.month,labels[s.strategy],fmt(x.value,0),fmt(x.cash,0),fmt(x.availableToBuy,0),fmt(x.floorShortfall,0),fmt(x.drawdownPct),fmt(x.turnover,0),actions[x.action],x.signal===null?'—':risk[x.signal],s.strategy==='dip-staged'?fmt(x.priorDrawdownPct):'—']);}}
 add(root,'p','매매액은 위험자산 매수액과 매도액의 합계입니다. 최초 재배분과 이후 거래를 구분하며 수수료·세금·슬리피지는 차감하지 않습니다.');
 if(fee){const d=add(root,'details');d.id='asFeeSensitivity';add(d,'summary','가상 비용 차감 민감도 · '+fmt(fee.feePct,4)+'%');add(d,'p','기존 매매 경로를 그대로 두고 비용만 최종 평가액에서 차감한 단순 비교입니다. 비용 반영 재투자·현금잔고·낙폭은 계산하지 않습니다.');const t=table(d,['경로','전략','최초 비용 원','이후 비용 원','총 비용 원','비용 차감 산술값 원','차감 수익률 %','유지 대비 원','부족액 원']);for(const p of fee.results)for(const x of p.strategies)row(t,[paths[p.scenario],labels[x.strategy],fmt(x.initialFee,2),fmt(x.laterFee,2),fmt(x.estimatedFee,2),fmt(x.terminalAfterFee,2),fmt(x.terminalReturnPct),fmt(x.differenceVsHold,2),fmt(x.terminalFundingShortfall,2)]);add(d,'p','실제 수수료·세금 미확인. 음수 산술값은 비용 부족을 뜻하며 실제 부채나 주문이 아닙니다.');}
 if(net){const d=add(root,'details');d.id='asFeePaths';add(d,'summary','거래마다 비용 차감한 가상 경로 · '+fmt(net.feePct,4)+'%');add(d,'p','최초 및 각 관측점 매매에 비용을 차감하고 이후 보유량과 현금을 다시 계산합니다. 차입 없이 가능한 매수만 반영하며, 관측점 사이 낙폭과 실제 수수료·세금은 미확인입니다.');const t=table(d,['경로','전략','최초 비용 원','총 비용 원','최종 평가액 원','수익률 %','관측 MDD %','현금 원','최소 현금 부족 원','유지 대비 원']);for(const p of net.results)for(const x of p.strategies)row(t,[paths[p.scenario],labels[x.strategy],fmt(x.initialFee,2),fmt(x.totalFee,2),fmt(x.finalValue,2),fmt(x.finalReturnPct),fmt(x.maxDrawdownPct),fmt(x.remainingCash,2),fmt(x.rows.at(-1).floorShortfall,2),fmt(x.differenceVsHold,2)]);for(const p of net.results){const q=add(d,'details');add(q,'summary',paths[p.scenario]+' 비용 반영 단계별 기록');const body=table(q,['경과 월','전략','평가액 원','현금 원','매매액 원','비용 원','누적 비용 원','관측 낙폭 %']);for(let i=0;i<3;i++)for(const x of p.strategies){const a=x.rows[i];row(body,[a.month,labels[x.strategy],fmt(a.value,2),fmt(a.cash,2),fmt(a.turnover,2),fmt(a.fee,2),fmt(a.cumulativeFee,2),fmt(a.drawdownPct)]);}}}
 const comparison=describeMixedAllocation(r,config.mixWeights),mix=add(root,'details');mix.id='asMixedComparison';add(mix,'summary','현재 구성과 성장·방어·현금 혼합 구성 직접 비교');
 const groups={growth:'성장자산',defensive:'방어자산',leveraged:'레버리지 상품',cash:'현금'};
 add(mix,'p','최초 가상 배분: 동일 총액 '+fmt(comparison.initialTotalHold,0)+'원 · 최소 현금 '+fmt(comparison.requestedCashFloor,0)+'원. 요청 혼합 비중과 최소 현금 적용 후 비중을 구분합니다.');
 const mt=table(mix,['자산군','현재 금액 원','현재 %','혼합 요청 %','혼합 적용 금액 원','혼합 적용 %']);for(const g of comparison.initial){const tr=add(mt,'tr');tr.dataset.mixedInitial=g.asset;for(const v of [groups[g.asset],fmt(g.holdAmount,0),fmt(g.holdPct),fmt(g.requestedMixedPct),fmt(g.mixedAmount,0),fmt(g.mixedPct)])add(tr,'td',v);}
 for(const q of comparison.paths){const d=add(mix,'details');d.dataset.mixedPath=q.scenario;add(d,'summary',paths[q.scenario]+' 경로 · 혼합 − 유지 '+fmt(q.difference,0)+'원');add(d,'p','최종 평가액 '+fmt(q.holdValue,0)+' → '+fmt(q.mixedValue,0)+'원 · 수익률 '+fmt(q.holdReturnPct)+' → '+fmt(q.mixedReturnPct)+'% · 관측 낙폭 '+fmt(q.holdDrawdownPct)+' → '+fmt(q.mixedDrawdownPct)+'%');
 const bt=table(d,['자산군','현재 구성 유지 원','혼합 구성 유지 원','혼합 − 유지 원']);for(const g of q.groups){const tr=add(bt,'tr');tr.dataset.mixedGroup=g.asset;for(const v of [groups[g.asset],fmt(g.hold,0),fmt(g.mixed,0),fmt(g.difference,0)])add(tr,'td',v);}row(bt,['전체',fmt(q.holdValue,0),fmt(q.mixedValue,0),fmt(q.difference,0)]);}
 add(mix,'p','동일하게 입력한 가상 수익 경로에서 최초 배분만 변경한 효과입니다. 이후 매매 없음, 비용 차감 전 비교이며 별도 비용 경로는 위에서 검토합니다. 실제 투자성과·시장위험·추천 비중이 아닙니다.');
 const formation=describeCashReserveFormation(r),reserve=add(root,'details');reserve.id='asReserveFormation';add(reserve,'summary','가상 상승 구간의 현금 비축과 현금 유지 비교');
 add(reserve,'p','기존 일정 현금비율 전략의 재배분 결과를 그대로 사용합니다. 아래 상승 여부는 지정한 가상 추가매수 자산군의 이전 관측점 대비 가격 변화이며 전체 시장 국면 판단이 아닙니다. 비용 차감 전 비교입니다.');
 for(const q of formation.paths){const d=add(reserve,'details');d.dataset.reservePath=q.scenario;add(d,'summary',paths[q.scenario]+' 경로 · 상승 '+q.observedRisingChecks+'회 중 현금 증가 '+q.observedRisingReserveChecks+'회');
 add(d,'p','최초 현금: 장기보유 '+fmt(q.holdInitialCash,0)+'원 · 일정 비율 '+fmt(q.fixedInitialCash,0)+'원. 최종 평가액: 장기보유 '+fmt(q.holdFinalValue,0)+'원 · 일정 비율 '+fmt(q.fixedFinalValue,0)+'원.');
 const body=table(d,['경과 월','가상 자산 가격 변화 %','매매 전 평가액 변화 원','매매 전 현금 원','매매 후 현금 원','현금 증감 원','보유 유지 현금 원','일정비율 평가액 원','보유 유지 평가액 원','상승·비축 관측']);
 for(const x of q.rows){const tr=add(body,'tr');tr.dataset.reserveMonth=String(x.month);for(const v of [x.month,fmt(x.selectedAssetChangePct),fmt(x.preTradeValueChange,2),fmt(x.cashBefore,2),fmt(x.cashAfter,2),fmt(x.cashChange,2),fmt(x.holdCash,2),fmt(x.fixedValue,2),fmt(x.holdValue,2),x.risingReserveObserved===null?'미확인':x.risingReserveObserved?'상승 및 현금 증가':'해당 없음'])add(tr,'td',String(v));}}
 add(reserve,'p','현금 증가 또는 감소는 입력 경로에서 관측된 가상 재배분이며 미래 수익, 실제 고점, 추천 비중 또는 자동매매를 뜻하지 않습니다.');
 const goal=add(root,'details');goal.id='asGoalFit';add(goal,'summary','투자기간·목표수익률·허용낙폭 동시 비교');
 const statusNames={both:'둘 다 충족','goal-only':'목표만 충족','loss-only':'낙폭만 범위 이내',neither:'둘 다 미충족'};
 if(changes){
  const review=add(goal,'div');review.id='asThresholdChanges';
  add(review,'h4','거래별 비용 반영 후 기준 충족 여부가 달라진 경우 '+changes.length+'/18');
  add(review,'p','같은 원금과 자산 경로에서 매 거래 비용을 예산 안에서 차감했습니다. 낙폭 크기 변화가 양수이면 손실 폭이 커진 경우입니다.');
  if(changes.length){
   const body=table(review,['경로','전략','비용 전','비용 반영','수익률 변화 %p','낙폭 크기 변화 %p']);
   for(const c of changes)row(body,[paths[c.scenario],labels[c.strategy],statusNames[c.from],statusNames[c.to],fmt(c.returnDelta,4),fmt(c.depthDelta,4)]);
  }
 }
 for(const x of after?[before,after]:[before]){
  const section=add(goal,'section');section.dataset.goalMode=x.transactionCostsIncluded?'cost':'gross';
  add(section,'h4',x.transactionCostsIncluded?'가상 비용 반영 ('+fmt(x.feePct,4)+'%)':'비용 차감 전');
  add(section,'p','투자기간 '+x.months+'개월 · 기간 전체 목표수익률 '+fmt(x.goalPct)+'% · 허용 관측낙폭 '+fmt(x.lossLimitPct)+'%');
  const matrix=table(section,['전략','낙관','기준','비관','동시 충족 경로 수','목표 충족 경로 수','낙폭 범위 경로 수','최대 목표 부족 %p','최대 낙폭 초과 %p']);
  for(const a of x.rows){const tr=add(matrix,'tr');tr.dataset.goalStrategy=a.strategy;add(tr,'td',labels[a.strategy]);for(const z of a.paths){const td=add(tr,'td');td.dataset.goalScenario=z.scenario;add(td,'strong',statusNames[z.status]);add(td,'p','수익률 '+fmt(z.finalReturnPct)+'% · 관측낙폭 '+fmt(z.observedDrawdownPct)+'%');add(td,'p','목표 부족 '+fmt(z.goalShortfallPct)+'%p · 낙폭 초과 '+fmt(z.lossExcessPct)+'%p');}for(const v of [a.bothCount+'/'+x.pathCount,a.goalCount+'/'+x.pathCount,a.lossWithinCount+'/'+x.pathCount,fmt(a.worstGoalShortfallPct),fmt(a.worstLossExcessPct)])add(tr,'td',v);}
 }
 add(goal,'p','입력한 가상 경로 3개 중 조건을 충족한 개수이며 실제 발생확률·미래 수익률·추천 전략이 아닙니다. 관측점 사이 낙폭은 계산하지 않았고 목표는 연환산하지 않은 입력 기간 전체 수익률입니다.');
 setAllocationPreview(net??r,r);
 $('asStatus').textContent='6개 가상 전략 비교 · 실제 위험수준/계좌/주문 미연결 · 관측점 사이 낙폭 미확인';
 }catch(e){$('asStatus').textContent='계산 보류: '+e.message;}}
// Only actual calculation dependencies invalidate the existing scenario result.
const sharedAllocationInputs=new Set(['ppGrowth','ppDefensive','ppLeveraged','ppCash','ppFloor','ppGoal','ppLimit','ppBuy',...ids,'asEvery']);
function clearOnAllocationInput(event){
 const id=event.target.id??'';
 if(sharedAllocationInputs.has(id)||/^pp-(optimistic|base|pessimistic)-[0-2]-(growth|defensive|leveraged)$/.test(id)||/^as-(optimistic|base|pessimistic)-[0-2]$/.test(id))clear();
}
for(const event of ['input','change'])$('portfolioPaths').addEventListener(event,clearOnAllocationInput);
for(const id of ['lsTicker','lsDate','lsHorizon']){$(id).addEventListener('input',clear);$(id).addEventListener('change',states);}
$('lsClear').addEventListener('click',reset);$('ppClear').addEventListener('click',reset);$('asClear').onclick=reset;$('asRun').onclick=render;reset();

function readSettings(){return {fixedCashPct:number('asFixed'),riskCashPct:{low:number('asLow'),neutral:number('asNeutral'),high:number('asHigh')},dipThresholds:[number('asDip1'),number('asDip2')],mixWeights:{growth:number('asGrowth'),defensive:number('asDefensive'),leveraged:number('asLeveraged'),cash:number('asCash')},rebalanceEvery:Number($('asEvery').value)};}

const replay=document.createElement('details');
$('asOutput').before(replay);
add(replay,'summary','과거 시장에서 여섯 전략과 보유 종목 위험 비교');
add(replay,'p','기존 1단계 public-price-history.json을 이 기기에서 읽습니다. 위 자산별 평가액·현금·하한·목표·허용낙폭·매수 대상 및 전략 설정을 사용합니다. 가상 전망 경로는 입력하지 않아도 됩니다.');
add(replay,'p','성장 칸은 나스닥100, 방어 칸은 S&P500, 레버리지 칸은 TQQQ로 대체합니다. S&P500도 주식 위험이 있습니다. 환율 고정, 세금·배당·현금 이자 제외. 실제 보유 성과나 향후 전망이 아닙니다.');
const file=add(add(replay,'label','1단계 게시 이력 '),'input');
file.type='file';file.accept='.json';file.id='arHistory';
const date=add(add(replay,'label','시작 관측일 '),'input');date.type='date';date.id='arDate';
const term=add(add(replay,'label','비교 기간 '),'select');term.id='arMonths';
for(const n of [3,6,12,24,36])add(term,'option',n+'개월').value=String(n);
add(replay,'p','기간을 3등분해 각 목표일 이하 마지막 공통 종가로 조정합니다. 위험 연동은 직전 시점까지 매수 대상의 기간 내 일별 고점 대비 하락률을 두 하락 기준과 비교합니다. 시작 상태는 낮음입니다. 분할매수는 기존 세 시점 기준을 유지합니다.');
const run=add(replay,'button','과거 전략 비교');run.type='button';run.id='arRun';
const allPeriods=add(replay,'button','같은 시작일로 다섯 기간 비교');
allPeriods.type='button';allPeriods.id='arAllPeriods';
function renderPeriods(root,periods,input,fee){
 add(root,'h4',input.baseDate+'부터 기간별 전략 비교');
 add(root,'p','같은 자산으로 각각 시작하고 기간마다 세 번 조정합니다. 수익률은 누적 기준이며 기간별 거래 시점이 다릅니다. 가상 비용 '+fmt(fee,4)+'% · 수익 목표 '+fmt(input.goalPct)+'% · 허용 낙폭 '+fmt(input.lossLimitPct)+'%');
 add(root,'p','두 조건 충족은 만기 수익 목표를 달성하고 공통 관측 종가에서 허용 낙폭을 한 번도 넘지 않은 경우입니다. 장중·관측 사이 변동은 알 수 없습니다.');
 const ready=periods.filter(p=>p.rows.length);
 for(const p of periods)if(!p.rows.length)add(root,'p',p.months+'개월 · '+p.target+' 보류 · '+p.reason);
 if(!ready.length)return;
 const select=add(add(root,'label','비교 전략 '),'select');select.id='arPeriodStrategy';
 for(const s of ready[0].rows)add(select,'option',labels[s.strategy]).value=s.strategy;
 const body=table(root,['기간','목표일','마지막 관측일','관측 수','평가액 원','수익률','최대 낙폭','두 조건 충족','낙폭 첫 초과','보유 대비 원','손실 감소 원','상승 포기 원']);
 function draw(){
  body.replaceChildren();
  for(const p of ready){
   const s=p.rows.find(x=>x.strategy===select.value);
   row(body,[p.months+'개월',p.target,p.end,p.observations,fmt(s.finalValue,0),fmt(s.returnPct)+'%',fmt(s.drawdownPct)+'%',s.meetsBoth?'예':'아니오',
    (s.firstBreach??'없음')+(s.missedAtCheckpoints?' · 조정일만 보면 이내':''),fmt(s.delta,0),fmt(s.lossReduction,0),fmt(s.forgoneGain,0)]);
  }
 }
 select.onchange=draw;draw();
 for(const p of ready)add(root,'p',p.months+'개월 조정일 · '+p.checkpoints.join(' / '));
}
const out=add(replay,'div');out.id='arOutput';out.setAttribute('role','status');
let generation=0,refreshReplayEventOverlay=null;
subscribeLongHistoricalEvents(()=>refreshReplayEventOverlay?.());
function invalidateReplay(event){
 if(event&&!sharedAllocationInputs.has(event.target.id)&&![file,date,term,cycleEvery].includes(event.target))return;
 generation++;refreshReplayEventOverlay=null;out.replaceChildren();
}
for(const event of ['input','change'])$('portfolioPaths').addEventListener(event,invalidateReplay);
for(const id of ['lsClear','ppClear','asClear'])$(id).addEventListener('click',()=>{invalidateReplay();file.value='';date.value='';term.value='3';cycleEvery.value='60';});
run.onclick=()=>calculateReplay(false);
allPeriods.onclick=()=>calculateReplay(true);
const blocksButton=document.createElement('button');
blocksButton.id='arBlocks';blocksButton.type='button';blocksButton.textContent='선택 기간을 반복해 비교';
allPeriods.after(blocksButton);
blocksButton.onclick=()=>calculateReplay('blocks');
const cycleSettings=add(replay,'div');out.before(cycleSettings);const cycleEvery=add(add(cycleSettings,'label','장기 연속 전략 재배분 주기 '),'select');cycleEvery.id='arCycleEvery';for(const n of [20,60,120,240])add(cycleEvery,'option',n+'관측일').value=String(n);cycleEvery.value='60';const cyclesButton=add(cycleSettings,'button','실제 가격 주기 연속 비교');cyclesButton.type='button';cyclesButton.id='arCycles';cyclesButton.onclick=()=>calculateReplay('cycles');
add(cycleSettings,'p','시작 관측일부터 게시 기준일까지 연속 운용합니다. 비교 기간 선택과 별개입니다. 나스닥100 고점 대비 20% 이상 하락 후 같은 고점 회복 여부를 사후 구분합니다. 실제 거래시점·경제 국면·예측 성과를 뜻하지 않습니다.');
async function calculateReplay(all){
 invalidateReplay();
 const current=generation;
 try{
  const f=file.files[0];
  if(!f||f.size>32*1024*1024)throw Error('기존 게시 이력 JSON을 선택하세요 (32MB 이내).');
  const input={baseDate:date.value,months:Number(term.value),assets:{growth:number('ppGrowth'),defensive:number('ppDefensive'),leveraged:number('ppLeveraged')},
   cash:number('ppCash'),reserveFloor:number('ppFloor'),goalPct:number('ppGoal'),lossLimitPct:number('ppLimit'),buyAsset:$('ppBuy').value};
  if(!$('asFeePct').value.trim())throw Error('가상 매매비용률을 입력하세요. 비용 제외 시 0을 입력하세요.');
  const settings=readSettings(),fee=number('asFeePct');
  const content=await f.text();
  if(current!==generation)return;
  const history=JSON.parse(content);
  if(all==='cycles')return renderPriceCycles(out,replayPriceCycles(history,input,settings,fee,Number(cycleEvery.value)),history,current);
  if(all==='blocks')return renderBlocks(out,replayAllocationBlocks(history,input,settings,fee),input);
  if(all)return renderPeriods(out,replayAllocationPeriods(history,input,settings,fee),input,fee);
  const r=replayAllocation(history,input,settings,fee);
  add(out,'p',r.baseDate+' ~ '+r.end+' · 공통 관측 '+r.observations+'일 · 가상 매매비용률 '+fmt(fee,4)+'%');
  add(out,'p','조정일 '+r.checkpoints.join(' / ')+' · 직전 위험 상태 '+r.states.map(x=>risk[x]).join(' → '));
  add(out,'p','허용 낙폭은 시작 비용과 모든 공통 관측 종가에서 검사합니다. 첫 초과 뒤 이전 고점에 다시 도달한 날을 회복일로 표시합니다. 장중 변동은 포함하지 않습니다.');
  add(out,'p','장기보유 기준 '+benchmarkLabel(r.benchmark)+' · 첫 전일 대비 하락 '+(r.benchmark.firstDecline??'없음'));
  const dip=add(out,'details');dip.id='arDipReview';
  add(dip,'summary','분할매수 기준 도달과 현금 투입일');
  add(dip,'p','매수 대상의 일별 고점 대비 하락은 참고용입니다. 분할매수는 시작일과 조정일의 고점만 사용하며 직전 조정일에 확인한 기준을 다음 조정일에 한 번씩 적용합니다. 마지막 날 기준 도달은 소급하지 않습니다.');
  for(const x of r.dipReview)add(dip,'p',String(x.threshold)+'% 기준 · 일별 첫 도달 '+(x.firstDaily??'없음')+' · 적용 근거일 '+(x.observed??'없음')+' · 적용일 '+(x.execution??'없음'));
  for(const [i,x] of r.strategies.find(s=>s.strategy==='dip-staged').rows.entries()){
   if(x.triggeredNow.length)add(dip,'p',r.checkpoints[i]+' · '+x.triggeredNow.join('%, ')+'% 적용 · 매수 '+fmt(x.purchase,4)+'원 · 비용 '+fmt(x.fee,4)+'원 · 남은 현금 '+fmt(x.cash,4)+'원'+(x.purchase===0?' · 투입 가능 현금 없음':''));
  }
  const sort=add(add(out,'label','결과 정렬 '),'select');sort.id='arSort';
  for(const [v,t] of [['original','기본 순서'],['value','최종 평가액순'],['cash','남은 현금순']])add(sort,'option',t).value=v;
  const body=table(out,['전략','최종 평가액(원)','수익률','보유 대비(원)','손실 감소(원)','상승 포기액(원)','일별 최대낙폭','보유 대비 낙폭 완화(%p)','최대낙폭일','허용낙폭 초과','가상 비용(원)','남은 현금(원)','수익 목표 달성','두 조건 충족','조정 시점 최대낙폭','추가 낙폭 %p','첫 초과일','첫 초과 후 회복일']);
  function drawTable(){
   body.replaceChildren();
   const ordered=sort.value==='original'?r.strategies:rankStrategyOutcomes(r.strategies.map(s=>({...s,terminalValue:s.finalValue,final:{cash:s.remainingCash}})),sort.value);
   for(const s of ordered)row(body,[labels[s.strategy],fmt(s.finalValue,0),fmt(s.finalReturnPct)+'%',fmt(s.differenceVsHold,0),fmt(s.lossReduction,0),fmt(s.forgoneGain,0),fmt(s.dailyDrawdownPct)+'%',fmt(s.drawdownRelief),s.worst??'낙폭 없음',s.breached?'초과':'이내',fmt(s.totalFee,0),fmt(s.remainingCash,0),
    s.goalMet?'예':'아니오',s.meetsBoth?'예':'아니오',fmt(s.maxDrawdownPct)+'%',fmt(s.extraDepth),
    (s.breach?.date??'없음')+(s.missedAtCheckpoints?' · 조정일만 보면 이내':''),s.breach?(s.breach.recovered??'기간 내 미회복'):'해당 없음']);
  }
  drawTable();sort.onchange=drawTable;
  const choice=add(add(out,'label','장기보유와 비교할 전략 '),'select');choice.id='arCompare';
  for(const s of r.strategies.slice(1))add(choice,'option',labels[s.strategy]).value=s.strategy;
  const reference=add(out,'details');reference.id='arEventReference';
  add(reference,'summary','기존 시장 사건 참고');
  add(reference,'p','시장 사건은 선택 지수의 실제 공통 관측일에만 표시합니다. 전략 수익률 또는 거래의 원인이라는 뜻이 아닙니다. 위 기존 사건 연구자료의 이용조건·유형·표시 설정을 공유합니다.');
  const index=add(add(reference,'label','참고 사건 지수 '),'select');index.id='arEventIndex';
  for(const ticker of ['NDX','SPX'])add(index,'option',researchIndexLabel(ticker)).value=ticker;
  const eventStatus=add(reference,'p');eventStatus.id='arEventStatus';eventStatus.setAttribute('role','status');
  const eventList=add(reference,'div');eventList.id='arEventList';
  const chart=add(out,'div');chart.id='arChart';
  const referenceRows=Object.fromEntries(['NDX','SPX'].map(ticker=>[ticker,replayReferenceIndexRows(history,r,ticker)]));
  let eventContext={markers:[]};
  const openEvent=(e,group)=>openLongHistoricalEvent(e,group);
  function updateEvents(){
   if(current!==generation||!chart.isConnected)return;
   eventContext=readLongHistoricalEvents(index.value,referenceRows[index.value],r.end);
   eventList.replaceChildren();
   eventStatus.textContent=eventContext.packetCount?researchIndexLabel(index.value)+' · 조회기간 내 '+eventContext.total+'건 · 표시 후보 '+eventContext.markers.length+'건 (현재 그래프 확대와는 별도) · 최초 가용성·원인 미검증':'위 기존 시장 이벤트 연구자료를 연결하세요. 추가 데이터 수집 없음.';
   if(eventContext.nextDate)add(eventList,'p','다음 목록은 위 사건 표시 시작일 '+eventContext.nextDate+'부터 조회하세요.');
   for(const e of eventContext.events){const line=add(eventList,'p',e.date+' · '+e.id+(e.observed===null?' · 공통 종가 없음, 그래프 미표시':''));const button=add(line,'button','동일 사건 상세');button.type='button';button.dataset.arEventKey=e.key;button.onclick=()=>openEvent(e,[e]);}
   updateTrackerHistoricalEvents(chart.querySelector('.event-range-surface'),eventContext.markers,openEvent);
  }
  refreshReplayEventOverlay=updateEvents;index.onchange=updateEvents;updateEvents();
  const breakdown=add(out,'details');breakdown.id='arAttribution';
  add(breakdown,'summary','장기보유와 평가액이 달라진 이유');
  add(breakdown,'p','매 구간 시작 시 보유액 차이에 해당 자산 등락률을 곱했습니다. 이익 차이에서 직접 비용 차이를 한 번만 뺍니다. 비용 때문에 달라진 보유액도 다음 구간에 반영됩니다.');
  const breakdownRows=add(breakdown,'div');
  // The six strategies share the same fixed observation axis. Switching a visible
  // line must not recreate range controls, reset zoom history, or alter returns.
  const points=r.strategies[0].daily.map((x,i)=>({date:x.date,...Object.fromEntries(r.strategies.map(s=>[s.strategy,s.daily[i].returnPct]))}));
  let rangeControl=null;
  function draw(){
   const selected=r.strategies.find(s=>s.strategy===choice.value);
   const a=selected.attribution;
   breakdownRows.replaceChildren();
   const explain=(title,v,fee,net)=>add(breakdownRows,'p',title+' · 성장(NDX) '+fmt(v.growth,4)+'원 · 방어(SPX) '+fmt(v.defensive,4)+'원 · 레버리지(TQQQ) '+fmt(v.leveraged,4)+'원 · 차감 비용 '+fmt(fee,4)+'원 · 순차액 '+fmt(net,4)+'원');
   explain(labels[selected.strategy]+' 전체',a.contributions,a.fee,a.delta);
   add(breakdownRows,'p','시작일 비용 '+fmt(a.initialFee,4)+'원은 전체 비용에 포함됩니다. 아래 구간은 종료일 조정 비용만 차감합니다.');
   for(const p of a.periods)explain(p.from+' ~ '+p.through,p.assets,p.fee,p.delta);
   const series=[{key:'hold',label:'장기보유 %'},{key:selected.strategy,label:labels[selected.strategy]+' %'}];
   if(rangeControl)rangeControl.setVisibleSeries(series);
   else rangeControl=mountEventRange(chart,points,series,{title:'장기보유와 전략별 누적 수익률',researchDates:true,digits:2},{description:'화면에서 보는 구간만 바뀝니다. 수익률은 최초 시작일 기준이며 전략별 거래·비용·순차액은 그대로입니다.',renderChart:(target,visible,series,options)=>drawTrackerChart(target,visible,series,{...options,historicalEvents:eventContext.markers,onHistoricalEventSelect:openEvent})});
  }
  draw();choice.onchange=draw;
  add(out,'p','낙폭 완화가 음수이면 장기보유보다 더 크게 하락했습니다. 상승 포기액은 장기보유 이익 중 얻지 못한 부분입니다. 시작일과 조정일은 가상 비용 차감 후 평가합니다.');
 }catch(e){if(current===generation)out.textContent=e instanceof SyntaxError?'게시 이력 JSON을 확인하세요.':e.message;}
};

// Reuse the file and horizon only. No account import or persistent state.
const stress=add(replay,'details');stress.id='hsPanel';
add(stress,'summary','종목별 위험과 전체 자산의 회복 경로');
add(stress,'p','위 파일·시작일·기간만 공유합니다. 시작일 평가액을 원으로 입력하세요. 빈칸과 0은 제외합니다. 같은 산업이나 위험군에는 같은 이름을 입력하세요. USD는 반도체 ETF입니다.');
const fields=[],groups={};
function field(key,label){
 const e=add(add(stress,'label',label+' '),'input');
 e.id='hs'+key;e.type='number';e.step='any';
 if(key!=='Fx')e.min='0';
 fields.push(e);
 return e;
}
for(const k of instruments){
 field(k,k+' 평가액');
 const e=add(add(stress,'label',k+' 위험군 (선택) '),'input');
 e.maxLength=24;groups[k]=e;fields.push(e);
}
field('Cash','원화 현금');
const fxFile=add(add(stress,'label','1단계 일별 원·달러 환율 (선택) '),'input');
fxFile.id='hsFxFile';fxFile.type='file';fxFile.accept='.json';fields.push(fxFile);
add(stress,'p','portfolio-public-history.json을 선택하면 각 종가일에 관측된 환율을 적용합니다. 미관측 시 최대 7일 전까지의 직전 값을 사용합니다. 파일 없이 종료일 환율 변화만 가정할 수도 있습니다.');
field('Fx','종료일 원/달러 환율 변화율 % (빈칸은 고정)');
const bench=add(add(stress,'label','비교지수 '),'select');
for(const k of ['NDX','SPX'])add(bench,'option',k);
add(stress,'p','다른 시장 구간과 비교하려면 시작일을 추가하세요. 같은 기간과 시작 평가액을 적용합니다. 겹치는 기간은 독립 사례로 해석하지 마세요.');
const extraDates=[1,2].map(i=>{
 const e=add(add(stress,'label','추가 시작일 '+i+' (선택) '),'input');
 e.id='hsDate'+i;e.type='date';fields.push(e);
 const fx=field('Alt'+i,'추가 '+i+' 종료일 환율 변화율 % (빈칸은 고정)');
 fx.removeAttribute('min');
 return {e,fx};
});
const calculate=add(stress,'button','종목별 위험 비교');calculate.type='button';calculate.id='hsRun';
const result=add(stress,'div');result.id='hsOutput';result.setAttribute('role','status');
let revision=0;
function clearStress(){
 revision++;result.replaceChildren();
 for(const el of [$('hsFx'),...extraDates.map(x=>x.fx)]){
  el.disabled=Boolean(fxFile.files.length);
  if(el.disabled)el.value='';
 }
}
for(const el of [stress,file,date,term])for(const ev of ['input','change'])el.addEventListener(ev,clearStress);
for(const id of ['lsClear','ppClear','asClear'])$(id).addEventListener('click',()=>{
 fields.forEach(e=>e.value='');clearStress();bench.value='NDX';
});
function optional(k){
 const id='hs'+k;
 return $(id).validity.valid&&!$(id).value?0:number(id);
}
calculate.onclick=async()=>{
 clearStress();
 const current=revision;
 try{
  const f=file.files[0];
  if(!f||f.size>32*1024*1024)throw Error('위에서 게시 이력 JSON을 선택하세요 (32MB 이내).');
  const fxInput=fxFile.files[0];
  if(fxInput?.size>32*1024*1024)throw Error('환율 파일은 32MB 이내로 선택하세요.');
  const [content,fxContent]=await Promise.all([f.text(),fxInput?.text()]);
  if(current!==revision)return;
  const extra=extraDates.flatMap(({e,fx},i)=>{
   if(!e.validity.valid||(!e.value&&(fx.value||!fx.validity.valid)))throw Error('추가 환율 가정에 해당하는 시작일을 입력하세요.');
   return e.value?[{baseDate:e.value,fxPct:optional('Alt'+(i+1))}]:[];
  });
  const runs=await attachSessionCoverage(compareStressWindows(JSON.parse(content),{fxRows:fxInput?publishedFx(JSON.parse(fxContent)):undefined,baseDate:date.value,months:Number(term.value),benchmark:bench.value,
   amounts:Object.fromEntries(instruments.map(k=>[k,optional(k)])),cash:optional('Cash'),fxPct:optional('Fx'),
   groups:Object.fromEntries(instruments.map(k=>[k,groups[k].value]))},extra));
  if(current!==revision)return;
  add(result,'p','사후 비교용 예시 기준입니다. 지수가 직전 20개 관측 이내 고점에서 10% 이상 하락하면 급락 포함으로 우선 표시합니다. 그 외는 기간 수익률 5% 이상 상승, ±3% 이내 횡보, 나머지는 하락 또는 완만한 상승입니다.');
  if(runs.length>1){
   add(result,'p','구간마다 같은 금액으로 새로 시작합니다. 지수와 가격 수익률은 환율 고정 기준입니다. 최종 수익률은 환율 변동을 포함합니다.');
   const summary=table(result,['시작일','마지막 관측','시장 구간','지수 %','20관측 내 낙폭 %','가격 %','환율 변화 %','최종 %','손익 원','최대낙폭 %','첫 회복']);
   for(const w of runs){
    const a=w.total;
    row(summary,[w.dates[0],w.dates.at(-1),w.regime.type,fmt(w.benchmarkPct),fmt(w.regime.worst),fmt(w.pricePct),fmt(w.fxPct),fmt(w.returnPct),fmt(a.end-a.start),fmt(a.mdd),a.peak?a.recovered||'기간 내 미회복':'하락 없음']);
   }
  }
  for(const r of runs){
   const container=runs.length===1?result:add(result,'details');
   if(container!==result)add(container,'summary',r.dates[0]+' 종목별 위험 확인');
   renderStress(container,r);
  }
 }catch(e){if(current===revision)result.textContent=e instanceof SyntaxError?'게시 파일 형식 오류':e.message;}
};
function renderStress(result,r){
  add(result,'p',r.benchmark+' '+r.regime.type+' · 지수 수익률 '+fmt(r.benchmarkPct)+'% · 20관측 내 최대 하락 '+fmt(r.regime.worst)+'%');
  add(result,'p',r.dates[0]+' ~ '+r.dates.at(-1)+' · '+r.dates.length+'개 종가 · '+r.benchmark+' 일별 수익률과의 상관계수입니다. 변동성은 일별 수익률 표본 표준편차입니다.');
  const cal=r.schedule;
  add(result,'p',cal.status==='matched'?'미국 거래소 예정 거래일 '+cal.count+'일 일치 · 조기 종료 '+cal.early+'일 포함':cal.status==='outside'?'예정 거래일 자료 범위('+cal.from+' ~ '+cal.to+') 밖의 날짜 포함 · 전체 대조 보류':'예정 거래일 자료 미연결 · 전체 대조 보류');
  if(r.rates){
   const carried=r.rates.filter((x,i)=>x.date!==r.dates[i]).length;
   add(result,'p','1단계 일별 환율 적용 · 직전 관측 사용 '+carried+'일 · 원/달러 변화 '+fmt(r.fxPct)+'%. 변동성·낙폭·회복은 원화 기준이며 상관계수는 원화 수익률과 달러 지수 수익률의 관계입니다. 사후 평가용이며 당시 공표 시점은 확인하지 않았습니다.');
  }
  add(result,'p','수량과 원화 현금을 유지한 가정입니다. 주식은 시작일 대비 가격비로, 레버리지 ETF는 상품 자체의 일별 등락률을 누적해 계산합니다. 배당·세금·거래비용 제외.'+(r.rates?'':' 낙폭과 회복은 환율 고정 기준이며 종료 평가액에만 환율 '+fmt(r.fxPct)+'%를 반영합니다.'));
  add(result,'p','시작 자산 중 레버리지 ETF '+fmt(r.leveragedPct)+'% · 현금 '+fmt(r.cash/r.total.start*100)+'% · '+r.groups.map(g=>g.name+' '+fmt(g.pct)+'%').join(' · '));
  const t=table(result,['구분','시작 원','가격 손익 원','환율 효과 원','종료 원','변동성 %','상관계수','최대낙폭 %','고점','저점','첫 회복']);
  const series=[r.total,...r.assets];
  for(const a of series)row(t,[a.symbol,fmt(a.start),fmt(a.price),fmt(a.fx),fmt(a.end),fmt(a.volatility),fmt(a.correlation,3),fmt(a.mdd),a.peak||'—',a.trough||'—',a.peak?a.recovered||'기간 내 미회복':'하락 없음']);
  if(r.fxComparison)renderFxDrawdowns(result,r.fxComparison);
  renderPortfolioDecline(result,r);
  const path=add(result,'details');
  add(path,'summary',r.rates?'일별 평가액과 적용 환율 확인 (원)':'일별 평가액 확인 (환율 고정 · 원)');
  const body=table(path,['관측일',...(r.rates?['환율 관측일','원/달러']:[]),...series.map(a=>a.symbol)]);
  r.dates.forEach((d,i)=>row(body,[d,...(r.rates?[r.rates[i].date,fmt(r.rates[i].close)]:[]),...series.map(a=>fmt(a.values[i]))]));
}

import {reviewMulticycleAllocation} from '../analysis/phase2-multicycle-allocation-review.mjs';
function mountCycles(){
 const box=document.createElement('details');
 replay.after(box);
 add(box,'summary','여러 시장 주기에서 전략과 비축현금 비교');
 add(box,'p','2000년 이후 서로 겹치지 않는 기간을 비교합니다. 각 기간은 파일 내 같은 자산과 전략 설정으로 다시 시작합니다. 위 입력값은 사용하지 않습니다.');
 add(box,'p','INVESTLAB_MULTICYCLE_ALLOCATION_LOCAL_V1 JSON · 총수익 지수와 일별 현금 수익률 필요 · 파일은 기기 안에서만 읽습니다.');
 const consent=add(add(box,'label','자료 사용권과 기기 내 분석에 동의합니다 '),'input');
 consent.type='checkbox';consent.id='mcConsent';
 const cut=add(add(box,'label','비교 기준시각 (시간대 포함) '),'input');
 cut.placeholder='2024-02-01T00:00:00Z';cut.id='mcCut';
 const input=add(add(box,'label','시장 주기 파일 '),'input');
 input.type='file';input.accept='.json';input.id='mcFile';
 const erase=add(box,'button','주기 자료 지우기');erase.type='button';
 const out=add(box,'div');out.id='mcOutput';out.setAttribute('aria-live','polite');
 let epoch=0;
 function clearData(){
  epoch++;out.replaceChildren();input.value='';
  input.disabled=!consent.checked||!(Date.parse(cut.value)<=Date.now());
 }
 function resetCycles(){consent.checked=false;cut.value='';clearData()}
 consent.onchange=cut.oninput=clearData;
 erase.onclick=resetCycles;
 for(const id of ['lsClear','ppClear','asClear'])$(id).addEventListener('click',resetCycles);
 window.addEventListener('pagehide',resetCycles);
 box.ontoggle=()=>{if(!box.open)resetCycles()};
 resetCycles();
 input.onchange=async()=>{
  const token=++epoch,source=input.files[0],asOf=cut.value;
  out.replaceChildren();
  try{
   if(input.disabled||!source||source.size>32000000||!consent.checked||!(Date.parse(asOf)<=Date.now()))throw Error();
   const data=await source.text();
   if(token!==epoch||!box.open||!consent.checked||cut.value!==asOf)return;
   const packet=JSON.parse(data);
   const result=reviewMulticycleAllocation(packet,{consent:true,asOf});
   draw(result,packet.plan);
  }catch{
   if(token===epoch){input.value='';out.textContent='파일 형식과 기준시각, 기간 중복, 자료 가용시각 및 크기(32MB 이내)를 확인하세요.'}
  }
 };
 function draw(r,plan){
  const money=v=>fmt(v,4)+' '+r.currency;
  add(out,'h4',(r.classification==='synthetic'?'합성 예시':'사용자 입력 · 미검증')+' · 공통 비교 '+r.includedCount+' / '+r.plannedCount+'주기');
  add(out,'p','비축 하한 '+money(plan.reserveFloor)+' · 매매비용 '+fmt(plan.costBps)+'bp · 입력 종가 체결 가정 · 세금과 환율 변화 제외');
  add(out,'p','국면은 사후 분류입니다. 거래일·자료 가용시각·계획 확정은 독립 검증하지 않았습니다. 실제 투자 성과나 매매 신호로 사용할 수 없습니다.');
  if(r.includedCount<2)add(out,'p','비교 가능한 주기가 둘 미만이므로 여러 주기 평균은 표시하지 않습니다.');
  else{
   add(out,'p','주기별 동일 가중 평균입니다. 기간 길이가 달라도 한 번씩 반영하며 수익률을 연환산하지 않습니다.');
   for(const s of r.summary)add(out,'p',labels[s.strategy]+' · 평균 수익률 '+fmt(s.meanReturnPct)+'% · 장기보유 대비 '+fmt(s.meanDifferenceVsHold)+'%p · 평균 최대낙폭 '+fmt(s.meanMaxDrawdownPct)+'% · 하한 미달 '+s.shortfallCycles+'주기 · 최대 부족액 '+money(s.worstShortfall));
  }
  const kinds={contraction:'수축',expansion:'확장',mixed:'혼합',recovery:'회복'};
  for(const cycle of r.audit){
   const row=add(out,'details');
   const reason={included:'비교 가능',pending:'종료 전','incomplete-path':'관측 누락','late-prior-observation':'관측 지연'}[cycle.status];
   add(row,'summary',cycle.startDate+' ~ '+cycle.endDate+' · '+kinds[cycle.kind]+' · '+reason);
   if(cycle.status!=='included'){
    for(const [name,list] of [['누락',cycle.missing],['지연',cycle.late]])if(list.length)add(row,'p',name+' '+list.length+'건 · 첫 항목 '+list[0]);
    continue;
   }
   add(row,'p','직전 위험 상태 미확인으로 현금 조정 생략 '+cycle.unknownRiskCount+'회');
   for(const s of cycle.strategies){
    add(row,'h5',labels[s.strategy]);
    add(row,'p','최종 '+money(s.finalValue)+' · 수익률 '+fmt(s.returnPct)+'% · 장기보유 대비 '+fmt(s.returnDifferenceVsHold)+'%p · 최대낙폭 '+fmt(s.maxDrawdownPct)+'% · 비용 '+money(s.cost));
    add(row,'p','잔여 현금 '+money(s.remainingCash)+(s.firstShortfall?' · 첫 하한 미달 '+s.firstShortfall+' · 총 '+s.shortfallSessions+'일 · 최대 부족액 '+money(s.maxShortfall):' · 하한 미달 없음'));
   }
  }
 }
}
mountCycles();

function benchmarkLabel(b){
 return b.trend==='unbroken'?'하락 없이 상승':b.trend==='rebounded'?'하락 후 최종 상승':'최종 보합·하락';
}
function renderPriceCycles(root,r,history,current){
 const heading=add(root,'h4','실제 가격 주기 연속 비교 · 완료 '+r.completed+'개 / 관측 '+r.cycles.length+'개');heading.id='arCycleStatus';
 add(root,'p',r.baseDate+' ~ '+r.through+' · 공통 종가 '+r.observations+'개 · 게시 기준 '+r.sourceThrough+' · 2000년 이후 확보 범위만 사용');
 add(root,'p','필요 종목의 확보 시작일: '+Object.entries(r.actualStart).map(([k,v])=>k+' '+(v??'미확보')).join(' / ')+' · 그 이전 기간은 미확보 또는 선택 범위 밖. 사용하지 않는 자산 가격은 대체하지 않습니다.');
 add(root,'p','가상 비용 '+fmt(r.feePct,4)+'% · 일정 현금과 위험 상태 연동은 매 관측일 조정 · 정기 재배분 '+r.rebalanceEvery+'관측일마다 · 비축현금 분할매수 두 단계는 전 구간에서 한 번씩만 사용. 현금 이자·환율변화·세금·배당 제외. 가격수익률 기반 모의 연구이며 실제 투자성과·경제 국면 또는 예측력 아님.');
 add(root,'p','위험 상태 및 분할매수 판단은 매수 대상의 이전 관측일까지의 고점 대비 하락률을 사용합니다. 가격 주기 분류는 거래 조건을 변경하지 않으며 각 주기에서 자산을 다시 초기화하지 않습니다.');
 const full=table(root,['전략','연속 수익률','최대 낙폭','최종 평가액','장기보유 대비','가상 비용','남은 현금','목표/낙폭']);full.id='arCycleFull';
 for(const s of r.strategies)row(full,[labels[s.strategy],fmt(s.returnPct)+'%',fmt(s.maxDrawdownPct)+'%',fmt(s.finalValue,4),fmt(s.delta,4),fmt(s.cost,4),fmt(s.remainingCash,4),(s.goalMet?'목표 달성':'목표 미달')+' / '+(s.lossExceeded?'초과':'이내')]);
 const choice=add(add(root,'label','장기보유와 비교할 연속 전략 '),'select');choice.id='arCycleCompare';for(const s of r.strategies.slice(1))add(choice,'option',labels[s.strategy]).value=s.strategy;
 const chart=add(root,'div');chart.id='arCycleChart';const points=r.strategies[0].path.map((p,i)=>({date:p.date,...Object.fromEntries(r.strategies.map(s=>[s.strategy,s.path[i].returnPct]))}));const dates=new Set(points.map(p=>p.date));const reference=history.series.NDX.rows.filter(p=>dates.has(p.date));
 const eventStatus=add(root,'p');eventStatus.id='arCycleEventStatus';let context={markers:[]};const openEvent=(e,group)=>openLongHistoricalEvent(e,group);
 function refresh(){if(current!==generation||!chart.isConnected)return;context=readLongHistoricalEvents('NDX',reference,r.through);eventStatus.textContent=context.packetCount?'기존 NDX 사건 참고 '+context.total+'건 · 표시 '+context.markers.length+'건 (원인 미검증)':'기존 시장 이벤트 연구자료 미연결';updateTrackerHistoricalEvents(chart.querySelector('.event-range-surface'),context.markers,openEvent);}
 refreshReplayEventOverlay=refresh;refresh();const selected=()=>[{key:'hold',label:'장기보유 %'},{key:choice.value,label:labels[choice.value]+' %'}];const range=mountEventRange(chart,points,selected(),{title:'다주기 연속 누적 수익률',researchDates:true,digits:2},{description:'표시 구간과 전략 선만 바뀝니다. 처음부터 이어진 전체 전략 계산 및 주기별 평가액은 변경하지 않습니다.',renderChart:(target,visible,series,options)=>drawTrackerChart(target,visible,series,{...options,historicalEvents:context.markers,onHistoricalEventSelect:openEvent})});choice.onchange=()=>range.setVisibleSeries(selected());
 if(!r.cycles.length)add(root,'p','20% 하락 기준을 충족한 주기 미관측. 복수 주기 비교 보류.');
 else if(r.completed<2)add(root,'p','완료 주기 두 개 미만. 복수 주기 결과 해석 보류.');
 for(const c of r.cycles){const d=add(root,'details');d.dataset.priceCycle=c.from;add(d,'summary',c.from+' ~ '+c.through+' · '+(c.complete?'회복 완료':'미회복 · 미완료'));add(d,'p','20% 기준 첫 충족 '+c.qualified+' · 최저 종가 '+c.troughDate+' ('+fmt(c.declinePct)+'%) · '+(c.complete?'고점 종가 회복':'마지막 확보 관측일까지 미회복'));
 const body=table(d,['전략','시작 평가액','종료 평가액','구간 수익률','구간 최대 낙폭','구간 비용(시작일 제외)']);for(const s of c.strategies)row(body,[labels[s.strategy],fmt(s.startValue,4),fmt(s.endValue,4),s.returnPct===null?'보류':fmt(s.returnPct)+'%',fmt(s.drawdownPct)+'%',fmt(s.cost,4)]);}
}

function renderBlocks(root,r,input){
 add(root,'h4',input.months+'개월씩 공통 비교 '+r.included+' / '+r.blocks.length+'구간');
 add(root,'p','목표일 다음 나스닥100 관측일부터 같은 초기 자산으로 다시 시작합니다. 연속 운용 수익률과 실제 경기 국면을 뜻하지 않습니다.');
 add(root,'p','기간 수익률 '+fmt(input.goalPct)+'% 이상과 종가 기준 낙폭 한도 '+fmt(input.lossLimitPct)+'% 이내를 함께 확인합니다.');
 add(root,'p','가상 매매비용률 '+fmt(r.feePct,4)+'% · 비용 0%와 같은 구간에서 각각 재계산합니다. 평가액 감소는 비용 0%의 최종 평가액에서 비용 적용 후 금액을 뺀 값으로 이후 보유량 변화도 반영합니다.');
 if(r.stopped)add(root,'p',r.stopped);
 if(r.summary.length){
  const body=table(root,['전략','두 조건 충족','낙폭 초과','평균 수익률','최대 낙폭','최대 낙폭 구간 시작']);
  for(const x of r.summary)row(body,[labels[x.strategy],x.met+'회',x.breaches+'회',fmt(x.meanReturn)+'%',fmt(x.worstDrawdown)+'%',x.worstStart]);
  if(r.feePct>0){
   const fees=add(root,'details');fees.id='arBlockFees';
   add(fees,'summary','비용에 따른 판정 변화');
   add(fees,'p','장기보유 대비 우위·동률·열위 사이의 변화를 셉니다. 두 조건은 수익 목표와 낙폭 한도입니다.');
   add(fees,'p','마지막 조정 전후는 앞선 비용을 그대로 반영한 상태에서 마지막 매매만 비교합니다. 전체 비용 영향과 중복될 수 있어 따로 셉니다.');
   const changes=table(fees,['전략','평균 비용 원','평균 평가액 감소 원','장기보유 대비 변화','마지막 조정 전후 변화','낙폭 초과 여부 변화','두 조건 충족 → 미충족','미충족 → 충족']);
   for(const x of r.summary)row(changes,[labels[x.strategy],fmt(x.meanFee,4),fmt(x.meanImpact,4),x.relativeChanged+'회',x.terminalChanges+'회',x.breachChanged+'회',x.lostBoth+'회',x.gainedBoth+'회']);
  }
 }else add(root,'p','구간이 둘 미만이라 반복 성과 집계를 보류합니다.');
 const reserve=add(root,'div');reserve.id='arReserveCost';
 add(reserve,'h5','상승 구간에서 현금 비축의 기회비용');
 add(reserve,'p','장기보유 종가 평가액이 처음보다 높아진 구간을 전일 대비 하락 유무로 나눕니다. 일정 현금비율 전략이 시작 현금을 늘린 구간만 평균에 포함합니다.');
 add(reserve,'p','상승 포기액은 놓친 장기보유 이익입니다. 차액은 일정 현금비율 전략에서 장기보유를 뺀 금액으로 이후 재조정도 반영합니다.');
 for(const g of r.rising)add(reserve,'p',benchmarkLabel(g)+' '+g.count+'구간 · 비축 '+g.reserves+'구간 · '+(g.meanDelta===null?'2구간 미만 평균 보류':'평균 상승 포기액 '+fmt(g.meanForgone,4)+'원 · 평균 차액 비용 전 '+fmt(g.meanFreeDelta,4)+'원 / 비용 후 '+fmt(g.meanDelta,4)+'원'));
 for(const b of r.blocks){
  if(!b.rows.length){add(root,'p',b.base+' ~ '+b.target+' 제외 · '+b.reason);continue}
  const d=add(root,'details');add(d,'summary',b.base+' ~ '+b.end+' · 목표일 '+b.target);
  const fixed=b.rows.find(x=>x.strategy==='fixed-cash');
  add(d,'p','장기보유 기준 '+benchmarkLabel(b.benchmark)+' · 첫 하락 '+(b.benchmark.firstDecline??'없음')+' · 일정 현금비율의 초기 현금 차이 '+fmt(fixed.initialExtraCash,4)+'원 · 상승 포기액 '+fmt(fixed.forgoneGain,4)+'원');
  for(const x of b.rows){
   add(d,'p',labels[x.strategy]+' · 수익률 '+fmt(x.returnPct)+'% · 최대 낙폭 '+fmt(x.drawdownPct)+'% · 첫 초과 '+(x.firstBreach??'없음')+' · 장기보유 대비 '+fmt(x.delta,4)+'원'+(r.feePct>0?' · 비용 '+fmt(x.totalFee,4)+'원 · 평가액 감소 '+fmt(x.feeImpact,4)+'원 · 비용 제외 시 장기보유 대비 '+fmt(x.freeDelta,4)+'원 · 비용 제외 수익률 '+fmt(x.freeReturn)+'%':''));
   const t=x.terminal;
   if(t.fee>0)add(d,'p',labels[x.strategy]+' 마지막 조정 전후 평가액 '+fmt(t.before,4)+'원 → '+fmt(t.after,4)+'원 · 마지막 비용 '+fmt(t.fee,4)+'원 · 장기보유 대비 '+fmt(t.beforeDelta,4)+'원 → '+fmt(x.delta,4)+'원'+(t.changed?' · 우열 변화':''));
  }
 }
}

function renderPortfolioDecline(root,r){
 const d=r.decline;
 if(!d){add(root,'p','전체 자산의 관측 낙폭 없음');return}
 const box=add(root,'details');box.dataset.decline='true';
 add(box,'summary','전체 최대 낙폭 구간 · '+r.total.peak+' ~ '+r.total.trough+' · 순변화 '+fmt(d.change)+'원');
 add(box,'p','고점 '+fmt(d.opening)+'원 → 저점 '+fmt(d.bottom)+'원 · 손실 합계 '+fmt(d.losses)+'원 · 이익 합계 '+fmt(d.gains)+'원');
 add(box,'p','기여도는 원화 현금을 포함한 전체 고점 평가액 기준입니다. '+(r.rates?'가격 효과는 고점 환율 기준이며 저점 평가액에 환율 변화를 반영합니다.':'환율 고정 기준입니다. 종료일 환율 가정은 낙폭에 넣지 않습니다.'));
 add(box,'p','저점에서 회복에 필요한 상승률 '+fmt(d.requiredPct)+'% · '+(r.total.recovered?'첫 회복일 ':'미회복 · 마지막 관측일 ')+d.comparisonDate+'의 고점 대비 차액 '+fmt(d.gap)+'원');
 const t=table(box,['종목','분류','가격 손익 원','환율 효과 원','합계 원','기여도 %p','비교일 고점 대비 원']);
 for(const x of d.items)row(t,[x.symbol,x.name,fmt(x.price),fmt(x.fx),fmt(x.change),fmt(x.points,4),fmt(x.gap)]);
 add(box,'p','마지막 열은 전체 자산의 첫 회복일 또는 마지막 관측일에 각 종목을 전체 고점일과 비교한 차액입니다.');
 for(const g of d.groups)add(box,'p',g.name+' · 하락 구간 '+fmt(g.change)+'원 · 비교일 고점 대비 '+fmt(g.gap)+'원');
}

function renderFxDrawdowns(root,x){
 const box=add(root,'details');box.dataset.fxDrawdowns='true';
 add(box,'summary','최대 낙폭 · 환율 고정 '+fmt(x.fixed.mdd)+'% → 일별 환율 '+fmt(x.daily.mdd)+'%');
 const describe=(label,r)=>add(box,'p',label+' · '+(r.peak?r.peak+' ~ '+r.trough+' · '+(r.recovered?'첫 회복 '+r.recovered:'회복 미관측'):'낙폭 없음'));
 describe('환율 고정',x.fixed);describe('일별 환율',x.daily);
 if(!x.dailyWindow&&!x.fixedWindow)return;
 add(box,'p','최대 낙폭 차이 '+fmt(x.delta)+'%p · '+(x.same?'고점과 저점이 같습니다.':'두 경로의 최대 낙폭 구간이 달라 같은 날짜의 수익률도 함께 표시합니다.'));
 function show(label,a){
  if(a)add(box,'p',label+' · '+a.from+' ~ '+a.to+' 수익률 · 고정 '+fmt(a.fixedPct)+'% · 일별 '+fmt(a.dailyPct)+'% · 차이 '+fmt(a.delta)+'%p');
 }
 show(x.same?'공통 구간':'일별 환율 기준 구간',x.dailyWindow);
 if(!x.same)show('환율 고정 기준 구간',x.fixedWindow);
}
