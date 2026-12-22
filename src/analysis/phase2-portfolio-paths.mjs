// Local hypothetical grouped-asset paths. All returns are cumulative KRW valuation assumptions.
import {LONG_HORIZONS,scenarioTargetDate} from './phase2-long-scenarios.mjs';
export const PATH_ASSETS=Object.freeze(['growth','defensive','leveraged']);
export const PATH_SCENARIOS=Object.freeze(['optimistic','base','pessimistic']);
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const amount=n=>Number.isFinite(n)&&n>=0&&n<=1e15;
const ret=n=>Number.isFinite(n)&&n>=-100&&n<=10000;
export function portfolioPathMonths(months){req(LONG_HORIZONS.includes(months),'전망기간 오류');return [months/3,months*2/3,months];}
export function comparePortfolioPaths({ticker,baseDate,months,assets,cash,reserveFloor,goalPct,lossLimitPct,buyAsset,plan,scenarios,feePct}={}){
 req(['NDX','SPX'].includes(ticker),'연구 지수 오류');
 const targetDate=scenarioTargetDate(baseDate,months),offsets=portfolioPathMonths(months);
 req(exact(assets,PATH_ASSETS)&&PATH_ASSETS.every(k=>amount(assets[k]))&&amount(cash)&&amount(reserveFloor)&&reserveFloor<=cash,'가상 자산·현금 조건 오류');
 const total=cash+PATH_ASSETS.reduce((s,k)=>s+assets[k],0);req(total>0&&total<=1e15,'가상 총자산 오류');
 req(PATH_ASSETS.includes(buyAsset)&&Number.isFinite(goalPct)&&goalPct>=0&&goalPct<=10000&&Number.isFinite(lossLimitPct)&&lossLimitPct>=0&&lossLimitPct<=100,'목표 또는 허용낙폭 오류');
 req(Array.isArray(plan)&&plan.length===3&&Array.from(plan).every(x=>Number.isFinite(x)&&x>=0&&x<=100)&&plan.reduce((a,x)=>a+x,0)<=100,'초기 매수 가능 현금 투입 합계는 100% 이하여야 합니다.');
 req(exact(scenarios,PATH_SCENARIOS)&&PATH_SCENARIOS.every(k=>Array.isArray(scenarios[k])&&scenarios[k].length===3&&Array.from(scenarios[k]).every(s=>exact(s,PATH_ASSETS)&&PATH_ASSETS.every(a=>ret(s[a])))),'시나리오 경로 오류');
 const costMode=feePct!==undefined;req(!costMode||(Number.isFinite(feePct)&&feePct>=0&&feePct<=5),'가상 매매비용률 0~5% 확인');const rate=(feePct??0)/100;
 const deployable=cash-reserveFloor;
 // A zero-price group cannot be bought and cannot revive as the same normalized asset.
 for(const s of Object.values(scenarios))for(const k of PATH_ASSETS){let zero=false;for(let i=0;i<3;i++){req(!zero||s[i][k]===-100,'전액 손실 후 동일 자산의 가격 회복 가정 불가');if(s[i][k]===-100)zero=true;req(!(k===buyAsset&&s[i][k]===-100&&plan[i]>0&&deployable>0),'가격 0인 가상 자산 매수 불가');}}
 const results=PATH_SCENARIOS.map(scenario=>{
  const path=scenarios[scenario];
  const strategies=['hold','initial','staged'].map(strategy=>{
   // Normalized initial price = 1 KRW valuation unit, not actual share count.
   const units={...assets};let remaining=cash,peak=total,mdd=0,fees=0,initialPurchase=0;
   if(strategy==='initial'){initialPurchase=deployable/(1+rate);fees=initialPurchase*rate;units[buyAsset]+=initialPurchase;remaining=reserveFloor;mdd=Math.min(mdd,-100*fees/total);}
   const initialFee=fees;
   const rows=path.map((s,i)=>{
    const prices=Object.fromEntries(PATH_ASSETS.map(k=>[k,1+s[k]/100]));
    let purchase=0,fee=0;
    if(strategy==='staged'){const budget=Math.min(Math.max(0,remaining-reserveFloor),deployable*plan[i]/100);purchase=budget/(1+rate);fee=purchase*rate;if(purchase>0){units[buyAsset]+=purchase/prices[buyAsset];remaining=Math.max(reserveFloor,remaining-budget);fees+=fee;}}
    const values=Object.fromEntries(PATH_ASSETS.map(k=>[k,units[k]*prices[k]]));
    const value=remaining+PATH_ASSETS.reduce((sum,k)=>sum+values[k],0);
    peak=Math.max(peak,value);const drawdownPct=100*(value/peak-1);mdd=Math.min(mdd,drawdownPct);
    return {month:offsets[i],values,value,cash:remaining,availableToBuy:Math.max(0,remaining-reserveFloor),purchase,...(costMode?{fee,cumulativeFee:fees}:{}),returnPct:100*(value/total-1),drawdownPct};
   });
   const end=rows.at(-1);
   // Cash not invested earns zero in the hold control. Each lot therefore
   // contributes its own terminal value less the entire cash outlay.
   const lots=[];
   const finalPrice=1+path.at(-1)[buyAsset]/100;
   function attribute(month,purchase,fee,entry){
    if(!purchase)return;
    const terminal=purchase*(finalPrice/entry);
    const delta=terminal-purchase-fee;
    req(Number.isFinite(delta),'투입 시점별 금액 범위 초과');
    lots.push({month,purchase,fee:costMode?fee:null,terminal,delta});
   }
   if(strategy==='initial')attribute(0,initialPurchase,initialFee,1);
   if(strategy==='staged')rows.forEach((r,i)=>attribute(r.month,r.purchase,r.fee??0,1+path[i][buyAsset]/100));
   return {strategy,rows,lots,finalValue:end.value,finalReturnPct:end.returnPct,maxDrawdownPct:mdd,remainingCash:end.cash,...(costMode?{initialPurchase,initialFee,totalFee:fees}:{}),availableToBuy:end.availableToBuy,goalMet:end.returnPct+1e-9>=goalPct,lossLimitExceeded:-mdd>lossLimitPct+1e-9};
  });
  const hold=strategies[0];
  for(const s of strategies){
   const expected=s.finalValue-hold.finalValue;
   const sum=s.lots.reduce((v,l)=>v+l.delta,0);
   const tolerance=64*Number.EPSILON*Math.max(total,s.finalValue,hold.finalValue);
   req(Number.isFinite(expected)&&Math.abs(sum-expected)<=tolerance,'유지 대비 투입 시점별 합계 확인 필요');
  }
  return {scenario,strategies:strategies.map(s=>({...s,differenceVsHold:s.finalValue-hold.finalValue}))};
 });
 return {ticker,baseDate,months,targetDate,total,deployable,reserveFloor,goalPct,lossLimitPct,results,assumptionOnly:true,modelEligible:false,actualOrders:false,actualHoldings:false,intraperiodDrawdownKnown:false,...(costMode?{transactionCostsIncluded:true,feePct,actualFees:false,taxesIncluded:false}:{})};
}

