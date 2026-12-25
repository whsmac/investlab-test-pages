import test from 'node:test';import assert from 'node:assert/strict';import {RECOVERED_INSTITUTIONS,PRIORITY_GROUPS,PRIORITY_DISCOVERY_LINKS,summarizeRecoveredInstitutions} from '../src/analysis/phase2-institution-registry.mjs';
test('recover 23 provider entries and four additions without equating them to unique institutions',()=>{const r=summarizeRecoveredInstitutions();assert.equal(r.initialEntries,23);assert.equal(r.additionalEntries,4);assert.equal(r.providerEntries,27);assert.equal(r.provisionalGroups,24);assert.equal(new Set(RECOVERED_INSTITUTIONS.map(s=>s.id)).size,27);assert.equal(r.originalReportsMatched,0);assert.equal(r.registryComplete,false);});
test('priority group and business units remain distinct; unverified routes disabled',()=>{assert.equal(PRIORITY_GROUPS.length,8);assert.equal(RECOVERED_INSTITUTIONS.filter(s=>s.groupId==='jpmorgan').length,3);assert.equal(RECOVERED_INSTITUTIONS.filter(s=>s.groupId==='bofa').length,2);assert.ok(RECOVERED_INSTITUTIONS.every(s=>!s.automaticTransportEnabled&&s.sourceUrl===null&&!s.originalReportVerified));});

test('eight discovery links map to correct provisional groups without granting rights',()=>{assert.equal(PRIORITY_DISCOVERY_LINKS.length,8);assert.deepEqual(new Set(PRIORITY_DISCOVERY_LINKS.map(x=>x.groupId)),new Set(PRIORITY_GROUPS));for(const x of PRIORITY_DISCOVERY_LINKS){assert.equal(RECOVERED_INSTITUTIONS.find(s=>s.id===x.providerId).groupId,x.groupId);assert.equal(new URL(x.url).protocol,'https:');assert.equal(x.rightsVerified,false);assert.equal(x.automaticTransportEnabled,false);}});

import {reviewOriginalReportList,ORIGINAL_REPORT_LIST_FORMAT} from '../src/analysis/phase2-institution-registry.mjs';
const report=(number,extra={})=>({number,providerId:'blackrock',providerName:'Fixture institution',title:'Fixture '+number,sourceUrl:'https://example.invalid/report/'+number,...extra});
const packet=reports=>({format:ORIGINAL_REPORT_LIST_FORMAT,listRef:'synthetic list fixture',reports});
test('input 26 report positions never become 26 verified institutional reports',()=>{
 const r=reviewOriginalReportList(packet(Array.from({length:26},(_,i)=>report(i+1))),{consent:true});
 assert.equal(r.declaredRows,26);assert.equal(r.provisionalGroups,1);assert.deepEqual(r.missingPositions,[]);
 assert.equal(r.originalReportsMatched,0);assert.equal(r.registryComplete,false);assert.equal(r.rightsVerified,false);assert.equal(r.automaticTransportEnabled,false);assert.equal(r.modelEligible,false);
});
test('missing slots, missing URL, unmapped provider and duplicate candidates remain visible',()=>{
 const r=reviewOriginalReportList(packet([report(3,{sourceUrl:null,providerId:null}),report(1,{title:' Same '.trim()}),report(2,{title:'SAME',sourceUrl:'https://example.invalid/report/1#page=2'})]),{consent:true});
 assert.deepEqual(r.missingPositions,Array.from({length:23},(_,i)=>i+4));assert.deepEqual(r.missingLinkPositions,[3]);assert.deepEqual(r.unmappedPositions,[3]);
 assert.deepEqual(r.repeatedLinks,[[1,2]]);assert.deepEqual(r.repeatedTitles,[[1,2]]);assert.deepEqual(r.rows.map(x=>x.number),[1,2,3]);assert.equal(r.rows[0].duplicateReview,true);
});
test('original-list consent, strict schema, unique numbering and safe URLs fail closed',()=>{
 assert.throws(()=>reviewOriginalReportList(packet([])));
 for(const x of [packet([report(1),report(1)]),packet([report(27)]),packet([report(1,{sourceUrl:'http://example.invalid'})]),packet([report(1,{sourceUrl:'https://user:pw@example.invalid'})]),packet([report(1,{providerId:'invented'})]),packet([report(1,{originalVerified:true})]),{...packet([]),automaticTransportEnabled:true}]){
  assert.throws(()=>reviewOriginalReportList(x,{consent:true}));
 }
});

