import {compareAllocationStrategies,compareAllocationFeeSensitivity,RISK_STATES} from '../analysis/phase2-allocation-strategies.mjs';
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
 add(root,'p',r.ticker+' · '+r.baseDate+' → '+r.targetDate+' · 가상 초기 총액 '+fmt(r.total,0)+'원 · 최소 현금 '+fmt(r.reserveFloor,0)+'원');
 const b=table(root,['경로','전략','최종 평가액 원','수익률 %','관측 MDD %','최종 현금 원','최종 현금 %','유지 대비 원','최초 매매액 원','이후 매매액 원','총 매매액 원','목표 충족','허용낙폭 초과']);
 for(const p of r.results)for(const s of p.strategies)row(b,[paths[p.scenario],labels[s.strategy],fmt(s.finalValue,0),fmt(s.finalReturnPct),fmt(s.maxDrawdownPct),fmt(s.remainingCash,0),fmt(s.rows.at(-1).cashPct),fmt(s.differenceVsHold,0),fmt(s.initialTurnover,0),fmt(s.subsequentTurnover,0),fmt(s.totalTurnover,0),s.goalMet?'예':'아니오',s.lossLimitExceeded?'예':'아니오']);
 for(const p of r.results){const d=add(root,'details');add(d,'summary',paths[p.scenario]+' 단계별 전략 상세');const t=table(d,['경과 월','전략','평가액 원','현금 원','가용 현금 원','현금 부족 원','관측 고점 대비 %','가상 매매액 원','행동','이전 위험 가정','이전 하락폭 %']);for(let i=0;i<3;i++)for(const s of p.strategies){const x=s.rows[i];row(t,[x.month,labels[s.strategy],fmt(x.value,0),fmt(x.cash,0),fmt(x.availableToBuy,0),fmt(x.floorShortfall,0),fmt(x.drawdownPct),fmt(x.turnover,0),actions[x.action],x.signal===null?'—':risk[x.signal],s.strategy==='dip-staged'?fmt(x.priorDrawdownPct):'—']);}}
 add(root,'p','매매액은 위험자산 매수액과 매도액의 합계입니다. 최초 재배분과 이후 거래를 구분하며 수수료·세금·슬리피지는 차감하지 않습니다.');
 if(fee){const d=add(root,'details');d.id='asFeeSensitivity';add(d,'summary','가상 비용 차감 민감도 · '+fmt(fee.feePct,4)+'%');add(d,'p','기존 매매 경로를 그대로 두고 비용만 최종 평가액에서 차감한 단순 비교입니다. 비용 반영 재투자·현금잔고·낙폭은 계산하지 않습니다.');const t=table(d,['경로','전략','최초 비용 원','이후 비용 원','총 비용 원','비용 차감 산술값 원','차감 수익률 %','유지 대비 원','부족액 원']);for(const p of fee.results)for(const x of p.strategies)row(t,[paths[p.scenario],labels[x.strategy],fmt(x.initialFee,2),fmt(x.laterFee,2),fmt(x.estimatedFee,2),fmt(x.terminalAfterFee,2),fmt(x.terminalReturnPct),fmt(x.differenceVsHold,2),fmt(x.terminalFundingShortfall,2)]);add(d,'p','실제 수수료·세금 미확인. 음수 산술값은 비용 부족을 뜻하며 실제 부채나 주문이 아닙니다.');}
 $('asStatus').textContent='6개 가상 전략 비교 · 실제 위험수준/계좌/주문 미연결 · 관측점 사이 낙폭 미확인';
 }catch(e){$('asStatus').textContent='계산 보류: '+e.message;}}
$('portfolioPaths').addEventListener('input',clear);$('portfolioPaths').addEventListener('change',clear);
for(const id of ['lsTicker','lsDate','lsHorizon']){$(id).addEventListener('input',clear);$(id).addEventListener('change',states);}
$('lsClear').addEventListener('click',reset);$('ppClear').addEventListener('click',reset);$('asClear').onclick=reset;$('asRun').onclick=render;reset();
