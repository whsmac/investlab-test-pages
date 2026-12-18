import {compareAllocationStrategies,compareAllocationFeeSensitivity,compareAllocationFeePaths,describeMixedAllocation,describeCashReserveFormation,describeAllocationGoalFit,RISK_STATES} from '../analysis/phase2-allocation-strategies.mjs';
import {PATH_ASSETS,PATH_SCENARIOS,portfolioPathMonths} from '../analysis/phase2-portfolio-paths.mjs';
import {readPortfolioPathInputs} from './phase2-portfolio-paths-panel.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={hold:'장기보유','fixed-cash':'일정 현금비율','risk-cash':'위험 상태 연동','dip-staged':'하락 후 분할매수',mixed:'성장·방어 혼합',periodic:'정기 리밸런싱'},paths={optimistic:'낙관',base:'기준',pessimistic:'비관'},risk={low:'낮음',neutral:'중간',high:'높음',unknown:'미확인'},actions={hold:'유지','fixed-cash':'현금 조정','prior-risk':'이전 상태 적용','unknown-skip':'미확인 · 유지',rebalance:'재배분','prior-dip':'이전 하락 기준 충족','zero-price-skip':'가격 0 · 보류'};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:d}):'미확인';
const ids=['asFixed','asLow','asNeutral','asHigh','asDip1','asDip2','asGrowth','asDefensive','asLeveraged','asCash','asFeePct'];
const feeLabel=document.createElement('label');feeLabel.textContent='가상 매매비용률 % (선택 · 0~5)';const feeInput=add(feeLabel,'input');feeInput.id='asFeePct';feeInput.type='number';feeInput.min='0';feeInput.max='5';feeInput.step='any';$('asRun').before(feeLabel);
function number(id){const e=$(id);if(e.value.trim()===''||!e.validity.valid||!Number.isFinite(Number(e.value)))throw Error('전략 입력 범위를 확인하세요.');return Number(e.value);}
function clear(){$('asOutput').replaceChildren();$('asStatus').textContent='가상 전략 조건 입력 필요';}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const s of headers)add(h,'th',s);return add(t,'tbody');}
function row(b,a){const tr=add(b,'tr');for(const s of a)add(tr,'td',String(s));}
function states(){const root=$('asStates');root.replaceChildren();const m=portfolioPathMonths(Number($('lsHorizon').value));const body=table(root,['가상 경로','기준일 상태','경과 '+m[0]+'개월 상태','경과 '+m[1]+'개월 상태']);for(const k of PATH_SCENARIOS){const tr=add(body,'tr');add(tr,'td',paths[k]);for(let i=0;i<3;i++){const s=add(add(tr,'td'),'select');s.id='as-'+k+'-'+i;s.setAttribute('aria-label',paths[k]+' 이전 관측점 '+i+' 위험 상태 가정');for(const v of RISK_STATES){const o=add(s,'option',risk[v]);o.value=v;}s.value='unknown';}}clear();}
function reset(){for(const id of ids)$(id).value='';$('asEvery').value='1';states();}
function render(){clear();try{
 const input=readPortfolioPathInputs({usePlan:false});
 const config={fixedCashPct:number('asFixed'),riskCashPct:{low:number('asLow'),neutral:number('asNeutral'),high:number('asHigh')},riskStates:Object.fromEntries(PATH_SCENARIOS.map(k=>[k,[0,1,2].map(i=>$('as-'+k+'-'+i).value)])),dipThresholds:[number('asDip1'),number('asDip2')],mixWeights:{growth:number('asGrowth'),defensive:number('asDefensive'),leveraged:number('asLeveraged'),cash:number('asCash')},rebalanceEvery:Number($('asEvery').value)};
 const r=compareAllocationStrategies(input,config),root=$('asOutput');
 const fee=$('asFeePct').value.trim()===''?null:compareAllocationFeeSensitivity(input,config,{feePct:number('asFeePct'),consent:true});
 const net=fee?compareAllocationFeePaths(input,config,{feePct:fee.feePct,consent:true}):null;
 add(root,'p',r.ticker+' · '+r.baseDate+' → '+r.targetDate+' · 가상 초기 총액 '+fmt(r.total,0)+'원 · 최소 현금 '+fmt(r.reserveFloor,0)+'원');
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
 for(const sample of net?[r,net]:[r]){
  const x=describeAllocationGoalFit(sample),section=add(goal,'section');section.dataset.goalMode=x.transactionCostsIncluded?'cost':'gross';
  add(section,'h4',x.transactionCostsIncluded?'가상 비용 반영 ('+fmt(x.feePct,4)+'%)':'비용 차감 전');
  add(section,'p','투자기간 '+x.months+'개월 · 기간 전체 목표수익률 '+fmt(x.goalPct)+'% · 허용 관측낙폭 '+fmt(x.lossLimitPct)+'%');
  const matrix=table(section,['전략','낙관','기준','비관','동시 충족 경로 수','목표 충족 경로 수','낙폭 범위 경로 수','최대 목표 부족 %p','최대 낙폭 초과 %p']);
  for(const a of x.rows){const tr=add(matrix,'tr');tr.dataset.goalStrategy=a.strategy;add(tr,'td',labels[a.strategy]);for(const z of a.paths){const td=add(tr,'td');td.dataset.goalScenario=z.scenario;add(td,'strong',statusNames[z.status]);add(td,'p','수익률 '+fmt(z.finalReturnPct)+'% · 관측낙폭 '+fmt(z.observedDrawdownPct)+'%');add(td,'p','목표 부족 '+fmt(z.goalShortfallPct)+'%p · 낙폭 초과 '+fmt(z.lossExcessPct)+'%p');}for(const v of [a.bothCount+'/'+x.pathCount,a.goalCount+'/'+x.pathCount,a.lossWithinCount+'/'+x.pathCount,fmt(a.worstGoalShortfallPct),fmt(a.worstLossExcessPct)])add(tr,'td',v);}
 }
 add(goal,'p','입력한 가상 경로 3개 중 조건을 충족한 개수이며 실제 발생확률·미래 수익률·추천 전략이 아닙니다. 관측점 사이 낙폭은 계산하지 않았고 목표는 연환산하지 않은 입력 기간 전체 수익률입니다.');
 $('asStatus').textContent='6개 가상 전략 비교 · 실제 위험수준/계좌/주문 미연결 · 관측점 사이 낙폭 미확인';
 }catch(e){$('asStatus').textContent='계산 보류: '+e.message;}}
$('portfolioPaths').addEventListener('input',clear);$('portfolioPaths').addEventListener('change',clear);
for(const id of ['lsTicker','lsDate','lsHorizon']){$(id).addEventListener('input',clear);$(id).addEventListener('change',states);}
$('lsClear').addEventListener('click',reset);$('ppClear').addEventListener('click',reset);$('asClear').onclick=reset;$('asRun').onclick=render;reset();