import {HANSUK_REPORT_CAPTURE} from '../src/analysis/phase2-hansuk-report-capture-20261225.mjs';
import {reviewCapturedOriginalList} from '../src/analysis/phase2-institution-report-capture.mjs';
test('Hansuk 27-24 supplied 26 numbered titles and literal prefixes, no fabricated links or completed rights',()=>{
 const source=HANSUK_REPORT_CAPTURE,r=reviewCapturedOriginalList(source,{consent:true});
 assert.deepEqual(r.rows.map(v=>v.number),Array.from({length:26},(_,i)=>i+1));
 assert.equal(r.declaredRows,26);assert.equal(r.visiblePrefixes,26);assert.equal(r.declaredLinks,0);assert.equal(r.fullUrlVerifiedCount,0);
 assert.deepEqual(r.missingLinkPositions,r.rows.map(v=>v.number));
 assert.equal(r.attachmentCount,1);assert.equal(r.rows[0].attachments[0].title,'블랙록 차트팩');
 assert.equal(r.rows[8].sectionLabel,'금리·AI·자산배분을 더 깊게 볼 때');
 assert.equal(r.rows[16].sectionLabel,'기관별 관점과 자산별 전망을 더 비교할 때');
 assert.equal(r.rows[15].providerName,'JP모건 AM 아시아판');
 assert.equal(r.rows[25].title,'2027 Year-Ahead Outlook (공식 페이지, BofA 리서치 원본과 별개)');
 assert.equal(r.declaredMappedRows,25);assert.equal(r.distinctSuppliedLabels,25);assert.equal(r.mappedProviderCount,23);assert.equal(r.provisionalGroups,22);assert.deepEqual(r.unmappedPositions,[17]);assert.deepEqual(r.recoveredProviderIdsAbsent,[]);
 assert.equal(r.rows[16].providerName,'컬럼비아 스레드니들');
 assert.ok(r.rows.every(x=>x.sourceUrl===null&&x.visibleUrlPrefix.endsWith('...')&&!x.originalVerified&&!x.rightsVerified));
 assert.equal(r.postedDisplay,'18:19 · 2026. 12. 10.');
 for(const k of ['registryComplete','sourceReportsVerified','rightsVerified','sourceRightsVerified','screenshotBytesVerified','automaticTransportEnabled','modelEligible','scopeComplete'])assert.equal(r[k],false);
});
test('capture refuses invented complete address, missing/duplicate numbers, URL-looking prefix and unauthorized review',()=>{
 const source=HANSUK_REPORT_CAPTURE;assert.throws(()=>reviewCapturedOriginalList(source));
 for(const mutate of [x=>x.reports[0].sourceUrl='https://example.org/report',x=>x.reports[0].visibleUrlPrefix='https://example.org/report...',x=>x.reports[0].visibleUrlPrefix='example.org/report',x=>x.reports[1].number=1,x=>x.reports.pop(),x=>x.reports[0].attachments[0].sourceUrl='https://example.org/chart',x=>x.reports[0].originalVerified=true]){
  const copy=structuredClone(source);mutate(copy);assert.throws(()=>reviewCapturedOriginalList(copy,{consent:true}));
 }
});

