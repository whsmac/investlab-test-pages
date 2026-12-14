// D5 22-3~5,13~15,23,25,28: explicit user assumptions, not model forecasts.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
export const LONG_HORIZONS=Object.freeze([3,6,12,24,36]);
export const SCENARIOS=Object.freeze(['optimistic','base','pessimistic']);
const req=(v,m)=>{if(!v)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const amount=v=>Number.isFinite(v)&&v>=0&&v<=1e15;
const returnOK=v=>v===null||Number.isFinite(v)&&v>=-100&&v<=10000;
export function scenarioTargetDate(baseDate,months){
 req(day(baseDate)&&baseDate>='2000-01-01'&&LONG_HORIZONS.includes(months),'기준일 또는 전망기간 오류');
 const d=new Date(baseDate+'T00:00:00Z'),n=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
 d.setUTCDate(Math.min(n,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
 return d.toISOString().slice(0,10);
}
export function compareCashAllocation({total,cash,targetCashPct,assetReturnPct}){
 req(amount(total)&&total>0&&amount(cash)&&cash<=total&&Number.isFinite(targetCashPct)&&targetCashPct>=0&&targetCashPct<=100&&returnOK(assetReturnPct)&&assetReturnPct!==null,'가상 포트폴리오 조건 오류');
 const targetCash=total*(targetCashPct/100),originalRisk=total-cash,newRisk=total-targetCash;
 const originalProfit=originalRisk*assetReturnPct/100,newProfit=newRisk*assetReturnPct/100;
 return {total,originalCash:cash,targetCash,cashChange:targetCash-cash,originalCashPct:100*cash/total,targetCashPct,assetReturnPct,originalProfit,newProfit,originalEnd:total+originalProfit,newEnd:total+newProfit,profitDifference:newProfit-originalProfit,originalReturnPct:100*originalProfit/total,newReturnPct:100*newProfit/total,assumptionOnly:true,modelEligible:false};
}
export function buildLongScenario({ticker,baseDate,months,indexLevel=null,assumptions,portfolio=null}={}){
 req(['NDX','SPX'].includes(ticker)&&day(baseDate)&&LONG_HORIZONS.includes(months),'지수 또는 전망기간 오류');
 req(indexLevel===null||Number.isFinite(indexLevel)&&indexLevel>0&&indexLevel<=1e9,'기준 지수 오류');
 req(Array.isArray(assumptions)&&assumptions.length===3&&new Set(assumptions.map(a=>a?.scenario)).size===3&&assumptions.every(a=>SCENARIOS.includes(a?.scenario)&&returnOK(a.indexReturnPct)&&returnOK(a.assetReturnPct)),'시나리오 조건 오류');
 if(portfolio!==null){req(amount(portfolio?.total)&&portfolio.total>0&&amount(portfolio.cash)&&portfolio.cash<=portfolio.total&&Number.isFinite(portfolio.targetCashPct)&&portfolio.targetCashPct>=0&&portfolio.targetCashPct<=100,'가상 자산 조건 오류');}
 const by=new Map(assumptions.map(a=>[a.scenario,a]));
 const ordered=SCENARIOS.map(s=>by.get(s));
 for(const field of ['indexReturnPct','assetReturnPct']){const nums=ordered.map(a=>a[field]).filter(v=>v!==null);req(nums.every((v,i)=>i===0||nums[i-1]>=v),'낙관·기준·비관 가정의 순서를 확인하세요.');}
 const targetDate=scenarioTargetDate(baseDate,months);
 return {ticker,baseDate,months,targetDate,indexLevel,rows:ordered.map(a=>({scenario:a.scenario,indexReturnPct:a.indexReturnPct,indexEndpoint:indexLevel!==null&&a.indexReturnPct!==null?indexLevel*(1+a.indexReturnPct/100):null,assetReturnPct:a.assetReturnPct,portfolio:portfolio!==null&&a.assetReturnPct!==null?compareCashAllocation({...portfolio,assetReturnPct:a.assetReturnPct}):null})),basis:'user-assumption',forecastPath:null,probability:null,marketRegime:null,modelEligible:false,operationalAlert:false};
}
