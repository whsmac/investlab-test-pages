import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {BLS_LOCAL_METADATA} from '../src/analysis/phase2-institution-bls-local-catalog.mjs';
import {reconcileBlsReleaseMetadata,BLS_UNEMPLOYMENT_DEFINITION as s} from '../src/analysis/phase2-institution-bls-release-reconciliation.mjs';
const load=p=>JSON.parse(readFileSync(new URL('../docs/phase2/'+p,import.meta.url),'utf8'));
const opts={consent:true,asOf:'2024-10-01T00:00:00Z',releaseSamples:load('macro-release-samples-20261215.json'),alfredEvidence:load('alfred-source-release-evidence-20261215.json'),laborSources:load('labor-price-productivity-sources-20261215.json')};
// Numeric values are deliberately synthetic; only metadata is drawn from archived repository evidence.
function fixture(period='2020-02',sourceUrl='https://www.bls.gov/news.release/archives/empsit_03062020.htm',publishedAt='2020-03-06T13:30:00Z',cutoffAt='2020-03-05T00:00:00Z'){
 const f={id:'f',institution:'fixture',seriesId:s.id,period,scenario:'base',value:1,publishedAt:cutoffAt,availableAt:cutoffAt,sourceUrl:'https://example.org/f',sourceVersion:'fixture'};
 const r={id:'r',seriesId:s.id,period,edition:1,value:2,publishedAt,availableAt:publishedAt,sourceUrl,sourceVersion:'fixture'};
 return {format:'INVESTLAB_INSTITUTION_MACRO_LOCAL_V1',classification:'synthetic',series:[{...s}],windows:[{id:'w',institution:f.institution,seriesId:s.id,period,scenario:'base',cutoffAt}],forecasts:[f],releases:[r]};
}
test('existing BLS embargo metadata matches equivalent timezone but never authenticates values',()=>{
 const x=reconcileBlsReleaseMetadata(fixture(),opts);assert.deepEqual(x.reviewedCatalogPeriods,['2020-02','2020-03','2024-08']);assert.equal(x.counts['release-metadata-match'],1);assert.equal(x.rows[0].archiveReissuedDate,'2020-09-23');assert.equal(x.paired[0].firstMetadataStatus,'release-metadata-match');assert.equal(x.sourceValuesVerified,false);assert.equal(x.firstAvailableVerified,false);assert.equal(x.actualEvaluatedPairs,0);assert.equal(x.modelEligible,false);assert.equal(x.correctionNotice.affectedPeriodsVerified,false);assert.equal(Object.hasOwn(x.rows[0],'value'),false);
 const a=fixture('2024-08','https://www.bls.gov/news.release/archives/empsit_09062024.htm','2024-09-06T08:30:00-04:00','2024-09-05T00:00:00Z');assert.equal(reconcileBlsReleaseMetadata(a,opts).counts['release-metadata-match'],1);
});
test('wrong time, URL, definition, absent period and later revision do not get promoted',()=>{
 let a=fixture();a.releases[0].publishedAt='2020-03-06T13:29:00Z';assert.equal(reconcileBlsReleaseMetadata(a,opts).counts['release-metadata-mismatch'],1);
 a=fixture();a.releases[0].sourceUrl='https://example.org/empsit_03062020.htm';assert.equal(reconcileBlsReleaseMetadata(a,opts).counts['release-metadata-mismatch'],1);
 a=fixture();a.series[0].seasonalAdjustment='NSA';assert.equal(reconcileBlsReleaseMetadata(a,opts).counts['definition-mismatch'],1);
 a=fixture('2020-01');assert.equal(reconcileBlsReleaseMetadata(a,opts).counts['no-reviewed-release-sample'],1);
 a=fixture();a.releases.push({...a.releases[0],id:'r2',edition:2,publishedAt:'2020-09-23T13:30:00Z',availableAt:'2020-09-23T13:30:00Z'});const x=reconcileBlsReleaseMetadata(a,opts);assert.equal(x.counts['revision-not-established'],1);assert.equal(x.paired[0].latestMetadataStatus,'revision-not-established');
});
test('cutoff prevents later release and correction evidence; consent and ambiguous catalog rejected',()=>{
 const a=fixture(),x=reconcileBlsReleaseMetadata(a,{...opts,asOf:'2020-03-05T12:00:00Z'});assert.equal(x.declaredReleases,0);assert.equal(x.correctionNotice,null);assert.deepEqual(x.reviewedCatalogPeriods,[]);
 assert.throws(()=>reconcileBlsReleaseMetadata(a,{...opts,consent:false}));const e=structuredClone(opts.alfredEvidence);e.releases.push(e.releases[0]);assert.throws(()=>reconcileBlsReleaseMetadata(a,{...opts,alfredEvidence:e}));
});

