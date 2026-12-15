// Bounded retrospective decision-by-decision routing; no policy probability or price calculation.
import {auditStoredPolicyConsensus} from '../../scripts/audit-phase2-stored-policy-consensus.mjs';
const need=(v,m)=>{if(!v)throw Error(m)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const shift=(a,n)=>new Date(Date.parse(a)+n*86400000).toISOString().slice(0,10);
export function reviewStoredPolicyWindows(p,{asOf='2026-12-15'}={}){
 const audit=auditStoredPolicyConsensus(p,{asOf});
 const c=p.calendar;
 need(c?.format==='INVESTLAB_BOUNDED_EXCHANGE_CALENDAR_RIGHTS_REVIEW_V1'&&day(c.reviewDate)&&c.scope.approved===true&&c.scope.oneTime===true&&c.scope.closed===true&&c.scope.newPriceRequests===0&&c.scope.start==='2024-02-01'&&c.scope.end==='2026-12-04','calendar scope');
 need(c.calendar.boundedScheduleMatch===true&&c.calendar.actualIntradaySessionVerified===false&&c.calendar.actualPriceAccuracyVerified===false&&c.calendar.fullHistoryCalendarVerified===false&&c.calendar.expected===714&&c.calendar.closures.length===28&&c.calendar.earlyCloses.length===7,'calendar boundary');
 for(const a of [c.calendar.closures,c.calendar.earlyCloses])need(new Set(a).size===a.length&&a.every(d=>day(d)&&d>=c.scope.start&&d<=c.scope.end&&![0,6].includes(new Date(d).getUTCDay())),'calendar dates');
 need(c.calendar.earlyCloses.every(d=>!c.calendar.closures.includes(d))&&['NDX','SPX'].every(k=>c.calendar.series[k].observed===714&&c.calendar.series[k].missing.length===0&&c.calendar.series[k].extra.length===0),'schedule evidence');
 need(c.rights.exactArchiveLicenseVerified===false&&c.rights.privateResearchPermissionVerified===false&&c.rights.sharedDisplayAllowed===false&&c.gates.actualMarketReturns===null&&c.gates.modelEligible===false,'price gates');
 need(p.institution.rightsVerified===false&&p.tff.rightsVerified===false&&p.institution.forecasts.length===2&&p.institution.forecasts.every(x=>x.ticker==='SPX'&&x.unit==='index_points'&&x.targetPrecision==='year-end')&&p.tff.records.length===3&&p.tff.records.every(x=>['NQ','ES','6J'].includes(x.root)&&x.scope==='futures-only'),'bounded non-policy measures');
 need(p.sep.projections.length===3&&p.sep.projections.every(x=>x.targetYear===2024),'bounded SEP');
 const ds=[...p.fomc.records.map(x=>({...x,source:'fomc'})),...p.macro.records.filter(x=>x.kind==='fomc').map(x=>({...x,source:'macro'}))].sort((a,b)=>a.publishedAt.localeCompare(b.publishedAt));
 need(ds.length===9&&new Set(ds.map(x=>x.publishedAt.slice(0,10))).size===9,'bounded unique decision dates');
 for(const d of ds){need(day(d.publishedAt.slice(0,10))&&Number.isSafeInteger(d.changeBp)&&({hike:1,hold:0,cut:-1})[d.action]===Math.sign(d.changeBp),'decision change');}
 const rows=ds.filter(d=>d.publishedAt.slice(0,10)<asOf).map(d=>{
  const date=d.publishedAt.slice(0,10),prior=audit.projections.filter(x=>x.releaseDate<date&&x.targetYear===+date.slice(0,4)).sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate));
  const triplet=[shift(date,-1),date,shift(date,1)];
  const schedule=c.reviewDate<=asOf&&triplet.every(x=>x<asOf&&x>=c.scope.start&&x<=c.scope.end&&![0,6].includes(new Date(x).getUTCDay())&&!c.calendar.closures.includes(x)&&!c.calendar.earlyCloses.includes(x));
  return {date,action:d.action,changeBp:d.changeBp,source:d.source,priorSepDates:prior.map(x=>x.releaseDate),latestSepAgeDays:prior.length?days(prior.at(-1).releaseDate,date):null,sameDaySepCount:audit.projections.filter(x=>x.releaseDate===date).length,priorInstitutionEquityCount:audit.forecast.filter(x=>x.publicDate<date).length,priorTffReviewedCount:audit.positions.filter(x=>x.scheduledReleaseDate<date&&x.reviewedDate<date).length,inStoredIndexDateRange:date>=p.index.first&&date<=p.index.last,scheduledRegularTriplet:schedule?triplet:null,matchedMeetingExpectation:false,actualMarketReaction:null};
 });
 const counts={events:rows.length,hikes:rows.filter(x=>x.action==='hike').length,holds:rows.filter(x=>x.action==='hold').length,cuts:rows.filter(x=>x.action==='cut').length,priorSep:rows.filter(x=>x.priorSepDates.length).length,sameDaySep:rows.filter(x=>x.sameDaySepCount).length,calendarTriplets:rows.filter(x=>x.scheduledRegularTriplet).length,matched:0};
 need(counts.events===audit.decisions.distinctDates.length,'decision audit reconciliation');
 return {asOf,rows,counts,priorityCandidateDates:rows.filter(x=>x.priorSepDates.length&&x.scheduledRegularTriplet).map(x=>x.date),sepIsYearEndNotMeetingForecast:true,institutionEquityTargetsNotPolicyRate:true,tffPositionsNotPolicyProbabilities:true,calendarIsRetrospectiveScheduleOnly:true,historyComplete:false,firstAvailableVerified:false,rightsVerified:false,actualMarketReturns:null,actualForecastSkill:null,modelEligible:false,sharedPublicationAllowed:false,newProviderRequests:0,databaseWrites:0,requirementsPromoted:0};
}