import {HANSUK_REPORT_ACQUISITION} from '../src/analysis/phase2-hansuk-report-acquisition-20261225.mjs';
import {reviewApprovedReportAcquisition} from '../src/analysis/phase2-institution-acquisition-review.mjs';
test('Hansuk 08:23 bounded acquisition distinguishes 25 official targets, 20 attempts, private originals, gates and rights',()=>{
 const a=reviewApprovedReportAcquisition(HANSUK_REPORT_ACQUISITION,HANSUK_REPORT_CAPTURE,{consent:true});
 assert.equal(a.rows.length,26);assert.equal(a.officialUrls,25);assert.equal(a.unknownOriginalUrls,26);assert.equal(a.attemptedCount,20);
 assert.equal(a.originalResponses,16);assert.equal(a.privateFiles,6);
 assert.deepEqual(a.counts,{'retained-private':5,'rights-limited':11,'access-failed':3,'page-only':1,'restricted-not-attempted':5,'original-unconfirmed':1});
 assert.deepEqual(a.rows.filter(r=>r.acquisition.status==='restricted-not-attempted').map(r=>r.number),[10,11,12,15,17]);
 assert.equal(a.rows[1].acquisition.officialUrl,null);assert.ok(a.rows[1].acquisition.unconfirmedHub);assert.equal(a.rows[1].acquisition.document,null);
 assert.equal(a.rows[0].acquisition.document,null);assert.ok(a.rows[0].acquisition.followups.every(f=>f.http===200&&!f.pdfReceived));
 assert.equal(a.rows[4].acquisition.followups[0].attempted,false);assert.equal(a.rows[4].acquisition.followups[0].url,null);
 assert.equal(a.rows[19].acquisition.attachments[0].retainedPrivate,true);
 assert.ok(a.rows.every(r=>r.sourceUrl===null&&!r.acquisition.originalXHrefVerified));
 assert.ok(a.rows.filter(r=>r.acquisition.status==='rights-limited').every(r=>r.acquisition.document&&!r.acquisition.document.retainedPrivate));
 assert.equal(a.xHttp,403);assert.equal(a.registryComplete,false);assert.equal(a.sourceRightsVerified,false);assert.equal(a.modelEligible,false);
});
test('metadata guards reject false private retention, gate promotion, hub replacement, credential URL and duplicated report',()=>{
 const good=HANSUK_REPORT_ACQUISITION;
 assert.throws(()=>reviewApprovedReportAcquisition(good,HANSUK_REPORT_CAPTURE));
 for(const mutate of [
  x=>x.rows[7].document.retainedPrivate=true,x=>x.rows[0].status='retained-private',
  x=>x.rows[1].officialUrl=x.rows[1].unconfirmedHub,x=>x.rows[4].followups[0].url='https://example.org/download?apikey=test',
  x=>x.rows[2].number=1,x=>x.rows[9].attempted=true,x=>x.privateArchive.fileCount=7
 ]){const v=structuredClone(good);mutate(v);assert.throws(()=>reviewApprovedReportAcquisition(v,HANSUK_REPORT_CAPTURE,{consent:true}));}
});

import {reviewRetainedPublicationEvidence,RETAINED_PUBLICATION_EVIDENCE} from '../src/analysis/phase2-institution-publication-evidence.mjs';
test('private retained publication metadata is bound to every exact original, no attachment date substitution or first availability',()=>{
 const a=reviewApprovedReportAcquisition(HANSUK_REPORT_ACQUISITION,HANSUK_REPORT_CAPTURE,{consent:true});
 const review=reviewRetainedPublicationEvidence(a,{consent:true});
 assert.deepEqual([review.days,review.months,review.unknown,review.firstAvailableVerified],[3,2,1,0]);
 assert.equal(review.rows.find(r=>r.number===20&&r.part==='main').date,null);
 assert.equal(review.rows.find(r=>r.number===20&&r.part==='attachment').date,'2026-10');
 assert.equal(review.rows.find(r=>r.number===9).publisherTimestamp,null);
 assert.equal(review.rows.find(r=>r.number===6).modifiedTimestamp,'2026-12-01T16:48:44Z');
 assert.ok(review.rows.every(r=>r.firstAvailableAt===null&&r.privateOnly&&!r.forecastValuesExtracted));
 assert.throws(()=>reviewRetainedPublicationEvidence(a));
 const bad=structuredClone(RETAINED_PUBLICATION_EVIDENCE);bad[0].sha256='0'.repeat(64);
 assert.throws(()=>reviewRetainedPublicationEvidence(a,{consent:true,evidence:bad}));
 assert.throws(()=>reviewRetainedPublicationEvidence(a,{consent:true,evidence:RETAINED_PUBLICATION_EVIDENCE.slice(1)}));
});

