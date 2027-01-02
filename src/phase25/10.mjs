import {periodLabel} from '../analysis/forecast-periods.mjs';
import {inputSummary} from './public-inputs.mjs';
import {releaseRisk,fundReplay,replayText,holdingStress} from './release-risk.mjs';
import {watchModel} from './model-window.mjs';
import {connectBalances} from './holdings.mjs';
import {forecast,models,focusModel,candidates} from '../analysis/phase25-market-forecast.mjs';
import {portfolioRowsFor} from '../market/load-published-portfolio-history.mjs';
import {ruleKey as key,checkTrade,stagePlan} from './trade-alerts.mjs';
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
 for(const {day,buy,pct,stage} of actions){
  const price=prices[day];
  if(!(price>0&&pct>0&&pct<=100))continue;
  const qty=buy?cash*pct/100/(price*(1+fee)):shares*pct/100;
  if(!qty)continue;
  cash+=qty*price*(buy?-(1+fee):1-fee);
  shares+=buy?qty:-qty;
  trades.push({day,buy,qty,...(stage?{stage}:{}),cashRatio:100*cash/(cash+shares*price)});
 }
 return {trades,active:(cash+shares*prices.at(-1))*endFx-initial*fx,
  hold:(initial+passive*(prices.at(-1)-prices[0]))*endFx-initial*fx};
}
function planPoint(path,fee){
 const buy=path.at(-1)>path[0]*(1+fee/100);
 const entry=(buy?Math.min:Math.max)(...path.slice(0,-1));
 return {buy,day:path.indexOf(entry)};
}
const types={drop:'등록 종가 대비 하락률(%)',price:'지정가(USD)',index:'나스닥100 수준'};

