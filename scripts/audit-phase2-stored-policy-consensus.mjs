// Audit only the existing dated sample catalogs; no network, price series or model inputs.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const unique=(a,k)=>new Set(a.map(k)).size===a.length;
const closed=p=>p.historyComplete===false&&p.firstAvailableVerified===false&&p.modelEligible===false;
export function auditStoredPolicyConsensus({fomc,sep,institution,tff,macro,index,packages},{asOf}={}){
 need(day(asOf),'date');
 need(fomc.format==='INVESTLAB_FOMC_SOURCE_SAMPLES_V1'&&fomc.historyComplete===false&&fomc.firstAvailableIndependentlyVerified===false&&fomc.modelEligible===false,'FOMC gates');
 for(const [p,f] of [[sep,'INVESTLAB_SEP_POLICY_SAMPLES_V1'],[institution,'INVESTLAB_INSTITUTION_EVIDENCE_SAMPLES_V1'],[tff,'INVESTLAB_TFF_SOURCE_SAMPLE_V1'],[macro,'INVESTLAB_MACRO_RELEASE_SAMPLES_V1']])need(p.format===f&&closed(p),'sample gates');
 need(index.format==='INVESTLAB_RECOVERED_INDEX_SCOPE_V1'&&day(index.first)&&day(index.last)&&index.first<=index.last&&index.gates.officialCalendarVerified===false&&index.gates.rightsVerified===false&&index.gates.firstAvailableVerified===false&&index.gates.modelEligible===false,'index gates');
 const packageIds=new Set(packages.packages.flatMap(p=>p.requirements.map(r=>r.id)));
 const requirements=['16-11','23-29','23-164','23-165','23-170','23-171','23-173','23-199','23-203','23-240'];
 need(requirements.every(id=>packageIds.has(id)),'requirement scope');
 const statementDates=fomc.records.map(r=>r.publishedAt.slice(0,10));
 const macroPolicyDates=macro.records.filter(r=>r.kind==='fomc').map(r=>r.publishedAt.slice(0,10));
 const catalogDecisionDates=[...new Set([...statementDates,...macroPolicyDates])].sort();
 const decisions=catalogDecisionDates.filter(d=>d<asOf);
 need(catalogDecisionDates.every(day)&&unique(fomc.records,r=>r.publishedAt)&&unique(macro.records,r=>r.id),'decision dates');
 need(unique(sep.projections,r=>r.releaseDate+':'+r.targetYear)&&sep.projections.every(r=>day(r.releaseDate)&&Number.isInteger(r.targetYear)&&r.releaseDate.slice(0,4)<=String(r.targetYear)),'SEP keys');
 need(unique(sep.outcomes,r=>r.targetYear)&&sep.outcomes.every(r=>day(r.effectiveDate)&&day(r.reviewedOn)),'SEP outcomes');
 const projections=sep.projections.filter(r=>r.releaseDate<asOf).map(r=>{
  const outcome=sep.outcomes.find(x=>x.targetYear===r.targetYear&&x.effectiveDate<asOf&&x.reviewedOn<=asOf);
  return {releaseDate:r.releaseDate,targetYear:r.targetYear,sameDayStatementMetadata:decisions.includes(r.releaseDate),storedOutcomeMetadata:!!outcome,firstAvailabilityVerified:false,scoreEligible:false};
 });
 need(unique(institution.forecasts,r=>r.id)&&institution.forecasts.every(r=>day(r.publicArticleDate)&&day(r.quotedReferenceDate)&&r.quotedReferenceDate<=r.publicArticleDate),'forecast identity');
 const forecast= institution.forecasts.filter(r=>r.publicArticleDate<asOf).map(r=>({id:r.id,target:r.ticker,targetYear:r.targetYear,unit:r.unit,targetPrecision:r.targetPrecision,publicDate:r.publicArticleDate,yearCompleted:String(r.targetYear)+'-12-31'<asOf,policyRateComparable:false,forecastSkillEligible:false}));
 const filings=institution.filings.filter(r=>day(r.filingDate)&&r.filingDate<asOf).map(r=>({id:r.id,holdingsRead:r.holdingsRead===true,decisionAuthorityVerified:false}));
 need(unique(tff.records,r=>r.marketCode+':'+r.scope+':'+r.observationDate),'TFF duplicate');
 const positions=tff.records.map(r=>{
  need(day(r.observationDate)&&day(r.scheduledReleaseDate)&&day(r.reviewedDate)&&r.observationDate<r.scheduledReleaseDate&&r.scheduledReleaseDate<=r.reviewedDate,'TFF dates');
  const dateCandidate=r.scheduledReleaseDate<asOf&&r.reviewedDate<=asOf;
  return {root:r.root,marketCode:r.marketCode,scope:r.scope,observationDate:r.observationDate,scheduledReleaseDate:r.scheduledReleaseDate,reviewedDate:r.reviewedDate,dateCandidate,observationInIndexRange:r.observationDate>=index.first&&r.observationDate<=index.last,reviewInIndexRange:r.reviewedDate>=index.first&&r.reviewedDate<=index.last,firstAvailabilityVerified:false,marketPolicyProbability:false,studyEligible:false};
 });
 return {format:'INVESTLAB_STORED_POLICY_CONSENSUS_COVERAGE_V1',classification:'stored-source-metadata-only',asOf,availabilityBasis:'published-date-screen-only-not-historical-availability',requirements,decisions:{statementSampleCount:statementDates.filter(d=>d<asOf).length,macroPolicySampleCount:macroPolicyDates.filter(d=>d<asOf).length,distinctDates:decisions,catalogTotalDates:catalogDecisionDates.length,excludedByDate:catalogDecisionDates.length-decisions.length},projections,forecast,filings,positions,indexRange:{first:index.first,last:index.last,officialCalendarVerified:false},blockers:{sameMeetingInstitutionPolicyForecasts:0,verifiedMarketPolicyExpectations:0,matchedThreeSourcePolicyWindows:0,verifiedIndexReactionWindows:0,verifiedForecastActionPairs:0,completeTffHistory:false},actualEmpiricalResults:null,firstAvailableVerified:false,modelEligible:false,rightsVerified:false,newProviderRequests:0,databaseWrites:0};
}
export function auditExisting(asOf='2026-12-15'){
 const dir=new URL('../docs/phase2/',import.meta.url),load=n=>JSON.parse(readFileSync(new URL(n,dir),'utf8'));
 return auditStoredPolicyConsensus({fomc:load('fomc-source-samples-20261215.json'),sep:load('sep-policy-samples-20261215.json'),institution:load('institution-evidence-samples-20261215.json'),tff:load('cftc-tff-source-sample-20261215.json'),macro:load('macro-release-samples-20261215.json'),index:load('recovered-index-scope-20261215.json'),packages:load('acceptance-workpackages-20261215.json')},{asOf});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(auditExisting(process.argv[2]),null,2));
