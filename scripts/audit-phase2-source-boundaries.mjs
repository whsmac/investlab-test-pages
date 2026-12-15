// Cross-stage evidence boundary audit, offline metadata only. No provider or operational actions.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from './audit-phase2-requirements.mjs';

const need=(condition,message)=>{if(!condition)throw Error(message)};
const closed=(obj,keys,label)=>{for(const key of keys)need(obj[key]===false,label+': '+key+' must remain false')};
export const evidenceFiles={
 original:'official-acquisition-result',
 renewal:'official-acquisition-renewal-result',
 upload:'macro-upload-review',
 alignment:'macro-index-date-alignment',
 release:'macro-release-coverage',
 index:'recovered-index-scope',
 sec:'sec-bounded-official-review',
 timing:'sec-filing-timing-coverage',
 credit:'credit-issuer-coverage',
 routing:'residual-work-routing'
};
export function reviewSourceBoundaries(e,trace){
 const {original,renewal,upload,alignment,release,index,sec,timing,credit,routing}=e;
 const rows=parseQuotedCsv(trace).slice(1);
 need(rows.length===587&&new Set(rows.map(r=>r[0])).size===587&&requirementTextFingerprint(trace)===APPROVED_BASELINE_SHA256,'canonical requirements');
 const status=Object.fromEntries(['부분 구현','미확인','대체됨'].map(k=>[k,rows.filter(r=>r[7]===k).length]));
 need(status['부분 구현']===535&&status['미확인']===51&&status['대체됨']===1&&rows.every(r=>r[13]!=='완료'),'canonical status');
 need(routing.items.length===51&&new Set(routing.items.map(x=>x.id)).size===51&&routing.items.every(x=>rows.some(r=>r[0]===x.id&&r[7]==='미확인')&&x.actualComplete===false)&&routing.operationalDeferred===57,'routing');
 // Historical automated attempts and later supplied attachments are separate evidence classes.
 need(original.originalFilesAcquired===0&&renewal.totals.originalFilesAcquired===0&&renewal.totals.originalBytes===0,'direct original acquisition');
 need(renewal.authorization.oneTime===true&&renewal.authorization.executed===true&&renewal.authorization.renewalAutomaticallyAuthorized===false&&renewal.authorization.recurring===false,'macro permission closed');
 closed(original,['actualRawHashVerified','firstAvailableVerified','calendarVerified','sourceRightsFullyVerified','modelEligible','dbApply','testDeploy','rawGitPublication','recurringSchedule'],'initial acquisition');
 closed(renewal,['sourceIdentityVerified','firstAvailableVerified','calendarVerified','rightsFullyVerified','modelEligible'],'renewal');
 const files=new Map(upload.files.map(f=>[f.kind,f]));
 need(upload.files.length===3&&files.size===3&&['nominal','real','unemployment'].every(k=>files.has(k)),'attachment types');
 need(upload.files.every(f=>/^[0-9a-f]{64}$/.test(f.sha256)&&Number.isInteger(f.bytes)&&f.bytes>0)&&new Set(upload.files.map(f=>f.sha256)).size===3,'recorded attachment digests');
 need(files.get('nominal').rows===238&&files.get('real').rows===238&&files.get('unemployment').rows===35&&upload.pairedYieldDates===238&&upload.unmatchedYieldDates===0,'attachment coverage');
 need(upload.unemploymentNumericMonths===34&&upload.unemploymentMissingMonths.join() === '2025-10'&&release.missingMonths.join() === '2025-10'&&release.counts.months===35&&release.counts.numeric===34&&release.counts.missing===1,'missing month consistency');
 need(release.counts.verifiedFirstReleaseValues===0&&release.counts.eligibleHistoricalValues===0&&release.counts.dailyYieldDatesWithoutVerifiedFirstAvailability===upload.pairedYieldDates,'release evidence gate');
 closed(upload,['sourceAuthenticityVerified','firstAvailableVerified','officialCalendarVerified','modelEligible','rawFilesPublished','persistentBackupVerified'],'attachments');
 need(upload.predictiveStudyResults===null&&upload.actualRequirementsPromoted===0&&upload.databaseWrites===0,'attachment results');
 closed(release,['officialCalendarVerified','sourceRightsVerified','firstAvailableVerified','modelEligible'],'release metadata');
 need(release.actualMarketReturns===null&&release.actualPredictionResults===null,'release results');
 need(index.commonDates===5032&&alignment.indexCommonDates===index.commonDates&&alignment.indexLast===index.last&&alignment.yieldCommonDates===upload.pairedYieldDates,'date alignment sources');
 need(alignment.commonDates+alignment.yieldOnlyWithinIndexRange.length+alignment.yieldAfterIndexCutoff.length===alignment.yieldCommonDates&&alignment.commonDates+alignment.indexOnlyWithinYieldRange.length===alignment.indexDatesInYieldRange,'date alignment accounting');
 closed(index.gates,['officialCalendarVerified','publisherOriginalVerified','rightsVerified','firstAvailableVerified','actualBacktestPerformed','modelEligible','sharedPublicationAllowed'],'index');
 closed(alignment,['officialCalendarVerified','sourceRightsVerified','firstAvailableVerified','modelEligible'],'alignment');
 need(index.gates.actualStudyResults===null&&alignment.actualMarketReturns===null&&alignment.actualPredictiveResults===null,'index results');
 need(sec.scope.oneTimeReviewClosed===true&&sec.scope.recurringCollection===false&&sec.scope.approvedMaxAccessions===27&&sec.scope.uniqueAccessionsReviewed===27,'SEC scope closed');
 need(sec.filings.length===27&&new Set(sec.filings.map(f=>f.accession)).size===27&&sec.filings.every(f=>f.indexReviewed===true&&f.rawBytesSaved===false&&f.sha256===null&&f.firstAvailableAt===null),'SEC evidence classification');
 need(sec.totals.indexReviewed===timing.total&&sec.totals.revenueCompared===timing.statementCompared&&sec.totals.indexOnly+sec.totals.revenueCompared===sec.totals.indexReviewed&&sec.totals.originalFilesSaved===0&&sec.totals.rawSha256Verified===0&&timing.rawFilesSaved===0&&timing.firstAvailableVerifiedCount===0,'SEC timing coverage');
 need(sec.metaRevenue.quarter2Direct-sec.metaRevenue.quarter2Derived===sec.metaRevenue.difference&&sec.metaRevenue.roundingCompatible===true&&sec.metaRevenue.sourceCandidateConflictRetained===true,'META candidate difference');
 closed(sec.metaRevenue,['roundingCauseVerified','rawPrecisionVerified','selectionAuthorized'],'META');
 closed(sec,['allOriginalFilingsReconciled','firstAvailableVerified','modelEligible'],'SEC');
 closed(timing,['modelEligible','selectionAuthorized'],'filing timing');
 need(sec.actualEmpiricalResults===null&&timing.actualMarketReturns===null,'SEC results');
 need(credit.actualIssuerInputsVerified===0&&credit.actualRefinancingEligible===0&&credit.actualDefaultEligible===0&&credit.predictiveResults===null,'issuer input evidence');
 closed(credit,['aiSpecificCapexVerified','ttmValuesSelected','firstAvailableVerified','modelEligible'],'issuer credit');
 need([upload,alignment,release,index,sec,timing,credit].every(x=>x.databaseWrites===0),'no database writes');
 return {classification:'recorded-evidence-boundaries-only',canonical:{total:rows.length,partial:status['부분 구현'],unconfirmed:status['미확인'],superseded:status['대체됨'],accepted:0},
 macro:{directOriginalFiles:original.originalFilesAcquired+renewal.totals.originalFilesAcquired,userSuppliedFiles:files.size,pairedYieldDates:upload.pairedYieldDates,numericUnemploymentMonths:upload.unemploymentNumericMonths,missingMonths:upload.unemploymentMissingMonths.slice(),verifiedHistoricalReleaseValues:release.counts.eligibleHistoricalValues,repeatCollectionAuthorized:false},
 index:{observedCommonDates:index.commonDates,macroAlignedDates:alignment.commonDates,officialCalendarVerified:false,backtestEligible:false},
 sec:{reviewedAccessions:sec.totals.indexReviewed,statementComparisons:sec.totals.revenueCompared,rawOriginals:sec.totals.originalFilesSaved,verifiedFirstAvailable:timing.firstAvailableVerifiedCount,metaDifferenceUsdMillions:sec.metaRevenue.difference,metaCauseVerified:false,repeatCollectionAuthorized:false},
 credit:{verifiedIssuerInputs:credit.actualIssuerInputsVerified,refinancingEligible:credit.actualRefinancingEligible,defaultEligible:credit.actualDefaultEligible},
 actualEmpiricalResults:null,actualAcceptanceVerified:false,modelEligible:false,executionAuthorized:false,operationalDeferred:57,newProviderRequests:0,databaseWrites:0};
}
export function loadBoundaryEvidence(){
 const dir=new URL('../docs/phase2/',import.meta.url);
 return {e:Object.fromEntries(Object.entries(evidenceFiles).map(([key,name])=>[key,JSON.parse(readFileSync(new URL(name+'-20261215.json',dir),'utf8'))])),trace:readFileSync(new URL('requirements-traceability.csv',dir),'utf8')};
}
export function auditSourceBoundaries(){const {e,trace}=loadBoundaryEvidence();return reviewSourceBoundaries(e,trace)}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(auditSourceBoundaries(),null,2));
