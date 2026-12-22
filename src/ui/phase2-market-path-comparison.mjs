import {pairMarketPaths} from '../analysis/phase2-portfolio-paths.mjs';

const names={optimistic:'낙관',base:'기준',pessimistic:'비관',hold:'유지',initial:'초기 전액',staged:'분할'};
const fmt=(x,d=2)=>Number(x.toPrecision(15)).toLocaleString('ko-KR',{maximumFractionDigits:d});
const add=(parent,tag,text='')=>{
 const node=document.createElement(tag);
 node.textContent=text;
 parent.append(node);
 return node;
};
let market=null,paths=null,basis='',root;
const periods=new Map();

function clear(){
 periods.clear();
 basis='';
 root?.replaceChildren();
}
export function mountMarketPaths(){
 root=document.createElement('section');
 root.id='ppMarketPeriods';
 document.getElementById('ppOutput').after(root);
 const listen=(id,event,fn)=>document.getElementById(id)?.addEventListener(event,fn);
 for(const id of ['lsClear','ppClear'])listen(id,'click',clear);
 for(const id of ['lsTicker','lsDate','lsLevel','ppGrowth','ppDefensive','ppLeveraged','ppCash','ppFloor','ppGoal','ppLimit','ppBuy','ppFeePct']){
  for(const event of ['input','change'])listen(id,event,clear);
 }
 const removePeriod=()=>{
  if(periods.delete(Number(document.getElementById('lsHorizon').value)))render();
 };
 listen('ppPaths','input',removePeriod);
 for(const s of ['optimistic','base','pessimistic'])listen('ls-'+s+'-index','input',removePeriod);
}
export function setMarketResult(value){
 market=value;
 if(value)join();
}
export function setPathResult(value,input){
 paths=value?{value,input}:null;
 if(value)join();
}
function join(){
 if(!root||!market||!paths)return;
 const {value,input}=paths;
 if(['ticker','baseDate','months','targetDate'].some(k=>market[k]!==value[k]))return;
 const key=JSON.stringify([market.ticker,market.baseDate,market.indexLevel,input.assets,input.cash,input.reserveFloor,
  input.buyAsset,input.goalPct,input.lossLimitPct,value.feePct??null]);
 if(key!==basis)clear();
 basis=key;
 if(!market.rows.some(r=>r.indexReturnPct!==null)){
  periods.delete(value.months);
 }else{
  const result=pairMarketPaths(market,value);
  periods.set(result.months,{...result,plan:input.plan.join(' / ')});
 }
 render();
}
function render(){
 root.replaceChildren();
 if(!periods.size)return;
 const [ticker,date,,assets,cash,floor,buy,goal,limit,fee]=JSON.parse(basis);
 const total=cash+Object.values(assets).reduce((a,b)=>a+b,0);
 add(root,'h3','시장 가정과 자산 배분 전략 · '+periods.size+'개 기간');
 add(root,'p',ticker+' · '+date+' 기준 총액 '+fmt(total,0)+'원 · 현금 '+fmt(cash,0)+'원 · 최소 현금 '+fmt(floor,0)+'원');
 add(root,'p','매수 대상 '+({growth:'성장자산',defensive:'방어자산',leveraged:'레버리지 상품'})[buy]+
  ' · 목표 수익률 '+fmt(goal)+'% · 허용 낙폭 '+fmt(limit)+'% · '+(fee===null?'비용 미반영':'가상 매수비용 '+fmt(fee)+'%'));
 add(root,'p','같은 시작일의 누적 가정입니다. 지수 등락과 원화 자산 경로는 따로 입력하며 두 수익률의 차이를 성과로 계산하지 않습니다. 낙폭은 초기 매수비용과 입력 단계에서만 확인합니다.');
 for(const [m,record] of [...periods].sort(([a],[b])=>a-b)){
  const block=add(root,'details');
  block.open=m===Number(document.getElementById('lsHorizon').value);
  add(block,'summary',m+'개월 · '+record.targetDate+' · 단계별 투입 '+record.plan+'%');
  const wrap=add(block,'div');wrap.className='wave-scroll';
  const t=add(wrap,'table');
  const header=add(add(t,'thead'),'tr');
  for(const label of ['시장 가정','지수 등락','전략','원화 수익률','유지 대비 원','남은 현금 원','최대 낙폭','목표 달성','허용 낙폭 첫 초과'])add(header,'th',label);
  const body=add(t,'tbody');
  for(const x of record.rows){
   const tr=add(body,'tr');
   add(tr,'th',names[x.scenario]);
   const breach=x.breachMonth===null?'없음':x.breachMonth===0?'초기 매수':x.breachMonth+'개월';
   for(const v of [x.indexReturnPct===null?'미입력':fmt(x.indexReturnPct)+'%',names[x.strategy],fmt(x.returnPct)+'%',
    fmt(x.deltaWon,0),fmt(x.cash,0),fmt(x.drawdownPct)+'%',x.goalMet?'예':'아니오',breach])add(tr,'td',v);
  }
 }
 add(root,'p','기간별 마지막 계산만 이 화면에 남습니다. 실제 주문이나 투자 실적은 포함하지 않습니다.');
 const button=add(root,'button','시장·전략 비교만 지우기');button.type='button';button.onclick=clear;
}
