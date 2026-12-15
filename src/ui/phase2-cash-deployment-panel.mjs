import {compareCashDeployment} from '../analysis/phase2-cash-deployment.mjs';
const $=id=>document.getElementById(id);
const fmt=(n,d=2)=>n.toLocaleString('ko-KR',{maximumFractionDigits:d});
const el=(p,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;p.append(n);return n;};
function clearOutput(){$('cdResult').replaceChildren();$('cdResult').hidden=true;$('cdStatus').textContent='가상 조건을 입력하세요.';}
function input(p,min,max,label){const n=el(p,'input');n.type='number';n.min=String(min);n.max=String(max);n.step='any';n.setAttribute('aria-label',label);n.oninput=clearOutput;return n;}
function buttons(){const count=$('cdSteps').children.length;$('cdAdd').disabled=count>=12;$('cdRemove').disabled=count<=1;}
function addStep(){const root=$('cdSteps');if(root.children.length>=12)return;const i=root.children.length+1,tr=el(root,'tr');el(tr,'td',String(i));input(el(tr,'td'),-99.9,10000,i+'단계 최초 대비 가격 등락률');input(el(tr,'td'),0,100,i+'단계 최초 현금 투입 비율');buttons();clearOutput();}
function number(n){if(n.value.trim()===''||!n.validity.valid||!Number.isFinite(Number(n.value)))throw Error('모든 가정과 입력 범위를 확인하세요.');return Number(n.value);}
function reset(){for(const id of ['cdTotal','cdCash','cdPrice'])$(id).value='';$('cdSteps').replaceChildren();for(let i=0;i<3;i++)addStep();clearOutput();}
$('cdAdd').onclick=addStep;$('cdRemove').onclick=()=>{if($('cdSteps').children.length>1)$('cdSteps').lastElementChild.remove();buttons();clearOutput();};$('cdClear').onclick=reset;
for(const id of ['cdTotal','cdCash','cdPrice'])$(id).oninput=clearOutput;
$('cdRun').onclick=()=>{clearOutput();try{
 const steps=[...$('cdSteps').children].map(tr=>{const [a,b]=tr.querySelectorAll('input');return {returnFromStartPct:number(a),reservePct:number(b)};});
 const r=compareCashDeployment({total:number($('cdTotal')),cash:number($('cdCash')),initialPrice:number($('cdPrice')),steps});
 const root=$('cdResult');el(root,'p','최종 평가액 '+fmt(r.finalValue,0)+'원 · 최초 현금 유지 '+fmt(r.controlValue,0)+'원 · 최초 전액투자 '+fmt(r.fullyInvestedValue,0)+'원');
 el(root,'p','최종 수량 '+fmt(r.finalUnits,6)+' (증가 '+fmt(r.unitChange,6)+') · 남은 현금 '+fmt(r.remainingCash,0)+'원 · 수익률 '+fmt(r.finalReturnPct)+'%');
 el(root,'p','입력 단계 기준 최대낙폭 '+fmt(r.maxDrawdownPct)+'% · 최초 현금 유지 '+fmt(r.controlMaxDrawdownPct)+'%');
 const comparison=el(root,'details');comparison.id='cdQuantityComparison';el(comparison,'summary','전략별 최종 수량·평가액 비교');
 el(comparison,'p',r.recoveredInitialPrice?'마지막 가상 단가가 최초 단가 이상입니다.':'마지막 가상 단가가 최초 단가 미만입니다. 회복을 가정하지 않습니다.');
 const ct=el(comparison,'table'),ch=el(el(ct,'thead'),'tr'),cb=el(ct,'tbody');
 for(const x of ['가상 전략','최종 수량','남은 현금 원','평가액 원','수익률 %','현금 유지 대비 수량','전액투자 대비 수량','현금 유지 대비 평가액 원','전액투자 대비 평가액 원'])el(ch,'th',x);
 const labels={staged:'분할매수','cash-held':'최초 현금 유지','fully-invested':'최초 전액투자'};
 for(const x of r.comparisons){const row=el(cb,'tr');for(const v of [labels[x.strategy],fmt(x.units,6),fmt(x.remainingCash,0),fmt(x.value,0),fmt(x.returnPct),fmt(x.unitDifferenceVsCashHeld,6),fmt(x.unitDifferenceVsFullyInvested,6),fmt(x.valueDifferenceVsCashHeld,0),fmt(x.valueDifferenceVsFullyInvested,0)])el(row,'td',v);}
 el(comparison,'p','단일 가상 위험자산의 소수 수량을 허용합니다. 거래비용·세금·환율 미반영, 실제 보유수량이나 매매 권고 아님.');
 const table=el(root,'table'),head=el(el(table,'thead'),'tr');for(const h of ['단계','가상 단가','현금 투입액','보유수량','남은 현금','평가액','현금 유지 대비 차이'])el(head,'th',h);
 const body=el(table,'tbody');for(const x of r.rows){const tr=el(body,'tr');for(const v of [x.step,fmt(x.price),fmt(x.purchase,0),fmt(x.units,6),fmt(x.cash,0),fmt(x.value,0),fmt(x.difference,0)])el(tr,'td',String(v));}
 root.hidden=false;$('cdStatus').textContent='사용자 입력 경로의 가상 비교 · 실제 전망 또는 계좌 변경 아님';
 }catch(e){$('cdStatus').textContent='계산 보류: '+e.message;}};
reset();
