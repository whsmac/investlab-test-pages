import {researchIndexLabel} from './phase2-research-display.mjs';
import {pairMarketPaths,compareMarketStrategies,sharedPathMonths} from '../analysis/phase2-portfolio-paths.mjs';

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
  periods.set(result.months,{...result,ticker:input.ticker,baseDate:input.baseDate,scenarios:structuredClone(input.scenarios),plan:input.plan.join(' / ')});
 }
 render();
}
function marginText({points,scenarios}){
 const magnitude=Math.abs(points);
 const difference=magnitude<0.005?'0.005%p 미만':fmt(magnitude)+'%p';
 const label=points===0?'경계 일치':difference+(points>0?' 여유':' 부족');
 return label+' ('+scenarios.map(s=>names[s]).join('·')+')';
}
function renderPairs(block,record){
 const area=add(block,'section');
 area.dataset.marketPair=record.months;
 add(area,'h4','지수 가정을 입력한 경로만 비교');
 function selector(text,key){
  const select=add(add(area,'label',text),'select');
  for(const id of ['hold','initial','staged'])add(select,'option',names[id]).value=id;
  select.value=key;return select;
 }
 const left=selector('비교 전략 ',record.left??'staged'),right=selector(' 기준 전략 ',record.right??'hold');
 const swap=add(area,'button','두 전략 교환');swap.type='button';
 const out=add(area,'div');out.setAttribute('aria-live','polite');
 function draw(){
  record.left=left.value;record.right=right.value;
  out.replaceChildren();
  if(left.value===right.value){add(out,'p','서로 다른 전략을 선택하세요.');return;}
  const r=compareMarketStrategies(record,left.value,right.value);
  add(out,'p','비교 '+r.cases.length+'/3경로 · 지수 미입력 제외 '+(r.missing.map(k=>names[k]).join('·')||'없음'));
  if(!r.cases.length)return;
  add(out,'p','목표·낙폭 동시 충족 · '+names[left.value]+' '+r.selectedCount+'건 / '+names[right.value]+' '+r.referenceCount+'건');
  add(out,'p','두 전략 모두 충족 '+r.joint.both+'건 · '+names[left.value]+'만 '+r.joint.selectedOnly+'건 · '+names[right.value]+'만 '+r.joint.referenceOnly+'건 · 둘 다 미충족 '+r.joint.neither+'건');
  const reason=x=>{
   const goal=x.goalMet?'수익 목표 달성':'수익 목표 미달';
   const breach=x.breachMonth===0?'초기 매수':x.breachMonth+'개월';
   return goal+' · '+(x.breachMonth===null?'낙폭 한도 이내':'낙폭 한도 첫 초과 '+breach);
  };
  add(out,'p','비교 전략에서 기준 전략을 뺍니다. 낙폭 완화가 양수이면 비교 전략의 최대 낙폭이 작습니다.');
  for(const x of r.cases){
   const line=add(out,'p',names[x.scenario]+' (지수 '+fmt(x.indexReturnPct)+'%) · 평가액 차이 '+fmt(x.deltaWon,4)+'원 · 수익률 차이 '+fmt(x.returnGap,4)+'%p · 낙폭 완화 '+fmt(x.relief,4)+'%p · 현금 차이 '+fmt(x.cashGap,4)+'원 · 동시 충족 '+(x.selectedMet?'예':'아니오')+' / '+(x.referenceMet?'예':'아니오'));
   line.dataset.pairScenario=x.scenario;
   if(x.contributions.length){
    const byMonth=add(out,'details');
    byMonth.dataset.pairLots=x.scenario;
    add(byMonth,'summary',names[x.scenario]+' · 매수 시점별 최종 평가액 차이');
    add(byMonth,'p','각 시점의 매수분을 마지막 평가일까지 보유한 결과입니다. '+(record.feesIncluded?'가정 비용은 이미 차감했습니다.':'매매비용은 반영하지 않았습니다.'));
    for(const lot of x.contributions){
     const when=lot.month===0?'초기':lot.month+'개월';
     add(byMonth,'p',when+' 매수분 · 기여 차이 '+fmt(lot.net,4)+'원'+(lot.fee===null?'':' · 포함된 비용 차이 '+fmt(lot.fee,4)+'원'));
    }
   }else add(out,'p','두 전략 모두 추가 매수 없음');
   if(!x.selectedMet||!x.referenceMet){
    const detail=add(out,'div');
    detail.dataset.pairConditions=x.scenario;
    add(detail,'p',names[left.value]+' · '+reason(x.left));
    add(detail,'p',names[right.value]+' · '+reason(x.right));
   }
  }
 }
 left.onchange=right.onchange=draw;
 swap.onclick=()=>{const a=left.value;left.value=right.value;right.value=a;draw();};
 draw();
}
function render(){
 root.replaceChildren();
 if(!periods.size)return;
 const [ticker,date,,assets,cash,floor,buy,goal,limit,fee]=JSON.parse(basis);
 const total=cash+Object.values(assets).reduce((a,b)=>a+b,0);
 add(root,'h3','시장 가정과 자산 배분 전략 · '+periods.size+'개 기간');
 add(root,'p',researchIndexLabel(ticker)+' · '+date+' 기준 총액 '+fmt(total,0)+'원 · 현금 '+fmt(cash,0)+'원 · 최소 현금 '+fmt(floor,0)+'원');
 add(root,'p','매수 대상 '+({growth:'성장자산',defensive:'방어자산',leveraged:'레버리지 상품'})[buy]+
  ' · 목표 수익률 '+fmt(goal)+'% · 허용 낙폭 '+fmt(limit)+'% · '+(fee===null?'비용 미반영':'가상 매수비용 '+fmt(fee)+'%'));
 add(root,'p','같은 시작일의 누적 가정입니다. 지수 등락과 원화 자산 경로는 따로 입력하며 두 수익률의 차이를 성과로 계산하지 않습니다. 낙폭은 초기 매수비용과 입력 단계에서만 확인합니다.');
 for(const [m,record] of [...periods].sort(([a],[b])=>a-b)){
  const block=add(root,'details');
  block.open=m===Number(document.getElementById('lsHorizon').value);
  add(block,'summary',m+'개월 · '+record.targetDate+' · 단계별 투입 '+record.plan+'%');
  add(block,'p','세 자산 경로에서 여유가 가장 작은 경우를 기준으로 합니다. 목표와 낙폭은 각각 계산하며 충족 건수는 확률을 뜻하지 않습니다.');
  for(const x of record.margins){
   const group=add(block,'div');
   group.dataset.marginStrategy=x.strategy;
   add(group,'strong',names[x.strategy]+' · 목표와 낙폭 동시 충족 '+x.both+'/3');
   add(group,'p','수익 목표 기준 '+marginText(x.goal)+' · 허용 낙폭 기준 '+marginText(x.risk));
  }
  renderPairs(block,record);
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
 const common=sharedPathMonths(periods.values());
 if(common.length){
  const area=add(root,'section');area.id='ppCommonMonths';
  add(area,'h4','같은 경과 월의 자산 등락 가정');
  add(area,'p','같은 기준일에서 출발한 두 전망의 원화 누적 등락률을 비교합니다. 같은 시점의 값이 같아도 중간 경로와 매수 일정은 다를 수 있습니다.');
  const labels={growth:'성장',defensive:'방어',leveraged:'레버리지'};
  for(const x of common){
   const changed=x.cases.filter(c=>c.differences.length);
   add(area,'p',x.month+'개월 경과 · '+x.short+'개월 전망 → '+x.long+'개월 전망 · 가정 차이 '+changed.length+'/3경로');
   for(const c of changed){
    for(const d of c.differences){
     const gap=Math.abs(d.gap)<.0001?(d.gap>0?'증가':'감소')+' 0.0001%p 미만':fmt(d.gap,4)+'%p';
     add(area,'p',names[c.scenario]+' · '+labels[d.asset]+' '+fmt(d.before,4)+'% → '+fmt(d.after,4)+'% ('+gap+')');
    }
   }
  }
 }
 add(root,'p','기간별 마지막 계산만 이 화면에 남습니다. 실제 주문이나 투자 실적은 포함하지 않습니다.');
 const button=add(root,'button','시장·전략 비교만 지우기');button.type='button';button.onclick=clear;
}
