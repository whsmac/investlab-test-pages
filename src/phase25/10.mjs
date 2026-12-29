import {forecast,proposal} from '../analysis/phase25-market-forecast.mjs';
import {loadExistingFx,portfolioRowsFor} from '../market/load-published-portfolio-history.mjs';
import {phase15PublishedReadOrigin} from '../market/phase15-model.mjs';
import {el,select,input,plot,fmt,fold} from './ui.mjs';

export function leveraged(index,start,multiple,annual){
 const path=[start];
 for(let i=1;i<index.length;i++){
  const factor=1+multiple*(index[i]/index[i-1]-1)-annual/252;
  path.push(path.at(-1)*Math.max(0,factor));
 }
 return path;
}
export function simulate(prices,cash,shares,fee,fx,endFx,actions){
 const initial=cash+shares*prices[0];
 const passive=shares;
 const trades=[];
 for(const {day,buy,pct} of actions){
  const price=prices[day];
  if(!(price>0&&pct>0&&pct<=100))continue;
  const qty=buy?cash*pct/100/(price*(1+fee)):shares*pct/100;
  if(!qty)continue;
  cash+=qty*price*(buy?-(1+fee):1-fee);
  shares+=buy?qty:-qty;
  trades.push({day,buy,qty,cashRatio:100*cash/(cash+shares*price)});
 }
 return {trades,active:(cash+shares*prices.at(-1))*endFx-initial*fx,
  hold:(initial+passive*(prices.at(-1)-prices[0]))*endFx-initial*fx};
}
export function reached(rule,price,index){
 if(rule.type==='drop')return price<=rule.base*(1-rule.limit/100);
 const v=rule.type==='index'?index:price;
 return rule.above?v>=rule.limit:v<=rule.limit;
}
const types={drop:'등록 종가 대비 하락률(%)',price:'지정가(USD)',index:'나스닥100 수준'};
const key='investlab.25.rules.v1';
export async function render(root,market){
 const model=select(root,'예측 모델',{median:proposal.name+' · 제안'});
 const symbol=select(root,'종목',{TQQQ:'TQQQ',QLD:'QLD'});
 const graph=el(root,'section'),info=el(root,'div');
 const form=el(fold(root,'포트폴리오 입력 및 비용 가정 · 제안'),'form');
 const fields=['보유 수량','배정 현금(USD)','편도 수수료(%)','연 비용(%)','만기 USD/KRW','계획 비중(%)'].map((s,i)=>input(form,s,'number',[0,0,.1,1,'',25][i]));
 fields[2].max=fields[3].max=99;fields[4].min=.01;fields[5].max=100;fields[5].min=.01;
 el(form,'button','다시 계산');
 el(root,'h2','단계별 매매 규칙');
 const rules=JSON.parse(localStorage.getItem(key)||'[]');
 const list=el(root,'div');
 const add=el(root,'form');
 const type=select(add,'조건',types),op=select(add,'도달 방향',{below:'이하',above:'이상'});
 type.onchange=()=>op.disabled=type.value==='drop';type.onchange();
 const limit=input(add,'조건값','number');limit.min=.0001;
 const action=select(add,'행동',{buy:'남은 현금으로 매수',sell:'보유 수량에서 매도'});
 const pct=input(add,'비중(%)','number',25);pct.max=100;pct.min=.01;
 const save=el(add,'button','단계 추가');save.disabled=true;
 el(root,'p','이 브라우저에서 화면을 열거나 새로고침할 때 게시 종가로 판정합니다. 자동 주문과 외부 발송은 없습니다.');
 el(root,'a','실행 여부 확인 · 실시간 투자전략 추적 →').href='investment-strategy-tracker.html';
 const ndx=market?.indices.get('NDX'),last=ndx?.at(-1);
 const data=await loadExistingFx({origin:phase15PublishedReadOrigin(new URL('market-trends.html',location.href).href)}).catch(()=>null);
 const fx=data?.rows.at(-1);
 if(fx)fields[4].value=fx.close;
 function update(){
  graph.replaceChildren();info.replaceChildren();list.replaceChildren();
  const ticker=symbol.value;
  const prices=portfolioRowsFor(data?.portfolioPrices,ticker);
  const quote=prices?.at(-1);
  const ready=!!last&&quote?.date===last.date;
  save.disabled=!ready;
  const selected=rules.filter(r=>r.symbol===ticker&&r.model===model.value);
  for(const rule of selected){
   const row=el(list,'article');
   const valid=ready&&quote.date>=rule.date&&prices.filter(v=>v.date>=rule.date).every(v=>v.splitFactor===1);
   const hit=valid&&reached(rule,quote.close,last.close);
   const badge=el(row,'b',valid?(hit?'조건 도달 · '+last.date:'대기'):'시세·분할 확인 필요');
   if(hit)badge.setAttribute('role','alert');
   el(row,'p',rule.date+' · '+types[rule.type]+' '+rule.limit+(rule.type==='drop'?'% 이상':rule.above?' 이상':' 이하')+' → '+(rule.buy?'현금 매수 ':'보유분 매도 ')+rule.pct+'%');
   el(row,'button','삭제').onclick=()=>{rules.splice(rules.indexOf(rule),1);persist();};
  }
  if(!ready)return el(graph,'p','나스닥100과 같은 날의 종가 확인 대기');
  el(info,'small',last.date+' · Yahoo Finance 보고 · '+ticker+' $'+fmt(quote.close)+' · NDX '+fmt(last.close));
  const {actual,estimates}=forecast(ndx);
  if(!estimates.length)return el(graph,'p','전망 자료 부족');
  const historical=actual.map(r=>r.close),future=[last.close,...estimates.map(r=>r.close)];
  const marks=[];
  const detail=el(graph,'div');
  plot(detail,{'NDX 실제':historical,'전망(추정)':[...Array(actual.length-1),...future]},
   [...actual.map(r=>r.date),...estimates.map(r=>'+'+r.session+'일')],marks);
  if(!fx||Math.abs(Date.parse(fx.date)-Date.parse(last.date))>7*86400000)return el(info,'p','환율 확인 대기');
  el(info,'p',fx.date+' '+fx.source+' 보고 · USD/KRW '+fmt(fx.close));
  if(!form.checkValidity())return;
  const [shares,cash,fee,annual,endFx,weight]=fields.map(f=>f.valueAsNumber);
  const path=leveraged(future,quote.close,ticker==='TQQQ'?3:2,annual/100);
  el(info,'p',ticker+' 추정 $'+fmt(path.at(-1))+' · 일별 복리, 연 비용 252거래일 배분');
  if(!shares&&!cash)return el(info,'p','보유 수량 또는 현금을 입력하면 계획과 손익을 계산합니다.');
  const buy=path.at(-1)>path[0]*(1+fee/100);
  const entry=(buy?Math.min:Math.max)(...path.slice(0,-1));
  const day=path.indexOf(entry);
  const plan=simulate(path,cash,shares,fee/100,fx.close,endFx,[{day,buy,pct:weight}]);
  el(info,'h2','대응 계획 · 제안');
  for(const t of plan.trades){
   marks.push([actual.length-1+t.day,buy?'매수':'매도']);
   el(info,'p','+'+t.day+'거래일 · '+(buy?'현금':'보유분')+' '+weight+'% '+(buy?'매수':'매도')+' · '+fmt(t.qty)+'주 · 이후 현금 '+fmt(t.cashRatio)+'%');
  }
  if(!plan.trades.length)el(info,'p','사용 가능한 현금 또는 보유분이 없어 유지');
  el(info,'p','추정 손익 · 실행 '+fmt(plan.active)+'원 / 미실행 '+fmt(plan.hold)+'원');
  el(fold(info,'계산 가정'),'p','만기 전망이 수수료를 반영한 기준가보다 높으면 만기 전 예상 최저점에 매수, 그 외에는 최고점에 매도합니다. 소수점 거래 가정이며 비중·비용·환율은 입력값입니다.');
 }
 function persist(){localStorage.setItem(key,JSON.stringify(rules));update();}
 add.onsubmit=e=>{
  e.preventDefault();
  if(type.value==='drop'&&+limit.value>100)return limit.focus();
  rules.push({symbol:symbol.value,model:model.value,date:last.date,base:portfolioRowsFor(data.portfolioPrices,symbol.value).at(-1).close,
   type:type.value,above:op.value==='above',limit:+limit.value,buy:action.value==='buy',pct:+pct.value});
  persist();
 };
 form.onsubmit=e=>{e.preventDefault();update();};
 symbol.onchange=()=>{fields[0].value=fields[1].value=0;update();};update();
}
