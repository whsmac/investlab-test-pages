import {researchIndexLabel} from './phase2-research-display.mjs';
import {mountMarketPaths,setPathResult} from './phase2-market-path-comparison.mjs';
import {comparePortfolioPaths,PATH_ASSETS,PATH_SCENARIOS,portfolioPathMonths} from '../analysis/phase2-portfolio-paths.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const assets={growth:'성장자산',defensive:'방어자산',leveraged:'레버리지 상품'},scenarios={optimistic:'낙관',base:'기준',pessimistic:'비관'},strategies={hold:'현재 구성 유지',initial:'초기 매수 가능액 전액투입',staged:'분할투입'};
const fmt=(v,d=2)=>v.toLocaleString('ko-KR',{maximumFractionDigits:d});
const fields=['ppGrowth','ppDefensive','ppLeveraged','ppCash','ppFloor','ppGoal','ppLimit','ppBuy','ppFeePct'];
function invalidate(){setPathResult(null);$('ppOutput').replaceChildren();$('ppStatus').textContent='가상 경로와 자산 조건 입력 필요';}
function num(id){const n=typeof id==='string'?$(id):id;if(n.value.trim()===''||!n.validity.valid||!Number.isFinite(Number(n.value)))throw Error('모든 입력값과 범위를 확인하세요.');return Number(n.value);}
function input(parent,id,min,max,label){const n=add(parent,'input');n.id=id;n.type='number';n.min=String(min);n.max=String(max);n.step='any';n.setAttribute('aria-label',label);n.oninput=invalidate;return n;}
function table(root,headers){const wrap=add(root,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');}
function renderFields(){const root=$('ppPaths');root.replaceChildren();const offsets=portfolioPathMonths(Number($('lsHorizon').value));
 const b=table(root,['경과 월','초기 매수 가능액 투입 %']);for(const [i,m] of offsets.entries()){const row=add(b,'tr');add(row,'td',m+'개월');input(add(row,'td'),'ppPlan'+i,0,100,m+'개월 현금 투입 비율');}
 for(const k of PATH_SCENARIOS){const det=add(root,'details');det.open=k==='base';add(det,'summary',scenarios[k]+' 경로 입력');const body=table(det,['경과 월',...PATH_ASSETS.map(a=>assets[a]+' 등락률 %')]);for(const [i,m] of offsets.entries()){const row=add(body,'tr');add(row,'td',m+'개월');for(const a of PATH_ASSETS)input(add(row,'td'),'pp-'+k+'-'+i+'-'+a,-100,10000,scenarios[k]+' '+m+'개월 '+assets[a]+' 누적 등락률');}}
 invalidate();}
export function readPortfolioPathInputs({usePlan=true}={}){return {ticker:$('lsTicker').value,baseDate:$('lsDate').value,months:Number($('lsHorizon').value),assets:Object.fromEntries(PATH_ASSETS.map((k,i)=>[k,num(fields[i])])),cash:num('ppCash'),reserveFloor:num('ppFloor'),goalPct:num('ppGoal'),lossLimitPct:num('ppLimit'),buyAsset:$('ppBuy').value,plan:usePlan?[0,1,2].map(i=>num('ppPlan'+i)):[0,0,0],scenarios:Object.fromEntries(PATH_SCENARIOS.map(k=>[k,[0,1,2].map(i=>Object.fromEntries(PATH_ASSETS.map(a=>[a,num('pp-'+k+'-'+i+'-'+a)])))]))};}
function renderPurchases(root,result){
 const details=add(root,'details');
 details.id='ppPurchases';
 add(details,'summary','매수 시점별 손익과 목표·낙폭 확인');
 add(details,'p','기존 자산은 똑같이 보유하고 현금 이자는 0으로 가정합니다. 각 매수분의 마지막 평가액에서 매수 원금과 입력한 비용을 빼면 유지 대비 차액이 됩니다. 마지막 단계 매수분은 가격 변화 없이 비용만 반영됩니다.');
 add(details,'p','단위는 원입니다. 합계는 반올림 전 금액으로 계산합니다. 낙폭은 입력한 단계에서만 확인합니다.');
 for(const scenario of result.results){
  add(details,'h4',scenarios[scenario.scenario]+' 경로');
  for(const s of scenario.strategies){
   if(s.strategy==='hold')continue;
   const group=add(details,'article');
   group.dataset.purchasePath=scenario.scenario+'-'+s.strategy;
   const status=s.goalMet?(s.lossLimitExceeded?'목표 달성 · 허용 낙폭 초과':'목표 달성 · 낙폭 범위 이내'):
    (s.lossLimitExceeded?'목표 미달 · 허용 낙폭 초과':'목표 미달 · 낙폭 범위 이내');
   add(group,'strong',strategies[s.strategy]+' · '+status);
   if(!s.lots.length){add(group,'p','추가 투입 없음 · 유지 대비 0원');continue;}
   const body=table(group,['매수 시점','매수 원금','가상 비용','최종 평가액','유지 대비 차액']);
   for(const lot of s.lots){
    const row=add(body,'tr');
    for(const v of [lot.month===0?'시작일':lot.month+'개월',fmt(lot.purchase),lot.fee===null?'미반영':fmt(lot.fee),fmt(lot.terminal),fmt(lot.delta)])add(row,'td',v);
   }
   add(group,'p','유지 대비 합계 '+fmt(s.differenceVsHold)+'원 · 마지막 남은 현금 '+fmt(s.remainingCash)+'원');
  }
 }
}
function render(){invalidate();try{
 const input=readPortfolioPathInputs();const fee=$('ppFeePct').value.trim()===''?undefined:num('ppFeePct');const r=comparePortfolioPaths({...input,feePct:fee});
 const root=$('ppOutput');add(root,'p','같은 기간의 중장기 지수 등락 가정을 계산하면 아래에 시장과 전략을 함께 표시합니다.');add(root,'p',researchIndexLabel(r.ticker)+' · '+r.baseDate+' → '+r.targetDate+' · 가상 총액 '+fmt(r.total,0)+'원 · 초기 매수 가능액 '+fmt(r.deployable,0)+'원 · 최소 현금 '+fmt(r.reserveFloor,0)+'원'+(r.transactionCostsIncluded?' · 가상 매매비용 '+fmt(r.feePct)+'%':' · 매매비용 미반영'));
 const body=table(root,['경로','전략','최종 평가액 원','수익률 %','입력단계 MDD %','남은 현금 원','추가 매수 가능액 원','유지 대비 원','목표 충족','허용낙폭 초과',...(r.transactionCostsIncluded?['최초 매수 원','최초 비용 원','전체 비용 원']:[])]);
 for(const s of r.results){for(const x of s.strategies){const row=add(body,'tr');for(const v of [scenarios[s.scenario],strategies[x.strategy],fmt(x.finalValue,0),fmt(x.finalReturnPct),fmt(x.maxDrawdownPct),fmt(x.remainingCash,0),fmt(x.availableToBuy,0),fmt(x.differenceVsHold,0),x.goalMet?'예':'아니오',x.lossLimitExceeded?'예':'아니오',...(r.transactionCostsIncluded?[fmt(x.initialPurchase,2),fmt(x.initialFee,2),fmt(x.totalFee,2)]:[])])add(row,'td',v);}}
 for(const s of r.results){const d=add(root,'details');add(d,'summary',scenarios[s.scenario]+' 단계별 비교');const b=table(d,['경과 월','전략','성장 원','방어 원','레버리지 원','현금 원','투입 원','평가액 원','수익률 %','고점대비 %','추가매수 가능 원',...(r.transactionCostsIncluded?['단계 비용 원','누적 비용 원']:[])]);for(let i=0;i<3;i++)for(const x of s.strategies){const w=x.rows[i],row=add(b,'tr');for(const v of [w.month,strategies[x.strategy],...PATH_ASSETS.map(a=>fmt(w.values[a],0)),fmt(w.cash,0),fmt(w.purchase,0),fmt(w.value,0),fmt(w.returnPct),fmt(w.drawdownPct),fmt(w.availableToBuy,0),...(r.transactionCostsIncluded?[fmt(w.fee,2),fmt(w.cumulativeFee,2)]:[])])add(row,'td',String(v));}}
 renderPurchases(root,r);
 setPathResult(r,input);
 $('ppStatus').textContent='사용자 입력 가상 경로 계산 · 실제 전망/계좌/주문 아님 · 단계 사이 낙폭 미확인';
 }catch(e){$('ppStatus').textContent='계산 보류: '+e.message;}}
function reset(){for(const id of fields)if($(id).tagName==='INPUT')$(id).value='';$('ppBuy').value='growth';renderFields();}
for(const id of fields)$(id).addEventListener('input',invalidate);
for(const id of ['lsTicker','lsHorizon','lsDate'])$(id).addEventListener('change',renderFields);
for(const id of ['lsTicker','lsHorizon','lsDate'])$(id).addEventListener('input',invalidate);
$('lsClear').addEventListener('click',reset);$('ppClear').onclick=reset;$('ppRun').onclick=render;reset();

mountMarketPaths();

import {positionTotals} from '../analysis/phase2-portfolio-valuation.mjs';
const positionFields={growth:'ppGrowth',defensive:'ppDefensive',leveraged:'ppLeveraged',cash:'ppCash'};
const positionText=$('ppPositionText'),positionStatus=$('ppPositionStatus');
let linkedDate=null;
function setPositions(values){
 for(const [group,id] of Object.entries(positionFields)){
  $(id).value=values?.[group]??'';
  $(id).readOnly=!!values;
 }
 linkedDate=values?$('lsDate').value:null;
 $('ppGrowth').dispatchEvent(new Event('input',{bubbles:true}));
}
const expectedTotal=$('ppExpectedTotal'),preview=$('ppPositionPreview');
import {readPositionTransfer} from '../analysis/phase2-position-transfer.mjs';
const transfer=$('ppTransfer'),applyPositions=$('ppApplyPositions');
let transferVersion=0;
function cancelTransfer(){
 transferVersion++;
 applyPositions.disabled=false;
 transfer.value='';
}
transfer.onchange=async()=>{
 const file=transfer.files[0];
 if(!file)return;
 const version=++transferVersion,date=$('lsDate').value;
 transfer.value='';
 applyPositions.disabled=true;
 try{
  if(file.size>512)throw Error('자산군 합계 파일 크기 초과');
  const text=await file.text();
  if(version!==transferVersion||date!==$('lsDate').value)return;
  const {draft,expected}=readPositionTransfer(text,date);
  applyPositions.disabled=false;
  positionText.value=draft;
  expectedTotal.value=expected;
  positionStatus.textContent='자산군 합계 파일을 읽었습니다. 기존 계산 금액은 적용 전까지 유지됩니다.';
  previewDraft();
 }catch(error){
  if(version===transferVersion)positionStatus.textContent='적용 보류 · '+error.message+' 기존 입력과 연결액 유지 · 파일을 다시 선택하거나 직접 입력을 수정하세요.';
 }
};
for(const node of [positionText,expectedTotal,$('lsDate')])node.addEventListener('input',cancelTransfer);
$('lsDate').addEventListener('change',cancelTransfer);
function clearPositionDraft(){
 cancelTransfer();
 positionText.value='';
 expectedTotal.value='';
 preview.replaceChildren();
}
function readDraft(){
 return positionTotals(positionText.value,$('lsDate').value,expectedTotal.value);
}
function previewDraft(){
 if(positionStatus.textContent.startsWith('적용 보류'))positionStatus.textContent=linkedDate?linkedDate+' · 기존 연결 금액 유지':'';
 preview.replaceChildren();
 if(!positionText.value.trim()&&!expectedTotal.value.trim())return;
 add(preview,'p','새 입력은 아직 계산에 반영되지 않았습니다.');
 try{
  const {totals,total,count}=readDraft();
  add(preview,'p',count+'건 · '+fmt(total,0)+'원 · '+(expectedTotal.value.trim()?'입력 합계 일치':'합계 대조 생략'));
  const names={growth:'성장',defensive:'방어',leveraged:'레버리지',cash:'현금'};
  for(const [key,value] of Object.entries(totals)){
   const delta=linkedDate?value-Number($(positionFields[key]).value):null;
   add(preview,'p',names[key]+' '+fmt(value,0)+'원 ('+fmt(value/total*100)+'%)'+
    (delta===null?'':' · 현재 연결액 대비 '+(delta>0?'+':'')+fmt(delta,0)+'원'));
  }
 }catch(e){add(preview,'p','적용 보류 · '+e.message);}
}
for(const input of [positionText,expectedTotal])input.addEventListener('input',previewDraft);
$('ppDiscardDraft').onclick=()=>{
 clearPositionDraft();
 positionStatus.textContent=linkedDate?linkedDate+' · 기존 연결 금액 유지':'새 입력을 지웠습니다.';
};
function forgetPositions(){
 clearPositionDraft();
 if(linkedDate)setPositions(null);
 positionStatus.textContent='';
}
$('ppApplyPositions').onclick=()=>{
 try{
  const {totals,total,count}=readDraft();
  const checked=!!expectedTotal.value.trim();
  setPositions(totals);
  clearPositionDraft();
  positionStatus.textContent=linkedDate+' · 직접 입력 '+count+'건 · 합계 '+fmt(total,0)+'원 · '+(checked?'입력 합계 일치':'합계 대조 생략')+' · 원장 미변경 · 금액을 수정하려면 연결을 지우세요.';
 }catch(e){
  positionStatus.textContent='적용 보류 · '+e.message+' 기존 금액 유지';
 }
};
$('ppForgetPositions').onclick=forgetPositions;
for(const id of ['ppClear','lsClear'])$(id).addEventListener('click',forgetPositions);
for(const type of ['input','change'])$('lsDate').addEventListener(type,()=>{
 if(linkedDate&&linkedDate!==$('lsDate').value){
  forgetPositions();
  positionStatus.textContent='기준일이 달라져 연결 금액을 지웠습니다.';
 }else previewDraft();
});
