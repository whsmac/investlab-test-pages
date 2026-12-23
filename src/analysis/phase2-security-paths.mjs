// Local hypothetical security paths and declared valuation history; no ledger or market API.
import {scenarioTargetDate,LONG_HORIZONS} from './phase2-long-scenarios.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&parseResearchInstant(x+'T00:00:00Z')!==null;
const amt=x=>Number.isFinite(x)&&x>=0&&x<=1e15;
const pos=x=>Number.isFinite(x)&&x>0&&x<=1e9;
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,40}$/.test(x);
const pct=(a,b)=>100*(a/b-1);
export const SECURITY_PATH_FORMAT='INVESTLAB_SECURITY_PATH_LOCAL_V1';
export const SECURITY_SCENARIOS=Object.freeze(['optimistic','base','pessimistic']);
export function reviewValuationHistory(rows,{baseDate}={}){
 req(day(baseDate)&&baseDate>='2000-01-01'&&Array.isArray(rows)&&rows.length<=4000,'과거 평가자료 조건 오류');
 let prev=null,net=0,gain=0;
 const result=rows.map(x=>{
  req(exact(x,['date','valueKrw','externalNetFlowKrw'])&&day(x.date)&&x.date>='2000-01-01'&&x.date<=baseDate&&amt(x.valueKrw)&&(!prev||x.date>prev.date),'과거 평가일/평가액 오류');
  req(prev?Number.isFinite(x.externalNetFlowKrw)&&Math.abs(x.externalNetFlowKrw)<=1e15:x.externalNetFlowKrw===null,'최초 입출금은 null, 이후 순외부입출금 입력 필요');
  const flow=prev?x.externalNetFlowKrw:null,change=prev?x.valueKrw-prev.valueKrw:null,profit=prev?change-flow:null;
  if(prev){net+=flow;gain+=profit;}
  prev=x;return {...x,changeKrw:change,investmentChangeKrw:profit,cumulativeNetFlowKrw:net,cumulativeInvestmentChangeKrw:gain};
 });
 const intervalCount=Math.max(0,rows.length-1),first=rows[0]??null,last=rows.at(-1)??null;
 return {rows:result,intervalCount,firstDate:first?.date??null,lastDate:last?.date??null,initialValueKrw:first?.valueKrw??null,lastValueKrw:last?.valueKrw??null,valuationChangeKrw:intervalCount?last.valueKrw-first.valueKrw:null,netFlowKrw:intervalCount?net:null,investmentChangeKrw:intervalCount?gain:null,returnPct:null,flowTimingVerified:false,sourceVerified:false};
}
export function reviewSecurityPaths(p,{consent=false,baseDate,ticker,months}={}){
 req(consent===true&&exact(p,['format','ticker','baseDate','months','fxKrwPerUsd','cashKrw','cashUsd','instruments','scenarios','history'])&&p.format===SECURITY_PATH_FORMAT&&['NDX','SPX'].includes(ticker)&&p.ticker===ticker&&day(baseDate)&&p.baseDate===baseDate&&LONG_HORIZONS.includes(months)&&p.months===months,'자료 형식·이용조건·지수·기준일·기간 확인');
 const targetDate=scenarioTargetDate(baseDate,months);
 req(pos(p.fxKrwPerUsd)&&amt(p.cashKrw)&&amt(p.cashUsd)&&Array.isArray(p.instruments)&&p.instruments.length>=1&&p.instruments.length<=20,'초기 가상 자산 조건 오류');
 const ids=new Set();
 for(const a of p.instruments){req(exact(a,['id','currency','quantity','price','mode','leverage'])&&token(a.id)&&!ids.has(a.id)&&['KRW','USD'].includes(a.currency)&&amt(a.quantity)&&pos(a.price)&&(['direct','daily-reset-ideal'].includes(a.mode)),'종목 입력 오류');req(a.mode==='direct'?a.leverage===null:[-3,-2,-1,2,3].includes(a.leverage),'레버리지 배수 조건 오류');ids.add(a.id);}
 const keys=[...ids],fx0=p.fxKrwPerUsd,initialCash=p.cashKrw+p.cashUsd*fx0,initialValues=p.instruments.map(a=>a.quantity*a.price*(a.currency==='USD'?fx0:1)),initial=initialCash+initialValues.reduce((s,v)=>s+v,0);
 req(Number.isFinite(initial)&&initial>0&&initial<=1e15,'초기 평가액 범위 오류');
 req(exact(p.scenarios,SECURITY_SCENARIOS),'세 가지 경로 필요');
 const opening={date:baseDate,valueKrw:initial,cashKrw:initialCash,fxKrwPerUsd:fx0,
  instruments:p.instruments.map((a,i)=>({...a,valueKrw:initialValues[i]}))};
 let dates=null;
 const scenarios=SECURITY_SCENARIOS.map(name=>{
  const s=p.scenarios[name];req(Array.isArray(s)&&s.length>=1&&s.length<=1100,'경로 길이 오류');
  const ds=s.map(x=>x?.date);if(dates===null)dates=ds;else req(ds.length===dates.length&&ds.every((d,i)=>d===dates[i]),'세 경로 관측일 일치 필요');
  let prior=baseDate,peak=initial,mdd=0,prices=p.instruments.map(a=>a.price);
  const rows=s.map(x=>{
   req(exact(x,['date','fxKrwPerUsd','returnsPct'])&&day(x.date)&&x.date>prior&&x.date<=targetDate&&pos(x.fxKrwPerUsd)&&exact(x.returnsPct,keys),'관측일·환율·종목 경로 오류');
   if(p.instruments.some(a=>a.mode==='daily-reset-ideal'))req(Date.parse(x.date)-Date.parse(prior)<=7*86400000,'이상적 재설정 경로의 7일 초과 자료 공백');
   prior=x.date;let priceEffect=0,fxEffect=p.cashUsd*(x.fxKrwPerUsd-fx0);
   const instruments=p.instruments.map((a,i)=>{
    const raw=x.returnsPct[a.id];req(Number.isFinite(raw)&&raw>=-100&&raw<=1000,'입력 수익률 범위 오류');
    // Direct: actual instrument assumed step return. Ideal reset: assumed underlying single-session return; no fees/tracking.
    const factor=a.mode==='direct'?1+raw/100:Math.max(0,1+a.leverage*raw/100);
    prices[i]*=factor;const rate=a.currency==='USD'?x.fxKrwPerUsd:1,startRate=a.currency==='USD'?fx0:1;
    const value=a.quantity*prices[i]*rate,pe=a.quantity*(prices[i]-a.price)*startRate,fe=a.quantity*prices[i]*(rate-startRate);
    req([prices[i],value,pe,fe].every(Number.isFinite)&&value<=1e18,'경로 계산 범위 초과');
    priceEffect+=pe;fxEffect+=fe;return {id:a.id,currency:a.currency,mode:a.mode,quantity:a.quantity,price:prices[i],valueKrw:value,priceEffectKrw:pe,fxEffectKrw:fe};
   });
   const cashKrw=p.cashKrw+p.cashUsd*x.fxKrwPerUsd,value=cashKrw+instruments.reduce((s,a)=>s+a.valueKrw,0);
   req(Number.isFinite(value)&&value<=1e18,'전체 경로 범위 초과');
   peak=Math.max(peak,value);const dd=pct(value,peak);mdd=Math.min(mdd,dd);
   return {date:x.date,valueKrw:value,cashKrw,krwCash:p.cashKrw,usdCash:p.cashUsd,fxKrwPerUsd:x.fxKrwPerUsd,priceEffectKrw:priceEffect,fxEffectKrw:fxEffect,returnPct:pct(value,initial),drawdownPct:dd,instruments};
  });
  const finalImpact=impact(opening,rows.at(-1));
  const drawdown=worstInterval(opening,rows);
  return {name,rows,finalImpact,drawdown,final:rows.at(-1),maxDrawdownPct:mdd,targetDateMatched:rows.at(-1).date===targetDate,observations:rows.length};
 });
 const history=reviewValuationHistory(p.history,{baseDate}),last=history.rows.at(-1);
 const dateMatched=last?last.date===baseDate:null,valueMatched=last?Math.abs(last.valueKrw-initial)<=0.01:null;
 const historyLink=dateMatched&&valueMatched?'declared-date-value-match':last?'mismatch':'not-supplied';
 const historyLinkDetail={dateMatched,valueMatched,valueDifferenceKrw:last?last.valueKrw-initial:null,intervalCount:history.intervalCount,declaredOnly:true};
 return {ticker,baseDate,months,targetDate,initialKrw:initial,scenarios,history,historyLink,historyLinkDetail,assumptionOnly:true,sourceVerified:false,calendarVerified:false,dailyResetVerified:false,actualHoldings:false,actualOrders:false,modelEligible:false};
}

