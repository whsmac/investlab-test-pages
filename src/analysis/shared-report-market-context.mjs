// D9-B synthetic report attachments: reuse event validation and case evaluation.
import {validateAnchors} from './event-claim-context.mjs';
import {forecastEventContext} from './phase2-forecast-events.mjs';
import {reviewForecastReferences} from './phase2-forecast-references.mjs';
import {readForecastCase} from './forecast-knowledge-case.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
export const MAX_REPORT_CONTEXT_BYTES=1000000;
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
export function readReportMarketContext(context,{start,end,asOf,consent=false}={}){
 req(consent===true&&instant(asOf)!==null&&day(start)&&day(end)&&start<=end&&end<=kstAlertDay(asOf)&&(exact(context,['sample','events','cases'])||exact(context,['sample','events','cases','longScenarios']))&&context.sample===true,'합성 시장 참고자료 및 기간 확인 필요');
 req(Array.isArray(context.events)&&context.events.length<=6&&Array.isArray(context.cases)&&context.cases.length<=50,'참고자료 개수 오류');
 req(new TextEncoder().encode(JSON.stringify(context)).length<=MAX_REPORT_CONTEXT_BYTES,'시장 참고자료 용량 초과');
 const rawLong=Object.hasOwn(context,'longScenarios')?context.longScenarios:[];
 req(Array.isArray(rawLong)&&rawLong.length<=12&&context.events.length+context.cases.length+rawLong.length>0,'중장기 전망 참조 자료 개수 오류');
 const longKeys=new Set(),longScenarios=rawLong.map(p=>{
  const r=reviewForecastReferences(p,null,{asOf,consent:true}),c=r.context,key=JSON.stringify([c.ticker,c.id]);
  req(c.baseDate>='2000-01-01'&&c.baseDate>=start&&c.baseDate<=end&&kstAlertDay(c.cutoff)<=end&&!longKeys.has(key),'전망 참조 중복 또는 보고서 기간/기준시각 오류');longKeys.add(key);
  return {key,...r};
 }).sort((a,b)=>a.context.baseDate.localeCompare(b.context.baseDate)||a.key.localeCompare(b.key));
 const seen=new Set();
 for(const p of context.events){validateAnchors(p);const key=p.ticker+'|'+p.mode;req(!seen.has(key)&&p.data_as_of<=end,'이벤트 중복 또는 보고서 종료일 이후 자료');seen.add(key);}
 const events=[],coverage=[],newlyConfirmed=[];
 for(const ticker of ['NDX','SPX']){
  const packets=context.events.filter(p=>p.ticker===ticker);
  const r=forecastEventContext(packets,{observed:[],series:[]},{ticker,from:start===end&&end>='2000-01-01'?'2000-01-01':start,to:end,asOf});
  // A confirmation may fall on the report day even when the original move did not.
  // Keep it out of the event-date cohort and the forecast error denominator.
  if(start===end)for(const e of r.events)if(e.date<start&&e.confirmationDate===end)newlyConfirmed.push({...e,ticker});
  events.push(...r.events.filter(e=>e.date>=start&&e.confirmationDate<=end).map(e=>({...e,ticker})));coverage.push(...r.coverage.map(c=>({...c,ticker})));
 }
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key));
 const caseKeys=new Set(),cases=context.cases.map(p=>{
  const r=readForecastCase(p,{asOf}),c=r.packet.case;
  const key=JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]);
  req(!caseKeys.has(key)&&c.targetDate>=start&&c.targetDate<=end&&kstAlertDay(c.targetAvailableAt)<=end&&kstAlertDay(c.recordedAt)<=end,'예측 사례 중복 또는 보고서 기간/가용시점 오류');
  caseKeys.add(key);
  return {key,packet:r.packet,ticker:c.ticker,mode:c.mode,modelId:c.modelId,modelVersion:c.modelVersion,seriesId:c.seriesId,version:c.version,baseDate:c.baseDate,targetDate:c.targetDate,actualReturnPct:r.actualReturnPct,predictedReturnPct:r.predictedReturnPct,errorPctPoints:r.errorPctPoints,directionMatch:r.directionMatch,nearbyEvents:events.filter(e=>e.ticker===c.ticker&&e.date<=c.targetDate&&Date.parse(c.targetDate)-Date.parse(e.date)<=3*86400000).map(e=>({key:e.key,date:e.date,confirmationDate:e.confirmationDate,confirmationAfterTarget:e.confirmationDate>c.targetDate}))};
 }).sort((a,b)=>a.targetDate.localeCompare(b.targetDate)||a.key.localeCompare(b.key));
 return {context:structuredClone(context),events,newlyConfirmed,coverage,cases,longScenarios,firstAvailableVerified:false,causalityVerified:false,cohortCompleteness:'unknown',actualForecastCount:0,modelEligible:false,alertEligible:false};
}
