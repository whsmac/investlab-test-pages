import {compareCashRebound} from '../analysis/phase2-cash-rebound-compare.mjs';
const add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const root=add(document.getElementById('longScenario'),'details');root.id='lsCashRebound';
add(root,'summary','현금 비축 · 하락 후 매수 · 회복 비교');
add(root,'p','동일한 가상 자산의 전략 A(기존)와 B(변경)를 비교합니다. 개인 계좌를 불러오거나 실제 매매하지 않습니다.');
const grid=add(root,'div');grid.className='cash-rebound-inputs';
const fields=[['total','최초 전체 자산 (원)',1,1e15,100000000],['initialPrice','최초 가상 단가 (원)',0.01,1e9,1000000],['cashPctA','전략 A 현금 비중 (%)',0,100,10],['cashPctB','전략 B 현금 비중 (%)',0,100,25],['declinePct','가격 하락폭 (%, 양수)',0.1,99.9,30],['recoveryPct','하락 시점 대비 회복률 (%)',0,10000,50],['reservePct','하락 시 최초 현금 투입 비율 (%)',0,100,100],['alternateRisePct','하락 없는 대안 상승률 (%)',0,10000,30]];
const inputs={};
for(const [k,label,min,max] of fields){const l=add(grid,'label',label),n=add(l,'input');n.id='cr-'+k;n.type='number';n.min=String(min);n.max=String(max);n.step='any';inputs[k]=n;}
const actions=add(root,'div');actions.className='cash-rebound-actions';
const button=(id,label)=>{const n=add(actions,'button',label);n.id=id;n.type='button';return n;};
const example=button('crExample','설명용 예시 입력'),run=button('crRun','가상 비교 계산'),clear=button('crClear','입력 지우기');
const status=add(root,'p','가상 조건을 입력하세요.');status.id='crStatus';status.setAttribute('role','status');
const output=add(root,'div');output.id='crOutput';output.hidden=true;
const fmt=(n,d=2)=>n.toLocaleString('ko-KR',{maximumFractionDigits:d});
function invalidate(){output.replaceChildren();output.hidden=true;status.textContent='가상 조건을 입력하고 계산하세요.';}
for(const n of Object.values(inputs))n.oninput=invalidate;
example.onclick=()=>{for(const [k,,,,v] of fields)inputs[k].value=String(v);invalidate();};
clear.onclick=()=>{for(const n of Object.values(inputs))n.value='';invalidate();};
const metrics=[['현금비중','cashPct','%',2],['초기 현금','initialCash','원',0],['초기 보유수량','initialUnits','',6],['하락 시 평가액 (매수 전)','fallValue','원',0],['하락 시 현금 투입','purchasedCash','원',0],['추가 매수 수량','purchasedUnits','',6],['회복기 최종 보유수량','finalUnits','',6],['최초 전액투자 100단위 환산','normalizedFinalUnits','',2],['회복기 남은 현금','finalCash','원',0],['회복 후 평가액','recoveryValue','원',0],['회복 후 손익','recoveryProfit','원',0],['회복 후 수익률','recoveryReturnPct','%',2],['하락 없이 상승 시 평가액','noDeclineValue','원',0],['하락 없이 상승 시 손익','noDeclineProfit','원',0]];
run.onclick=()=>{invalidate();try{
 const params={};for(const [k,n] of Object.entries(inputs)){if(n.value.trim()===''||!n.validity.valid||!Number.isFinite(Number(n.value)))throw Error('모든 가정과 입력 범위를 확인하세요.');params[k]=Number(n.value);}
 const r=compareCashRebound(params);
 add(output,'p','가상 단가: '+fmt(r.initialPrice,6)+'원 → '+fmt(r.fallPrice,6)+'원 → '+fmt(r.recoveryPrice,6)+'원 (최초 대비 '+fmt(r.recoveryFromStartPct)+'%)');
 const table=add(output,'table'),h=add(add(table,'thead'),'tr');for(const x of ['비교 항목','전략 A','전략 B'])add(h,'th',x);
 const body=add(table,'tbody');for(const [label,key,unit,decimals] of metrics){const row=add(body,'tr');row.dataset.cashReboundMetric=key;const th=add(row,'th',label);th.scope='row';for(const x of r.strategies)add(row,'td',fmt(x[key],decimals)+unit);}
 const dif=add(output,'p','회복 후 평가액 B − A: '+fmt(r.recoveryValueDifferenceBMinusA,0)+'원 · 보유수량 B − A: '+fmt(r.unitDifferenceBMinusA,6));dif.id='crRecoveryDifference';
 const cost=add(output,'p','하락 없는 상승에서 A − B: '+fmt(r.noDeclineOpportunityCostBvsA,0)+'원 (양수면 B의 기회비용, 음수면 B의 상대 이익).');cost.id='crOpportunityCost';
 add(output,'p','최초 전액투자 100단위 환산 수량은 최초 전체 자산을 전액 투자했을 때의 수량을 100으로 놓은 상대 수량입니다. 실제 보유주식 수량과 다릅니다.');
 add(output,'p','지정된 하락 시점에 현금을 투입한다는 가정이며 실제 저점 식별을 보장하지 않습니다. 소수 수량 허용, 세금·수수료·이자·환율 제외. 현금비중 추천, 실제 전망 또는 실제 전략의 우월성 입증이 아닙니다.');
 output.hidden=false;status.textContent='입력한 가상 경로의 비교 결과';
 }catch(e){status.textContent='계산 보류: '+e.message;}};