// Every component is marked over the same portfolio interval. Translate local
// price moves at the opening FX rate and assign the interaction to FX.
function impact(start,end){
 const items=end.instruments.map((a,i)=>{
  const prior=start.instruments[i],usd=a.currency==='USD';
  const price=a.quantity*(a.price-prior.price)*(usd?start.fxKrwPerUsd:1);
  const fx=usd?a.quantity*a.price*(end.fxKrwPerUsd-start.fxKrwPerUsd):0;
  return {id:a.id,price,fx,change:a.valueKrw-prior.valueKrw};
 });
 const cash=end.cashKrw-start.cashKrw;
 items.push({id:null,price:0,fx:cash,change:cash});
 let losses=0,gains=0;
 for(const x of items){
  x.points=100*x.change/start.valueKrw;
  losses+=Math.max(0,-x.change);gains+=Math.max(0,x.change);
 }
 const change=end.valueKrw-start.valueKrw;
 req(Math.abs(gains-losses-change)<=1e-12*Math.max(1,start.valueKrw,end.valueKrw),'구간별 손익 합계 확인');
 return {from:start.date,to:end.date,opening:start.valueKrw,closing:end.valueKrw,
  change,losses,gains,items};
}
function worstInterval(opening,rows){
 let high=opening,peak=null,trough=null;
 for(const x of rows){
  if(x.valueKrw>=high.valueKrw)high=x;
  if(x.drawdownPct<(trough?.drawdownPct??0)){peak=high;trough=x;}
 }
 if(!trough)return null;
 const later=rows.slice(rows.indexOf(trough)+1);
 const recovered=later.find(x=>x.valueKrw>=peak.valueKrw);
 const stop=recovered??later.at(-1);
 // Zero opening wealth has no percentage point denominator.
 const rebound=stop&&trough.valueKrw>0?impact(trough,stop):null;
 // Compare against the portfolio peak, not each security's own maximum.
 // Recompute price/FX on this single interval instead of adding two different FX bases.
 const versusPeak=stop?impact(peak,stop):null;
 if(versusPeak){
  const tolerance=1e-12*Math.max(1,peak.valueKrw,stop.valueKrw);
  const positions=versusPeak.items.filter(x=>x.id!==null);
  versusPeak.behind=positions.filter(x=>x.change< -tolerance).map(x=>x.id);
  versusPeak.ahead=positions.filter(x=>x.change>tolerance).map(x=>x.id);
  versusPeak.offset=Math.min(versusPeak.gains,versusPeak.losses);
  if(rebound)req(Math.abs((trough.valueKrw-peak.valueKrw)+rebound.change-versusPeak.change)<=tolerance,'고점 대비 원화 차액 불일치');
 }
 const firstRelapse=recovered?later.find(x=>x.date>recovered.date&&x.valueKrw<peak.valueKrw):null;
 return {impact:impact(peak,trough),rebound,versusPeak,subsequentCount:later.length,
  gapToPeak:peak.valueKrw-(stop??trough).valueKrw,
  firstBelowAgain:firstRelapse?.date??null,recoveredAt:recovered?.date??null,
  requiredPct:trough.valueKrw>0?pct(peak.valueKrw,trough.valueKrw):null};
}

// A history-only input does not claim any security positions or forecast paths.
export const HISTORY_FORMAT='INVESTLAB_VALUATIONS_LOCAL_V1';
export function reviewHistoryOnly(packet,{consent=false,ticker,baseDate,months}={}){
 req(consent===true&&exact(packet,['format','history'])&&packet.format===HISTORY_FORMAT,'평가 이력 전용 파일과 동의 필요');
 req(['NDX','SPX'].includes(ticker),'전망 지수 확인 필요');
 const targetDate=scenarioTargetDate(baseDate,months);
 const history=reviewValuationHistory(packet.history,{baseDate});
 req(history.intervalCount>0&&history.lastDate===baseDate,'기준일까지 두 개 이상의 평가점 필요');
 req(history.lastValueKrw>0,'전략 시작 평가액 확인 필요');
 return {historyOnly:true,ticker,baseDate,months,targetDate,history,initialKrw:history.lastValueKrw,
  historyLink:'declared-history-only',sourceVerified:false};
}