import {HANSUK_REPORT_COMPLETE} from '../src/analysis/phase2-hansuk-report-complete-20261225.mjs';
import {reviewCompleteReportAcquisition} from '../src/analysis/phase2-institution-complete-acquisition.mjs';
test('Hansuk renewed scope retains exact 26 requested originals and 2 attachments; optional GS research is separate',()=>{
 const review=raw=>reviewCompleteReportAcquisition(raw,HANSUK_REPORT_ACQUISITION,HANSUK_REPORT_CAPTURE,{consent:true});
 const r=review(HANSUK_REPORT_COMPLETE);
 assert.deepEqual([r.mainCount,r.attachmentCount,r.pdfCount,r.webCount],[26,2,24,4]);
 assert.equal(r.files.filter(f=>f.sourceBasis==='existing-private-archive-exact').length,6);
 assert.equal(r.files.find(f=>f.number===13).priorShaMatches,false);
 assert.equal(r.optionalFullReport.http,503);assert.equal(r.optionalFullReport.status,'not-acquired');
 assert.ok(!r.sourceRightsVerified&&!r.xOriginalHrefExactVerified&&!r.automaticTransportEnabled&&!r.modelEligible&&!r.operationalAccepted);
 for(const mutate of [x=>x.files.pop(),x=>x.files[0].number=2,x=>x.files.find(f=>f.number===2).url='https://www.goldmansachs.com/insights/outlooks/2027-outlooks',x=>x.files[0].url='https://example.org/a?token=x',x=>x.privateArchive.saved=false,x=>x.files.find(f=>f.number===6).sha256='0'.repeat(64),x=>x.optionalFullReport.status='acquired']){
  const a=structuredClone(HANSUK_REPORT_COMPLETE);mutate(a);assert.throws(()=>review(a));
 }
});

import {HANSUK_REPORT_MUSE} from '../src/analysis/phase2-hansuk-report-muse-20261225.mjs';
import {reviewMuseReportConfirmation} from '../src/analysis/phase2-institution-muse-confirmation.mjs';
test('Muse 20 attachments retain 19 exact duplicates, full ING and 23 report groups without altering earlier archive or access failures',()=>{
 const run=x=>reviewMuseReportConfirmation(x,HANSUK_REPORT_COMPLETE,HANSUK_REPORT_CAPTURE,{consent:true});
 const r=run(HANSUK_REPORT_MUSE);
 assert.deepEqual([r.files.length,r.matchedCount,r.differentCount,r.currentMainCount,r.currentAttachmentCount,r.uniqueDocumentFiles,r.groupCount],[20,19,1,26,2,29,23]);
 assert.equal(r.currentIng.pages,46);assert.equal(r.historicalIng.pages,3);assert.notEqual(r.currentIng.sha256,r.historicalIng.sha256);
 assert.equal(r.ingFullReport.exactDownloadUrl,null);
 assert.deepEqual(r.groups.filter(g=>g.groupId==='jpmorgan').map(g=>g.number),[3,10,16]);
 assert.equal(r.groups.find(g=>g.number===17).groupId,'columbia-threadneedle');
 assert.equal(r.priorities.length,8);assert.deepEqual(r.priorities.filter(g=>!g.reportNumbers.length).map(g=>g.groupId),['deutsche-bank','citi']);
 assert.equal(r.additionalProviderIds.length,4);assert.equal(r.additionalResearchCandidates.length,4);
 assert.deepEqual(r.missing.map(f=>f.number),[2,5]);assert.equal(r.missing[1].reason,'direct-pdf-http-403');
 assert.ok(!r.sourceRightsVerified&&!r.xOriginalHrefExactVerified&&!r.firstAvailableVerified&&!r.automaticTransportEnabled&&!r.operationalAccepted&&!r.modelEligible);
 for(const mutate of [x=>x.files.pop(),x=>x.files[0].sha256='0'.repeat(64),x=>x.files.find(f=>f.number===13).pages=3,x=>x.files.find(f=>f.number===17).personalLibraryListed=false,x=>x.missing[1].reason='acquired',x=>x.ingFullReport.exactDownloadUrl='https://example.invalid',x=>x.rightsVerified=true]){
  const v=structuredClone(HANSUK_REPORT_MUSE);mutate(v);assert.throws(()=>run(v));
 }
});

