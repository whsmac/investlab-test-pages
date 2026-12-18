import {compareStructuralPeriods} from './phase2-structural-period-compare.mjs';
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
// Symmetric stress is a user-declared magnitude, not an expected return or probability.
export function compareCashStress({total,cash,targetCashPct,magnitudePct}={}){
 req(Number.isFinite(magnitudePct)&&magnitudePct>=0&&magnitudePct<=100,'가상 등락폭 0~100% 확인');
 const up=compareCashAllocation({total,cash,targetCashPct,assetReturnPct:magnitudePct});
 const down=compareCashAllocation({total,cash,targetCashPct,assetReturnPct:-magnitudePct});
 return {up,down,magnitudePct,assumptionOnly:true,modelEligible:false,actualOrders:false,probability:null};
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

 // D10 residual 80: attach point-in-time risk evidence to a user assumption, not a calibrated forecast.
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
const exactRiskFields=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
export function reviewLongScenarioRisk(context,packet,{consent=false}={}){
 req(consent===true&&exactRiskFields(context,['ticker','baseDate','months'])&&['NDX','SPX'].includes(context.ticker),'시나리오 기준 및 로컬 이용조건 확인 필요');
 const targetDate=scenarioTargetDate(context.baseDate,context.months);
 req(exactRiskFields(packet,['format','kind','ticker','asOf','bindings','records'])&&packet.format==='INVESTLAB_LONG_RISK_LOCAL_V1'&&['synthetic','unverified-local'].includes(packet.kind),'위험 연구자료 형식 오류');
 const cutoff=parseResearchInstant(packet.asOf);
 req(packet.ticker===context.ticker&&cutoff!==null&&new Date(cutoff).toISOString().slice(0,10)===context.baseDate,'동일 지수·UTC 기준일 자료 필요');
 req(Array.isArray(packet.bindings)&&packet.bindings.length<=40&&packet.bindings.every(b=>exactRiskFields(b,['seriesId','sourceId','unit','maxAgeDays'])&&Number.isInteger(b.maxAgeDays)),'출처·단위·자료 신선도 기준 필요');
 req(Array.isArray(packet.records)&&packet.records.length<=10000&&packet.records.every(r=>exactRiskFields(r,['seriesId','sourceId','versionId','value','observationDate','publishedAt','availableAt','evidenceRef','firstAvailableVerified'])&&typeof r.firstAvailableVerified==='boolean'&&(r.value===null||Number.isFinite(r.value))),'관측자료 형식 또는 범위 오류');
 const result=buildRiskTimeline(packet.records,{checkpoints:[{label:'scenario-context',asOf:packet.asOf}],bindings:packet.bindings});
 const s=result.snapshots[0];
 // Return an allowlisted descriptive view: no portfolio fields, raw records, notes or private source identifiers.
 const domains=s.domains.map(d=>({id:d.id,label:d.label,expected:d.expected,availableForReview:d.availableForReview,stale:d.stale,unavailable:d.unavailable,indicators:s.indicators.filter(i=>i.domainId===d.id).map(i=>({id:i.id,label:i.label,status:i.status,unit:i.unit,observationDate:i.latestObservationDate??null,ageDays:i.ageDays,value:i.status==='available-for-review'?i.latest?.value??null:null,rawDirection:i.status==='available-for-review'?i.rawDirection:null,changePerCalendarDay:i.status==='available-for-review'?i.changePerCalendarDay:null,streakCalendarDays:i.status==='available-for-review'?i.streakCalendarDays:null,priorObservationDate:i.status==='available-for-review'?i.prior?.observationDate??null:null,previousChangePerCalendarDay:i.status==='available-for-review'?i.previousChangePerCalendarDay:null,accelerationPerCalendarDaySquared:i.status==='available-for-review'?i.accelerationPerCalendarDaySquared:null,accelerationSpanDays:i.status==='available-for-review'?i.accelerationSpanDays:null,streakStartDate:i.status==='available-for-review'?i.streakStartDate:null,streakObservations:i.status==='available-for-review'?i.streakObservations:null}))}));
 // Prioritize inspection of observed non-flat raw changes, not risk severity.
 const persistence=domains.flatMap(d=>d.indicators.filter(i=>i.status==='available-for-review'&&['increasing','decreasing'].includes(i.rawDirection)&&Number.isFinite(i.streakCalendarDays)&&i.streakCalendarDays>0&&i.streakObservations>=2).map(i=>({domainId:d.id,domainLabel:d.label,indicatorId:i.id,label:i.label,direction:i.rawDirection,startDate:i.streakStartDate,endDate:i.observationDate,days:i.streakCalendarDays,observations:i.streakObservations}))).sort((a,b)=>b.days-a.days||b.observations-a.observations||a.indicatorId.localeCompare(b.indicatorId));
 return {format:'INVESTLAB_LONG_RISK_REVIEW_V1',structuralPeriods:compareStructuralPeriods(packet,s),persistence,kind:packet.kind,ticker:context.ticker,baseDate:context.baseDate,months:context.months,targetDate,asOf:packet.asOf,domains,unboundRecords:result.unboundRecords,otherSourceRecords:result.otherSourceRecords,sourceVerified:false,calendarVerified:false,riskScore:null,forecastAdjustment:null,marketRegime:null,modelEligible:false,operationalAlert:false};
}

 // Reuse the existing overview engine at the exact scenario cutoff, not at today's date.
import {reviewCompoundRiskCandidate} from './shared-compound-risk-candidate.mjs';
import {summarizeLongDomainPersistence} from './phase2-long-domain-persistence.mjs';
export function reviewLongCompoundRisk(context,packet,{consent=false}={}){
 req(consent===true&&exactRiskFields(context,['ticker','baseDate','months'])&&['NDX','SPX'].includes(context.ticker),'시나리오 기준 및 이용조건 확인 필요');
 scenarioTargetDate(context.baseDate,context.months);
 const asOf=packet?.checkpoints?.at?.(-1)?.asOf,t=parseResearchInstant(asOf);
 req(packet?.ticker===context.ticker&&t!==null&&new Date(t).toISOString().slice(0,10)===context.baseDate&&t<=Date.now(),'동일 지수·UTC 기준일 연구자료 필요');
 const result=reviewCompoundRiskCandidate(packet,{asOf,consent:true}),o=result.overlap;
 return {ticker:context.ticker,baseDate:context.baseDate,months:context.months,asOf,status:o.status,coverage:o.current?.coverage??null,domainPersistence:summarizeLongDomainPersistence(o),pairs:o.pairs.map(p=>({leftId:p.leftId,rightId:p.rightId,leftLabel:p.leftLabel,rightLabel:p.rightLabel,plannedChecks:p.plannedChecks,comparableChecks:p.comparableChecks,incompleteChecks:p.incompleteChecks,jointActiveChecks:p.jointActiveChecks,bothFreshChecks:p.bothFreshChecks,bothFreshDisjointGroupChecks:p.bothFreshDisjointGroupChecks,currentObservedSpanDays:p.currentObservedSpanDays})),sourceVerified:false,causality:null,riskScore:null,forecastAdjustment:null,modelEligible:false,operationalAlert:false};
}