test('static browser catalog equals the reviewed repository subset; reissue not shown before date boundary',()=>{
 const {releaseSamples:a,alfredEvidence:b,laborSources:c}=opts;
 assert.deepEqual(BLS_LOCAL_METADATA,{releaseSamples:{format:a.format,historyComplete:a.historyComplete,firstAvailableVerified:a.firstAvailableVerified,records:a.records.filter(x=>x.kind==='employment')},alfredEvidence:{format:b.format,releases:b.releases.filter(x=>x.indicatorId==='I18'&&x.seriesId==='UNRATE'),gates:{actualTimelineEligible:b.gates.actualTimelineEligible}},laborSources:{format:c.format,sources:c.sources.filter(x=>x.id==='UNEMP'),knownCorrection:c.knownCorrection}});
 const x=reconcileBlsReleaseMetadata(fixture(),{...opts,asOf:'2020-03-07T00:00:00Z'});assert.equal(x.rows[0].archiveReissuedDate,null);assert.equal(x.rows[0].status,'release-metadata-match');
});
test('availability appears only from the declared instant',()=>{
 const a=fixture(),r=a.releases[0],at=asOf=>reconcileBlsReleaseMetadata(a,{...opts,asOf}).rows[0].declaredAvailabilityAt;
 r.availableAt='2020-03-10T09:00:00+09:00';
 assert.equal(at('2020-03-09T23:59:59.999Z'),null);
 assert.equal(at('2020-03-10T00:00:00Z'),r.availableAt);
 r.availableAt=null;assert.equal(at(opts.asOf),null);
});
test('date-only notices wait through the final millisecond UTC',()=>{
 const at=asOf=>reconcileBlsReleaseMetadata(fixture(),{...opts,asOf});
 assert.equal(at('2020-09-23T23:59:59.999Z').rows[0].archiveReissuedDate,null);
 assert.equal(at('2020-09-24T00:00:00Z').rows[0].archiveReissuedDate,'2020-09-23');
 assert.equal(at('2024-01-10T23:59:59.999Z').correctionNotice,null);
 assert.equal(at('2024-01-11T00:00:00Z').correctionNotice.dateLabel,'2024-01-10');
 const laborSources=structuredClone(opts.laborSources);laborSources.knownCorrection.dateLabel='2024-02-31';
 assert.throws(()=>reconcileBlsReleaseMetadata(fixture(),{...opts,laborSources}),/correction metadata/);
});
test('URL and release instant compare independently only for matching definitions',()=>{
 const a=fixture(),r=a.releases[0],pair=()=>{const x=reconcileBlsReleaseMetadata(a,opts).rows[0];return [x.urlMatches,x.timeMatches]};
 r.publishedAt='2020-03-06T08:30:00-05:00';assert.deepEqual(pair(),[true,true]);
 r.sourceUrl='https://example.org/other';assert.deepEqual(pair(),[false,true]);
 r.publishedAt='2020-03-06T13:29:00Z';assert.deepEqual(pair(),[false,false]);
 a.series[0].seasonalAdjustment='NSA';assert.deepEqual(pair(),[null,null]);
});
