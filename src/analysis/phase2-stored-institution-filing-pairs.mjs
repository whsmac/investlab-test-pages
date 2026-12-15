// Retrospective metadata-only eligibility screen; never compares actual holdings or trades.
import {reviewStoredInstitutionRevisions} from './phase2-stored-institution-revisions.mjs';
const need=(v,m)=>{if(!v)throw Error(m)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const prev=d=>{const x=new Date(d+'T00:00:00Z');return new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()-2,0)).toISOString().slice(0,10)};
export function reviewStoredInstitutionFilingPairs(p,{asOf='2026-12-15'}={}){
 need(day(asOf),'cutoff');
 need(exact(p,['format','reviewDate','forecasts','filings','historyComplete','firstAvailableVerified','rightsVerified','modelEligible'])&&p.reviewDate==='2026-12-15','catalog scope');
 reviewStoredInstitutionRevisions(p,{asOf});
 const forecasts=p.forecasts;
 for(const f of forecasts)need(exact(f,['id','providerId','department','ticker','targetYear','targetPrecision','unit','scenario','value','publicArticleDate','quotedReferenceDate','sourceUrl','documentKind']),'forecast fields');
 need(Array.isArray(p.filings)&&p.filings.length===2,'bounded filing scope');
 const seen=new Set(),accessions=new Set();
 const filings=p.filings.map(r=>{
  need(exact(r,['id','filer','cik','accession','form','periodEnd','filingDate','acceptedTimeDisplayed','sourceIndexUrl','valueUnitRule','holdingsRead']),'filing fields');
  need(r.filer==='Berkshire Hathaway Inc'&&r.cik==='0001067983'&&r.form==='13F-HR'&&typeof r.accession==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(r.accession)&&!accessions.has(r.accession)&&!seen.has(r.id),'filing identity');
  seen.add(r.id);accessions.add(r.accession);
  need(day(r.periodEnd)&&day(r.filingDate)&&r.periodEnd<r.filingDate&&((r.id==='BRK-2026Q2'&&r.periodEnd==='2026-06-30')||(r.id==='BRK-2026Q3'&&r.periodEnd==='2026-09-30')),'filing period');
  need(typeof r.acceptedTimeDisplayed==='string'&&r.acceptedTimeDisplayed.slice(0,10)===r.filingDate&&/^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(r.acceptedTimeDisplayed),'displayed acceptance date');
  const prefix='https://www.sec.gov/Archives/edgar/data/'+Number(r.cik)+'/'+r.accession.replaceAll('-','')+'/'+r.accession+'-index.';
  need([prefix+'htm',prefix+'html'].includes(r.sourceIndexUrl)&&r.valueUnitRule==='USD'&&r.holdingsRead===false,'source or holdings gate');
  return {id:r.id,filer:r.filer,cik:r.cik,accession:r.accession,periodEnd:r.periodEnd,previousQuarterEnd:prev(r.periodEnd),filingDate:r.filingDate,reportLagCalendarDays:days(r.periodEnd,r.filingDate),indexExtension:r.sourceIndexUrl.endsWith('.html')?'html':'htm',holdingsRead:false};
 }).filter(r=>r.filingDate<asOf);
 const visible=forecasts.filter(r=>r.publicArticleDate<asOf);
 const pairs=visible.flatMap(a=>filings.map(b=>{
  const before=a.publicArticleDate<b.previousQuarterEnd;
  return {forecastId:a.id,filingId:b.id,forecastBeforeQuarterStart:before,forecastBeforePeriodEnd:a.publicArticleDate<b.periodEnd,targetMatchesPeriodEnd:false,daysToPeriodEnd:days(a.publicArticleDate,b.periodEnd),daysToFiling:days(a.publicArticleDate,b.filingDate),eligible:false,reasons:['different-recorded-organizations','decision-authority-unverified','holdings-not-read','target-period-mismatch',...(!before?['not-before-quarter-start']:[]),'first-availability-unverified','rights-unverified']};
 }));
 const consecutiveFilingMetadataPair=filings.length===2&&filings.some(a=>filings.some(b=>a.periodEnd===b.previousQuarterEnd&&a.filingDate<b.filingDate));
 return {asOf,visibleForecastIds:visible.map(x=>x.id),filings,pairs,counts:{forecasts:visible.length,filings:filings.length,pairCandidates:pairs.length,eligiblePairs:0,beforeQuarterStart:pairs.filter(x=>x.forecastBeforeQuarterStart).length,matchingTargets:0,holdingsComparablePairs:0},consecutiveFilingMetadataPair,firstAvailableVerified:false,decisionAuthorityVerified:false,rightsVerified:false,actualTradeVerified:false,holdingsComparison:null,agreementScore:null,modelEligible:false,sharedPublicationAllowed:false,newProviderRequests:0,databaseWrites:0,requirementsPromoted:0};
}
