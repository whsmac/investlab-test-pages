import {compareCashDeployment} from '../analysis/phase2-cash-deployment.mjs';
const $=id=>document.getElementById(id);
const fmt=(n,d=2)=>n.toLocaleString('ko-KR',{maximumFractionDigits:d});
const el=(p,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;p.append(n);return n;};
function clearOutput(){$('cdResult').replaceChildren();$('cdResult').hidden=true;$('cdStatus').textContent='가상 조건을 입력하세요.';}
function input(p,min,max,label){const n=el(p,'input');n.type='number';n.min=String(min);n.max=String(max);n.step='any';n.setAttribute('aria-label',label);n.oninput=clearOutput;return n;}
const targetLabel=document.createElement('label');targetLabel.textContent='가상 목표 보유수량 (선택)';const target=input(targetLabel,0,1e20,'가상 목표 보유수량');target.id='cdTarget';$('cdPrice').closest('label').after(targetLabel);
function optional(id,text,max,after){
 const label=document.createElement('label');label.textContent=text;
 const field=input(label,0,max,text);field.id=id;after.after(label);return field;
}
const goal=optional('cdGoal','기간 수익 목표 % (선택)',10000,targetLabel);
const limit=optional('cdLimit','최대 낙폭 한도 % (선택)',100,goal.parentNode);
const readOptional=n=>n.validity.badInput?number(n):n.value.trim()===''?null:number(n);
function buttons(){const count=$('cdSteps').children.length;$('cdAdd').disabled=count>=12;$('cdRemove').disabled=count<=1;}
function addStep(){const root=$('cdSteps');if(root.children.length>=12)return;const i=root.children.length+1,tr=el(root,'tr');el(tr,'td',String(i));input(el(tr,'td'),-99.9,10000,i+'단계 최초 대비 가격 등락률');input(el(tr,'td'),0,100,i+'단계 최초 현금 투입 비율');buttons();clearOutput();}
function number(n){if(n.value.trim()===''||!n.validity.valid||!Number.isFinite(Number(n.value)))throw Error('모든 가정과 입력 범위를 확인하세요.');return Number(n.value);}
function reset(){for(const id of ['cdTotal','cdCash','cdPrice','cdTarget','cdGoal','cdLimit'])$(id).value='';$('cdSteps').replaceChildren();for(let i=0;i<3;i++)addStep();clearOutput();}
$('cdAdd').onclick=addStep;$('cdRemove').onclick=()=>{if($('cdSteps').children.length>1)$('cdSteps').lastElementChild.remove();buttons();clearOutput();};$('cdClear').onclick=reset;
for(const id of ['cdTotal','cdCash','cdPrice'])$(id).oninput=clearOutput;
$('cdRun').onclick=()=>{clearOutput();try{
 const steps=[...$('cdSteps').children].map(tr=>{const [a,b]=tr.querySelectorAll('input');return {returnFromStartPct:number(a),reservePct:number(b)};});
 const r=compareCashDeployment({total:number($('cdTotal')),cash:number($('cdCash')),initialPrice:number($('cdPrice')),steps,targetUnits:readOptional(target),goalPct:readOptional(goal),lossLimitPct:readOptional(limit)});
 const root=$('cdResult');el(root,'p','최종 평가액 '+fmt(r.finalValue,0)+'원 · 최초 현금 유지 '+fmt(r.controlValue,0)+'원 · 최초 전액투자 '+fmt(r.fullyInvestedValue,0)+'원');
 el(root,'p','최종 수량 '+fmt(r.finalUnits,6)+' (증가 '+fmt(r.unitChange,6)+') · 남은 현금 '+fmt(r.remainingCash,0)+'원 · 수익률 '+fmt(r.finalReturnPct)+'%');
 el(root,'p','입력 단계 기준 최대낙폭 '+fmt(r.maxDrawdownPct)+'% · 최초 현금 유지 '+fmt(r.controlMaxDrawdownPct)+'%');
 const objectives=el(root,'details');objectives.id='cdObjectives';
 el(objectives,'summary','수량·수익 목표와 낙폭 한도');
 el(objectives,'p','최초 전액투자는 시작부터 전액 매수한 가정입니다. 수량은 매수 직후, 수익률은 최초 총액 대비입니다. 낙폭은 시작부터 해당 입력 단계까지의 최대치입니다.');
 if(r.targetUnits===null||r.goalPct===null)el(objectives,'p','동시 충족을 보려면 목표 수량과 기간 수익 목표를 모두 입력하세요.');
 const mark=n=>n===null?'미도달':n===0?'시작':n+'단계';
 const verdict=v=>v===null?'미입력':v?'충족':'미충족';
 const names={'staged':'분할투입','cash-held':'최초 현금 유지','fully-invested':'최초 전액투자'};
 for(const x of r.objectives){
  const end=x.trace.at(-1);
  el(objectives,'h5',names[x.strategy]);
  el(objectives,'p','수량 첫 충족 '+(end.quantity===null?'미입력':mark(x.firstQuantity))+' · 수익 첫 충족 '+(end.gain===null?'미입력':mark(x.firstGain)));
  if(end.joint!==null)el(objectives,'p','수량·원금·수익 첫 동시 충족 '+mark(x.firstJoint)+' · 최종 '+verdict(end.joint)+(x.firstLost===null?'':' · 이후 첫 미충족 '+mark(x.firstLost)));
  el(objectives,'p','최종 원금 이상 '+(end.principal?'예':'아니오')+' · 최대 낙폭 '+fmt(end.worst,4)+'% · 한도 '+verdict(end.within)+(x.firstBreach===null?'':' · 첫 초과 '+mark(x.firstBreach)));
  if(end.qualified!==null)el(objectives,'p','낙폭 한도까지 첫 충족 '+mark(x.firstQualified)+' · 최종 '+verdict(end.qualified));
 }
 const recovery=el(root,'details');recovery.id='cdRecovery';
 el(recovery,'summary','최초 단가 회복 '+r.recoveries.length+'회 · 수량과 평가액');
 el(recovery,'p','최초 단가 아래로 내려갔다가 다시 그 이상이 된 첫 입력 단계만 셉니다. 이전 고점이나 계좌 원금 회복과는 다를 수 있습니다.');
 for(const x of r.recoveries){
  el(recovery,'h5',x.below+'단계 하락 → '+x.step+'단계 회복 · 단가 '+fmt(x.price,4)+'원');
  el(recovery,'p','매수 전 수량 '+fmt(x.priorUnits,6)+' · 해당 단계 추가 '+fmt(x.added,6)+' · 매수 후 수량 '+fmt(x.units,6)+' · 잔여 현금 '+fmt(x.cash,4)+'원 · 평가액 '+fmt(x.value,4)+'원');
  el(recovery,'p','최초 현금 유지 대비 수량 차이 '+fmt(x.unitsVsCash,6)+' · 평가액 차이 '+fmt(x.vsCash,4)+'원');
  el(recovery,'p','최초 전액투자 대비 수량 차이 '+fmt(x.unitsVsFull,6)+' · 평가액 차이 '+fmt(x.vsFull,4)+'원');
  if(x.lots.length){
   el(recovery,'p','최초 현금 유지 대비 누적 차액의 구성입니다. 회복 단계에서 산 수량의 평가손익은 0원입니다. 회복 시점 간 금액은 합산하지 않습니다.');
   for(const lot of x.lots)el(recovery,'p',lot.step+'단계 매수 '+fmt(lot.units,6)+' · 회복 시 평가손익 '+fmt(lot.profit,4)+'원');
  }
 }
 if(r.unrecoveredFrom!==null)el(recovery,'p',r.unrecoveredFrom+'단계부터 마지막 입력까지 최초 단가 미회복');
 else if(!r.recoveries.length)el(recovery,'p','최초 단가 아래로 하락한 단계가 없습니다.');
 const comparison=el(root,'details');comparison.id='cdQuantityComparison';el(comparison,'summary','전략별 최종 수량·평가액 비교');
 el(comparison,'p',r.recoveredInitialPrice?'마지막 가상 단가가 최초 단가 이상입니다.':'마지막 가상 단가가 최초 단가 미만입니다. 회복을 가정하지 않습니다.');
 const ct=el(comparison,'table'),ch=el(el(ct,'thead'),'tr'),cb=el(ct,'tbody');
 for(const x of ['가상 전략','최종 수량','남은 현금 원','평가액 원','수익률 %','현금 유지 대비 수량','전액투자 대비 수량','현금 유지 대비 평가액 원','전액투자 대비 평가액 원'])el(ch,'th',x);
 const labels={staged:'분할매수','cash-held':'최초 현금 유지','fully-invested':'최초 전액투자'};
 for(const x of r.comparisons){const row=el(cb,'tr');for(const v of [labels[x.strategy],fmt(x.units,6),fmt(x.remainingCash,0),fmt(x.value,0),fmt(x.returnPct),fmt(x.unitDifferenceVsCashHeld,6),fmt(x.unitDifferenceVsFullyInvested,6),fmt(x.valueDifferenceVsCashHeld,0),fmt(x.valueDifferenceVsFullyInvested,0)])el(row,'td',v);}
 el(comparison,'p','단일 가상 위험자산의 소수 수량을 허용합니다. 거래비용·세금·환율 미반영, 실제 보유수량이나 매매 권고 아님.');
 const table=el(root,'table'),head=el(el(table,'thead'),'tr');for(const h of ['단계','가상 단가','현금 투입액','보유수량','남은 현금','평가액','현금 유지 대비 차이'])el(head,'th',h);
 const body=el(table,'tbody');for(const x of r.rows){const tr=el(body,'tr');for(const v of [x.step,fmt(x.price),fmt(x.purchase,0),fmt(x.units,6),fmt(x.cash,0),fmt(x.value,0),fmt(x.difference,0)])el(tr,'td',String(v));}
 const capacity=el(root,'details');capacity.id='cdRemainingCapacity';el(capacity,'summary','단계별 남은 현금과 목표수량 검토');
 el(capacity,'p',r.targetUnits===null?'목표수량 미입력 · 남은 현금으로 현재 가상 단가에서 살 수 있는 최대 추가 수량만 비교합니다.':'가상 목표수량 '+fmt(r.targetUnits,6)+' · 각 단계의 매수 직후 상태에서 추가 가능 수량과 부족 자금을 계산합니다.');
 const scroll=el(capacity,'div');scroll.className='wave-scroll';const capTable=el(scroll,'table'),capHead=el(el(capTable,'thead'),'tr'),capBody=el(capTable,'tbody');for(const h of ['단계','가상 단가','매수 직후 수량','잔여 현금 원','추가 가능 수량',...(r.targetUnits===null?[]:['목표까지 남은 수량','필요 현금 원','부족 현금 원','목표 상태'])])el(capHead,'th',h);
 for(const x of r.rows){const row=el(capBody,'tr');row.dataset.cashCapacityStep=String(x.step);for(const v of [x.step,fmt(x.price,6),fmt(x.units,6),fmt(x.cash,0),fmt(x.maxAdditionalUnits,6),...(r.targetUnits===null?[]:[fmt(x.targetGap,6),fmt(x.targetCashNeeded,2),fmt(x.targetCashShortfall,2),x.targetMet?'달성':x.targetReachableAtStepPrice?'현재 단가에서 가능':'현재 현금 부족'])])el(row,'td',String(v));}
 el(capacity,'p','추가 하락 또는 회복에 따른 사용자 입력 단계만 계산합니다. 추가 가능 수량은 가상 현재 가격과 남은 현금의 단순 나눗셈이며 실제 매수·저점 식별·목표 달성 보장이나 추가 주문이 아닙니다.');
 root.hidden=false;$('cdStatus').textContent='사용자 입력 경로의 가상 비교 · 실제 전망 또는 계좌 변경 아님';
 }catch(e){$('cdStatus').textContent='계산 보류: '+e.message;}};
reset();