// Pair cumulative endpoints only. Index moves are context, never KRW asset inputs.
export function pairMarketPaths(market,paths){
 req(market?.basis==='user-assumption'&&paths?.assumptionOnly===true&&
  ['NDX','SPX'].includes(market.ticker)&&
  ['ticker','baseDate','months','targetDate'].every(k=>market[k]===paths[k])&&
  market.targetDate===scenarioTargetDate(market.baseDate,market.months),'지수·기준일·전망기간·목표일 확인');
 const keyed=(rows,keys,field)=>{
  req(Array.isArray(rows)&&rows.length===keys.length&&keys.every(k=>rows.some(r=>r?.[field]===k)),'경로 누락 또는 중복');
  return new Map(rows.map(r=>[r[field],r]));
 };
 const assumptions=keyed(market.rows,PATH_SCENARIOS,'scenario');
 const simulations=keyed(paths.results,PATH_SCENARIOS,'scenario');
 const rows=[];
 for(const scenario of PATH_SCENARIOS){
  const {indexReturnPct}=assumptions.get(scenario);
  req(indexReturnPct===null||ret(indexReturnPct),'지수 가정 오류');
  const strategies=keyed(simulations.get(scenario).strategies,['hold','initial','staged'],'strategy');
  for(const [strategy,s] of strategies){
   const first=s.rows.find(r=>-r.drawdownPct>paths.lossLimitPct+1e-9);
   const initialBreach=s.initialFee>0&&100*s.initialFee/paths.total>paths.lossLimitPct+1e-9;
   const breachMonth=initialBreach?0:first?.month??null;
   req([s.finalReturnPct,s.maxDrawdownPct,s.differenceVsHold,s.remainingCash].every(Number.isFinite)&&
    (breachMonth!==null)===s.lossLimitExceeded,'단계별 평가 확인');
   rows.push({scenario,indexReturnPct,strategy,returnPct:s.finalReturnPct,deltaWon:s.differenceVsHold,
    lots:s.lots.map(({month,delta,fee})=>({month,delta,fee})),
    cash:s.remainingCash,drawdownPct:s.maxDrawdownPct,goalMet:s.goalMet,breachMonth});
  }
 }
 // The limiting return and drawdown can occur on different paths.
 const margins=['hold','initial','staged'].map(strategy=>{
  const cases=rows.filter(x=>x.strategy===strategy);
  const tightest=measure=>{
   const values=cases.map(measure);
   const min=Math.min(...values);
   req(Number.isFinite(min),'비교 조건 확인');
   return {points:Math.abs(min)<=1e-9?0:min,
    scenarios:cases.filter((_,i)=>Math.abs(values[i]-min)<=1e-9).map(x=>x.scenario)};
  };
  const goal=tightest(x=>x.returnPct-paths.goalPct);
  const risk=tightest(x=>paths.lossLimitPct+x.drawdownPct);
  const both=cases.filter(x=>x.goalMet&&x.breachMonth===null).length;
  req((both===cases.length)===(goal.points>=0&&risk.points>=0),'목표·낙폭 판정 불일치');
  return {strategy,goal,risk,both};
 });
 return {months:paths.months,targetDate:paths.targetDate,rows,margins,feesIncluded:paths.transactionCostsIncluded===true};
}

