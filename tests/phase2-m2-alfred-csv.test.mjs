import test from 'node:test';
import assert from 'node:assert/strict';
import {M2_ARCHIVE_HEADER as H,importM2RealTimeCsv as imp,selectM2ArchiveDate as select} from '../src/analysis/phase2-m2-alfred-csv.mjs';
const metadata={datasetClass:'synthetic',rightsStatus:'synthetic-only',seriesId:'M2SL',sourceId:'ALFRED:M2SL',unit:'USD-billions',frequency:'monthly',seasonalAdjustment:'seasonally-adjusted',fileCreatedDate:'2026-12-10',evidenceRef:'synthetic-readme',declaredVintageDates:['1999-12-01','2026-02-24','2026-03-24','2026-04-28']};
const csv=rows=>H+'\n'+rows.join('\n')+'\n';
const raw=csv(['1999-01-01,1,1999-12-01,9999-12-31','2026-01-01,100,2026-02-24,2026-03-23','2026-01-01,110,2026-03-24,9999-12-31','2026-02-01,.,2026-03-24,9999-12-31']);
test('exact existing archive format, 2000 cutoff, archive dates only, revised past snapshot not overwritten',()=>{
 const a=imp(raw,metadata);assert.equal(a.excludedBefore2000,1);assert.equal(a.rows.length,3);
 assert.equal(select(a,'2026-02-24').observations[0].value,100);assert.equal(select(a,'2026-03-24').observations[0].value,110);
 assert.equal(select(a,'2026-03-24').observations[1].status,'explicit-missing');
 for(const d of ['1999-12-01','2026-03-23','2026-12-11'])assert.throws(()=>select(a,d));
 for(const r of a.rows){assert.equal(r.publishedAt,null);assert.equal(r.firstAvailableVerified,false);}
 assert.equal(a.actualTimelineEligible,false);assert.equal(select(a,'2026-02-24').modelEligible,false);
});
test('wrong header, malformed row, duplicate/overlap, invalid date or future vintage rejected',()=>{
 for(const c of [raw.replace('M2SL','M1SL'),csv(['2026-01-02,1,2026-02-24,9999-12-31']),csv(['2026-01-01,NaN,2026-02-24,9999-12-31']),csv(['2026-01-01,1,2026-02-24,2026-02-23']),csv(['2026-01-01,1,2026-12-11,9999-12-31']),csv(['2026-01-01,1,2026-02-24,9999-12-31','2026-01-01,2,2026-03-24,9999-12-31'])])assert.throws(()=>imp(c,metadata));
});
test('metadata source-specific rights and exact series, explicit vintage date list guard',()=>{
 for(const m of [{datasetClass:'observed'},{seriesId:'M1SL'},{declaredVintageDates:['2026-04-28','2026-03-24']},{declaredVintageDates:['2026-12-11']},{unit:'USD'}])assert.throws(()=>imp(raw,{...metadata,...m}));
 const a=imp(raw,{...metadata,datasetClass:'observed',existingUpload:true,sourceIdentityVerified:true,rightsStatus:'a01-offline-point-in-time-confirmed',rightsEvidenceRef:'fixture-rights'});
 assert.equal(a.sourceRightsIndependentlyVerified,false);assert.equal(a.firstAvailableVerified,false);
});
test('date-level gaps and interval outside declared range do not invent observations',()=>{
 const a=imp(csv(['2026-01-01,100,2026-02-24,2026-03-23','2026-01-01,110,2026-04-28,9999-12-31','2026-10-01,123,2026-11-24,9999-12-31']),metadata);
 assert.equal(a.outsideDeclaredRange,1);assert.equal(select(a,'2026-03-24').observations[0].status,'not-covered');
 assert.equal(select(a,'2026-03-24').observations[0].value,null);
});
