import test from 'node:test';
import assert from 'node:assert/strict';
import {EXTRACT_RECONCILIATION as R,reconcilePinnedExtract,extractConflictDates} from '../src/analysis/phase2-extract-reconciliation.mjs';
import {extractInventory} from '../src/analysis/phase2-official-extract-view.mjs';
const ownerId='synthetic';
const doc=(key,rows)=>({user_id:ownerId,module:'research_reference',revision:1,document_key:key,payload:{format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',scope:'private-descriptive-only',sourceProvider:'U.S. Department of the Treasury',seriesId:'TREASURY_REAL',sourceUrl:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_real_yield_curve_rates',rightsUrl:'https://www.copyright.gov/title17/92chap1.html',rightsBasis:'fixture',vintageClass:'fixture',sourceSha256:'a'.repeat(64),unit:'percent',frequency:'daily',rowFields:['observationDate','5 YR','7 YR','10 YR','20 YR','30 YR'],rows,publishedAt:null,verifiedAvailableAt:null,collectedAt:null,historicalPointInTimeEligible:false,modelEligible:false}});
const date='2026-01-21',fixture=doc('fixture',[[date,'1','1','2.00','1','1']]);
const packet=value=>({classification:'pinned-official-table-extract-local',sha256:R.checkpointSha256,modelEligible:false,firstAvailableVerified:false,series:{I07:[],I08:[],I09:[{date,value}],I18:[]}});
test('exact numeric equivalence does not select or promote source',()=>{
 const v=reconcilePinnedExtract(packet('2.0'),[fixture],{ownerId});assert.equal(v.summaries.I09.matched,1);assert.equal(v.sourceSelected,false);assert.equal(v.modelEligible,false);assert.equal(v.actualEmpiricalWindows,0);
});
test('conflict, absent, and competing source vintages are distinguished',()=>{
 assert.equal(reconcilePinnedExtract(packet('3'),[fixture],{ownerId}).blocked[0].reason,'transcription-source-conflict');
 assert.equal(reconcilePinnedExtract(packet('2'),[],{ownerId}).blocked[0].reason,'source-observation-absent');
 assert.equal(reconcilePinnedExtract(packet('2'),[fixture,doc('other',[[date,'1','1','2.1','1','1']])],{ownerId}).blocked[0].reason,'source-vintage-ambiguous');
});
test('reject wrong owner and unpinned evidence',()=>{
 assert.throws(()=>reconcilePinnedExtract(packet('2'),[fixture],{ownerId:'other'}));assert.throws(()=>reconcilePinnedExtract({...packet('2'),sha256:'x'},[fixture],{ownerId}));
});
test('only six real yield dates in known range; source inventory exposes unresolved metadata',()=>{
 assert.equal(extractConflictDates('I09','2000-01-01','2026-12-21').length,6);
 assert.deepEqual(extractConflictDates('I09','2026-01-01','2026-01-31'),['2026-01-21','2026-01-28']);
 assert.deepEqual(extractConflictDates('I07','2000-01-01','2026-12-21'),[]);
 const r=extractInventory('2026-01-01','2026-12-15');assert.equal(r.rows.find(x=>x.indicatorId==='I09').conflictDates.length,4);assert.equal(r.reconciliation.sourceSelected,false);assert.equal(r.modelEligible,false);
});