export async function render(root,market){
 let model=market?.model??focusModel;
 const symbol=select(root,'종목',{TQQQ:'TQQQ',QLD:'QLD'});
 if(sessionStorage.getItem('phase25.tradeSymbol')==='QLD')symbol.value='QLD';
 symbol.addEventListener('change',()=>sessionStorage.setItem('phase25.tradeSymbol',symbol.value));
 const graph=el(root,'section'),info=el(root,'div');
 graph.className='strategy-chart';info.className='strategy-result';
 const form=el(fold(root,'포트폴리오 입력 및 비용 가정 · 제안'),'form');
 const fields=['보유 수량','배정 현금(USD)','편도 수수료(%)','연 비용(%)','만기 USD/KRW','계획 비중(%)'].map((s,i)=>input(form,s,'number',[0,0,.1,1,'',25][i]));
 fields[2].max=fields[3].max=99;fields[4].min=.01;fields[5].max=100;fields[5].min=.01;
 el(form,'button','다시 계산');
 el(root,'h2','단계별 매매 규칙');
 const mode=select(graph.parentNode,'계획 보기',{model:'모델 제안',rules:'내 단계별 규칙 적용 · 추정'});
 graph.before(mode.parentElement);
 mode.onchange=update;
 const rules=JSON.parse(localStorage.getItem(key)||'[]');
 const hits=el(root,'div');
 const list=el(root,'div');
 const add=el(root,'form');add.className='rule-fields';
 const type=select(add,'조건',types),op=select(add,'도달 방향',{below:'이하',above:'이상'});

 const limit=input(add,'조건값','number');limit.min=.0001;
 type.onchange=()=>{
  op.disabled=type.value==='drop';
  if(op.disabled)limit.max=100;else limit.removeAttribute('max');
 };
 type.onchange();
 const action=select(add,'행동',{buy:'남은 현금으로 매수',sell:'보유 수량에서 매도'});
 const pct=input(add,'비중(%)','number',25);pct.defaultValue=pct.value;pct.max=100;pct.min=.01;
 const save=el(add,'button','단계 추가');save.disabled=true;
 let editing=null;
 const cancel=el(add,'button','수정 취소');cancel.type='button';cancel.hidden=true;
 function endEdit(){editing=null;cancel.hidden=true;save.textContent='단계 추가';add.reset();type.onchange();}
 cancel.onclick=endEdit;
 symbol.addEventListener('change',endEdit);
 el(root,'p','게시 종가로 판정합니다. 제안 · 조건이 있으면 08 화면을 보는 동안 시간마다 다시 확인합니다. 자동 주문과 외부 발송은 없습니다.');
 el(root,'a','실행 여부 확인 · 실시간 투자전략 추적 →').href='investment-strategy-tracker.html';
 const ndx=market?.indices.get('NDX'),last=ndx?.at(-1);
 const data=market?.fx;
 // The conversion quote may have been published after the index close.
 const fx=data?.rows.findLast(r=>r.date<=last?.date);
 const cache=new Map();
 function projectionFor(id){
  const key=id+'@'+market.horizon;
  if(!cache.has(key))cache.set(key,forecast(ndx,id,market.items,false,market.horizon));
  return cache.get(key);
 }
 if(market)market.onSelection=()=>{if(editing)endEdit();model=market.model;update();};
 if(fx)fields[4].value=fx.close;
 function update(){
  graph.replaceChildren();info.replaceChildren();list.replaceChildren();
  const ticker=symbol.value;
  const prices=portfolioRowsFor(data?.portfolioPrices,ticker);
  const quote=prices?.at(-1);
  const ready=!!last&&quote?.date===last.date;
  save.disabled=!ready;
  hits.replaceChildren();
  const other=rules.filter(r=>r.symbol!==ticker&&checkTrade(r,data,last));
  for(const r of other){
   const link=el(el(hits,'p'),'a',r.symbol+' · '+models[r.model]+' 조건 도달 →');
   link.href='phase25.html?'+new URLSearchParams({model:r.model,symbol:r.symbol})+'#10';
  }
  const selected=rules.filter(r=>r.symbol===ticker&&r.model===model);
  // Archived rules keep their original model and never enter the v3 plan.
  function renderRule(parent,rule,i){
   const row=el(parent,'article');
   const hit=checkTrade(rule,data,last),valid=hit!==null;
   const badge=el(row,'b',(i+1)+'단계 · '+(rule.paused?'일시정지':valid?(hit?'행동 요청 · 조건 도달 · '+last.date:'대기'):'시세·분할 확인 필요'));
   if(hit)badge.setAttribute('role','alert');
   el(row,'p',rule.date+' · '+types[rule.type]+' '+rule.limit+(rule.type==='drop'?'% 이상':rule.above?' 이상':' 이하')+' → '+(rule.buy?'현금 매수 ':'보유분 매도 ')+rule.pct+'%');
   el(row,'button',rule.paused?'재개':'일시정지').onclick=()=>{rule.paused=!rule.paused;persist();};
   el(row,'button','수정').onclick=()=>{
    editing=rule;type.value=rule.type;type.onchange();op.value=rule.above?'above':'below';
    limit.value=rule.limit;action.value=rule.buy?'buy':'sell';pct.value=rule.pct;
    cancel.hidden=false;save.textContent=(i+1)+'단계 수정 저장 · 기준일 유지';limit.focus();
   };
   el(row,'button','삭제').onclick=()=>{if(editing===rule)endEdit();rules.splice(rules.indexOf(rule),1);persist();};
  }
  selected.forEach((rule,i)=>renderRule(list,rule,i));
  const archived=new Map();
  for(const rule of rules){
   if(rule.symbol!==ticker||rule.model===model)continue;
   if(!archived.has(rule.model))archived.set(rule.model,[]);
   archived.get(rule.model).push(rule);
  }
  for(const [id,group] of archived){
   const panel=fold(list,models[id]+' · 기존 규칙 '+group.length+'개');
   panel.open=group.some(rule=>checkTrade(rule,data,last));
   group.forEach((rule,i)=>renderRule(panel,rule,i));
  }
  if(!last)return el(graph,'p','나스닥100 종가 확인 대기');
  const levels=(ready?ticker+' $'+fmt(quote.close)+' · ':'')+'NDX '+fmt(last.close);
  el(fold(info,levels+' · 보고'), 'small',last.date+' · Yahoo Finance 보고 · '+levels);
  if(!ready)el(info,'p',ticker+' · 나스닥100과 같은 날의 종가 확인 대기');
  // Editing position sizes does not change the public index inputs.
  const projection=projectionFor(model);
  const {actual,estimates,coverage}=projection;
  const summary=inputSummary(market,projection);
  if(summary)el(info,'small',summary);
  if(!estimates.length)return el(graph,'p',coverage?.hold??'전망 자료 부족');
  const historical=actual.map(r=>r.close),future=[last.close,...estimates.map(r=>r.close)];
  const marks=[];
  const detail=el(graph,'div');
  plot(detail,{'NDX 실제':historical,'전망(추정)':[...Array(actual.length-1),...future]},
   [...actual.map(r=>r.date),...estimates.map(r=>'+'+r.session+'거래일')],marks,{reference:actual.length-1});
  if(!ready)return;
  const replay=fundReplay(releaseRisk(coverage?.events,last.date,last.close),coverage?.events,prices,ticker);
  if(replay){
   const panel=fold(info,'제안 v104 · '+ticker+' 발표일 실제 변동 비교');
   for(const line of replayText(replay))el(panel,'p',line);
  }
  if(!Number.isFinite(fx?.close)||fx.close<=0||!Number.isFinite(Date.parse(fx.date))||fx.date>last.date||Math.abs(Date.parse(fx.date)-Date.parse(last.date))>7*86400000)return el(info,'p','환율 확인 대기');
  const estimateRate=fold(info,'원화 환산 USD/KRW '+fmt(fx.close)+' · 보고');
  el(estimateRate,'p',fx.date+' '+fx.source+' 보고 · 원화 환산 USD/KRW '+fmt(fx.close));
  const rate=coverage?.used.find(r=>r.id==='usdkrw');
  if(Number.isFinite(rate?.fields?.[0])&&(rate.date!==fx.date||rate.source!==fx.source))
   el(estimateRate,'small','모델 입력 환율 · '+rate.date+' '+rate.source+' '+(rate.estimated?'추정':'보고')+' · '+fmt(rate.fields[0]));
  if(!form.checkValidity())return;
  const [shares,cash,fee,annual,endFx,weight]=fields.map(f=>f.valueAsNumber);
  const stress=holdingStress(replay,quote,shares,cash);
  if(stress){
   const panel=fold(info,'제안 v105 · 현재 보유분의 하루 손익 가정');
   el(panel,'small',last.date+' 보고 종가 기준 · 각 표본의 최저 등락률이 한 번 더 나타난다고 가정합니다. 배정 현금은 유지하고 환율·매매는 제외합니다. 최대 손실 예측이 아닙니다.');
   stress.forEach((v,i)=>el(panel,'p',(i?'비교일 ':'발표 대응일 ')+v.date+' 재현 · 추정 손익 '+fmt(v.usd)+' USD · 현금 포함 '+fmt(v.pct)+'%'));
  }
  const path=leveraged(future,quote.close,ticker==='TQQQ'?3:2,annual/100);
  const estimate=fold(info,ticker+' 추정 $'+fmt(path.at(-1)));
  estimate.className='strategy-estimate';
  el(estimate,'p','일별 복리, 연 비용 252거래일 배분');
  if(mode.value==='model'){
   const compare=el(info,'div');compare.className='plan-comparison';
   el(compare,'h2',periodLabel(market.horizon)+' · '+ticker+' 대응 가정');
   for(const id of candidates){
    const f=projectionFor(id);
    const button=el(compare,'button',models[id]);
    button.type='button';button.setAttribute('aria-pressed',String(id===model));
    button.onclick=()=>market.choose(id,market.horizon);
    if(!f.estimates.length){el(button,'span','보류');continue;}
    const values=leveraged([last.close,...f.estimates.map(p=>p.close)],quote.close,ticker==='TQQQ'?3:2,annual/100);
    const {buy,day}=planPoint(values,fee);
    const action=shares||cash?((buy?cash:shares)?(buy?'매수':'매도'):'유지'):(buy?'매수 가정':'매도 가정');
    el(button,'span',action==='유지'?action:('+'+day+'거래일 '+action));
    el(button,'span','$'+fmt(values.at(-1)));
   }
   el(compare,'small','거래일 기준 · 오른쪽은 만기 추정가 · 보유분과 현금 입력 전에는 조건만 비교합니다.');
  }
  if(!shares&&!cash){
   const open=el(info,'button','보유 수량 또는 현금을 입력하면 계획과 손익을 계산합니다.');
   open.type='button';open.className='strategy-input-link';
   open.onclick=()=>{form.parentElement.open=true;fields[0].focus();fields[0].select();};
   return;
  }
  if(mode.value==='rules'){
   if(!selected.some(r=>!r.paused))return el(info,'p','현재 모델과 종목의 활성 규칙이 없습니다.');
   if(selected.some(r=>checkTrade(r,data,last)===null))return el(info,'p','등록일 시세 또는 주식 분할 확인 전 단계 계산을 보류합니다.');
   const actions=stagePlan(selected,path,future);
   const plan=simulate(path,cash,shares,fee/100,fx.close,endFx,actions);
   el(info,'h2','단계별 실행 가정 · 추정');
   el(info,'small','기준 종가부터 최초 도달 시 한 번씩, 같은 날은 등록 순서로 계산합니다. 실제 체결이나 주문은 없습니다.');
   if(!actions.length)el(info,'p','전망 기간에 도달하는 조건이 없습니다.');
   for(const a of actions){
    const trade=plan.trades.find(t=>t.stage===a.stage);
    const when=a.day?'+'+a.day+'거래일':'기준일';
    el(info,'p',a.stage+'단계 · '+when+' · $'+fmt(path[a.day])+' · '+(trade?
     (a.buy?'매수 ':'매도 ')+a.pct+'% · '+fmt(trade.qty)+'주 · 이후 현금 '+fmt(trade.cashRatio)+'%':'가용 현금 또는 보유분 부족'));
   }
   for(const day of new Set(plan.trades.map(t=>t.day)))marks.push([actual.length-1+day,plan.trades.filter(t=>t.day===day).map(t=>t.stage).join('/')+'단계']);
   el(info,'p','추정 손익 · 실행 '+fmt(plan.active)+'원 / 미실행 '+fmt(plan.hold)+'원').className='strategy-profit';
   return;
  }
  const {buy,day}=planPoint(path,fee);
  const plan=simulate(path,cash,shares,fee/100,fx.close,endFx,[{day,buy,pct:weight}]);
  el(info,'h2',models[model]+' · '+periodLabel(market.horizon)+' 대응 계획 · 제안');
  for(const t of plan.trades){
   marks.push([actual.length-1+t.day,buy?'매수':'매도']);
   el(info,'p','+'+t.day+'거래일 · '+(buy?'현금':'보유분')+' '+weight+'% '+(buy?'매수':'매도')+' · '+fmt(t.qty)+'주 · 이후 현금 '+fmt(t.cashRatio)+'%');
  }
  if(!plan.trades.length)el(info,'p','사용 가능한 현금 또는 보유분이 없어 유지');
  el(info,'p','추정 손익 · 실행 '+fmt(plan.active)+'원 / 미실행 '+fmt(plan.hold)+'원').className='strategy-profit';
  el(fold(info,'계산 가정'),'p','만기 전망이 수수료를 반영한 기준가보다 높으면 만기 전 예상 최저점에 매수, 그 외에는 최고점에 매도합니다. 소수점 거래 가정이며 비중·비용·환율은 입력값입니다.');
 }
 function persist(){localStorage.setItem(key,JSON.stringify(rules));update();}
 add.onsubmit=e=>{
  e.preventDefault();
  if(type.value==='drop'&&+limit.value>100)return limit.focus();
  if(save.disabled)return;
  const change={type:type.value,above:op.value==='above',limit:+limit.value,buy:action.value==='buy',pct:+pct.value};
  if(editing)Object.assign(editing,change);
  else rules.push({symbol:symbol.value,model,date:last.date,base:portfolioRowsFor(data.portfolioPrices,symbol.value).at(-1).close,...change});
  endEdit();
  persist();
 };
 form.oninput=update;
 form.onsubmit=e=>{e.preventDefault();update();};
 connectBalances(form,symbol,fields,last?.date,update);update();
 watchModel(model,update);
}
