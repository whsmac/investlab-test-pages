// Common index arithmetic and input contract, not a forecast engine.
// Both the producing scenario and a frozen private report use this boundary.
import {LONG_HORIZONS,scenarioTargetDate,isScenarioDate} from './phase2-scenario-calendar.mjs';
export const SCENARIOS=Object.freeze(['optimistic','base','pessimistic']);
export const scenarioReturnOK=v=>v===null||Number.isFinite(v)&&v>=-100&&v<=10000;
const req=(v,m)=>{if(!v)throw Error(m);};
export function scenarioIndexSnapshot({ticker,baseDate,months,indexLevel=null,assumptions}={}){
 req(['NDX','SPX'].includes(ticker)&&isScenarioDate(baseDate)&&LONG_HORIZONS.includes(months),'지수 또는 전망기간 오류');
 req(indexLevel===null||Number.isFinite(indexLevel)&&indexLevel>0&&indexLevel<=1e9,'기준 지수 오류');
 req(Array.isArray(assumptions)&&assumptions.length===3&&new Set(assumptions.map(a=>a?.scenario)).size===3&&assumptions.every(a=>SCENARIOS.includes(a?.scenario)&&scenarioReturnOK(a.indexReturnPct)),'시나리오 조건 오류');
 const by=new Map(assumptions.map(a=>[a.scenario,a])),ordered=SCENARIOS.map(s=>by.get(s));
 const nums=ordered.map(a=>a.indexReturnPct).filter(v=>v!==null);
 req(nums.every((v,i)=>i===0||nums[i-1]>=v),'낙관·기준·비관 가정의 순서를 확인하세요.');
 const targetDate=scenarioTargetDate(baseDate,months);
 return {ticker,baseDate,months,targetDate,indexLevel,rows:ordered.map(a=>({scenario:a.scenario,indexReturnPct:a.indexReturnPct,indexEndpoint:indexLevel!==null&&a.indexReturnPct!==null?indexLevel*(1+a.indexReturnPct/100):null}))};
}