import {PRIVATE_PUBLICATION_METADATA} from '../src/analysis/phase2-institution-publication-metadata-20261225.mjs';
import {reviewPrivatePublicationRegister} from '../src/analysis/phase2-institution-publication-register.mjs';
test('all 29 current and historical private document editions carry exact source, date and receipt status without inferring first availability',()=>{
 const muse=reviewMuseReportConfirmation(HANSUK_REPORT_MUSE,HANSUK_REPORT_COMPLETE,HANSUK_REPORT_CAPTURE,{consent:true});
 const review=x=>reviewPrivatePublicationRegister(x,HANSUK_REPORT_COMPLETE,muse,{consent:true});
 const r=review(PRIVATE_PUBLICATION_METADATA),find=(n,part='main',version='current')=>r.rows.find(x=>x.number===n&&x.part===part&&x.version===version);
 assert.deepEqual([r.rows.length,r.mainCount,r.attachmentCount,r.historicalCount,r.days,r.months,r.unknown],[29,26,2,1,8,7,14]);
 assert.deepEqual([r.independentMatches,r.archiveOnly,r.museOnly,r.sourceUrlUnknown,r.firstAvailableVerified],[19,9,1,1,0]);
 assert.equal(find(2).date,'2026-11-16');assert.equal(find(2).publisherTimestamp,null);
 assert.equal(find(13).sourceUrl,null);assert.equal(find(13).date,'2026-11-03');assert.equal(find(13,'main','historical-summary').date,'2026-11-10');assert.ok(find(13,'main','historical-summary').sourceUrl);
 assert.equal(find(1).date,null);assert.equal(find(1,'attachment').date,'2026-12');
 assert.equal(find(12).date,'2026-11');assert.equal(find(12).firstUseDate,'2026-11-30');assert.equal(find(24).date,null);assert.equal(find(24).nonPublication.date,'2026-10');
 assert.equal(find(20).date,null);assert.equal(find(20,'attachment').date,'2026-10');
 assert.ok(r.rows.every(x=>x.firstAvailableAt===null&&!x.rightsVerified&&!x.forecastValuesExtracted&&x.privateOnly&&x.originalRetained));
 assert.ok(!r.modelEligible&&!r.operationalAccepted&&!r.sourceRightsVerified);
 assert.throws(()=>reviewPrivatePublicationRegister(PRIVATE_PUBLICATION_METADATA,HANSUK_REPORT_COMPLETE,muse));
 for(const mutate of [
  x=>x.rows.pop(),x=>x.rows[0].sha256='0'.repeat(64),
  x=>x.rows.find(f=>f.number===20&&f.part==='main').date='2026-10',
  x=>x.rows.find(f=>f.number===13&&f.version==='current').version='historical-summary',
  x=>x.rows.find(f=>f.number===2).publisherTimestamp='2026-11-16T00:00:00Z',
  x=>x.rows.find(f=>f.number===19).date='2026-02-30',
  x=>x.rows.find(f=>f.number===19).page=999,
  x=>x.rows.find(f=>f.number===12).firstUsePage=99,
  x=>x.rows.find(f=>f.number===24).date='2026-10',
  x=>x.rows.find(f=>f.number===6).date='2026-11-19',
  x=>x.rows.find(f=>f.number===13&&f.version==='current').sourceUrl='https://example.invalid/summary',
 ]){const a=structuredClone(PRIVATE_PUBLICATION_METADATA);mutate(a);assert.throws(()=>review(a));}
});
