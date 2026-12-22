// Shared calendar rules. No forecast execution or market data.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
export const LONG_HORIZONS=Object.freeze([3,6,12,24,36]);
const req=(v,m)=>{if(!v)throw Error(m);};
export const isScenarioDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
export function scenarioTargetDate(baseDate,months){
 req(isScenarioDate(baseDate)&&baseDate>='2000-01-01'&&LONG_HORIZONS.includes(months),'기준일 또는 전망기간 오류');
 const d=new Date(baseDate+'T00:00:00Z'),n=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
 d.setUTCDate(Math.min(n,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
 return d.toISOString().slice(0,10);
}