// Compare terminal contributions, not interim account balances. A strategy
// without a purchase at an offset contributes zero at that offset.
function contributionGaps(a,b,feesIncluded){
 const gaps=new Map();
 for(const [side,sign] of [[a,1],[b,-1]]){
  for(const lot of side.lots){
   const gap=gaps.get(lot.month)??{month:lot.month,net:0,fee:feesIncluded?0:null};
   gap.net+=sign*lot.delta;
   if(feesIncluded)gap.fee+=sign*lot.fee;
   gaps.set(lot.month,gap);
  }
 }
 return [...gaps.values()].sort((x,y)=>x.month-y.month);
}

// Index returns label the cases. Never substitute index moves for asset returns.
export function compareMarketStrategies(record,selected,reference){
 const valid=['hold','initial','staged'];
 req(valid.includes(selected)&&valid.includes(reference)&&selected!==reference,'서로 다른 전략을 선택하세요.');
 const cases=[],missing=[];
 for(const scenario of PATH_SCENARIOS){
  const rows=record.rows.filter(x=>x.scenario===scenario);
  const find=id=>{
   const matches=rows.filter(x=>x.strategy===id);
   req(matches.length===1,'전략 경로 누락 또는 중복');
   return matches[0];
  };
  const a=find(selected),b=find(reference);
  req(a.indexReturnPct===b.indexReturnPct&&(a.indexReturnPct===null||ret(a.indexReturnPct)),'시장 가정 불일치');
  if(a.indexReturnPct===null){missing.push(scenario);continue;}
  const outcome=x=>({goalMet:x.goalMet,breachMonth:x.breachMonth,met:x.goalMet&&x.breachMonth===null});
  const left=outcome(a),right=outcome(b);
  cases.push({scenario,indexReturnPct:a.indexReturnPct,contributions:contributionGaps(a,b,record.feesIncluded),deltaWon:a.deltaWon-b.deltaWon,
   returnGap:a.returnPct-b.returnPct,relief:a.drawdownPct-b.drawdownPct,
   cashGap:a.cash-b.cash,selectedMet:left.met,referenceMet:right.met,left,right});
 }
 const joint={both:0,selectedOnly:0,referenceOnly:0,neither:0};
 for(const x of cases)joint[x.selectedMet?(x.referenceMet?'both':'selectedOnly'):(x.referenceMet?'referenceOnly':'neither')]++;
 return {cases,missing,joint,selectedCount:cases.filter(x=>x.selectedMet).length,
  referenceCount:cases.filter(x=>x.referenceMet).length};
}

// Compare explicit cumulative assumptions only at shared month offsets.
// Same month does not imply the same preceding path or purchase schedule.
export function sharedPathMonths(records){
 const ordered=[...records].sort((a,b)=>a.months-b.months);
 const seen=new Set(),byMonth=new Map(),pairs=[];
 for(const record of ordered){
  req(!seen.has(record.months)&&record.ticker===ordered[0].ticker&&record.baseDate===ordered[0].baseDate&&
   record.targetDate===scenarioTargetDate(record.baseDate,record.months),'같은 지수·기준일의 서로 다른 전망기간이 필요합니다.');
  seen.add(record.months);
  const months=portfolioPathMonths(record.months);
  for(const [i,month] of months.entries()){
   const earlier=byMonth.get(month)??[];
   for(const {record:prior,index} of earlier){
    const cases=PATH_SCENARIOS.map(scenario=>{
     const first=prior.scenarios[scenario][index],last=record.scenarios[scenario][i];
     const differences=[];
     for(const asset of PATH_ASSETS){
      const a=first[asset],b=last[asset];
      req(ret(a)&&ret(b),'자산 경로 입력 확인');
      if(a!==b)differences.push({asset,before:a,after:b,gap:b-a});
     }
     return {scenario,differences};
    });
    pairs.push({month,short:prior.months,long:record.months,cases});
   }
   earlier.push({record,index:i});byMonth.set(month,earlier);
  }
 }
 return pairs.sort((a,b)=>a.month-b.month||a.short-b.short||a.long-b.long);
}

