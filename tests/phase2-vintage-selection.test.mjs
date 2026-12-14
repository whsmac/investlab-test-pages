import test from 'node:test';
import assert from 'node:assert/strict';
import {selectObservationVintages as select} from '../src/analysis/phase2-vintage-selection.mjs';
const base={seriesId:'M2',observationDate:'2026-01-31',sourceId:'fixture',versionId:'v1',value:100,publishedAt:'2026-02-10T12:00:00Z',availableAt:'2026-02-10T12:00:00Z',evidenceRef:'fixture-v1',firstAvailableVerified:true};
const revision={...base,versionId:'v2',value:110,publishedAt:'2026-03-10T12:00:00Z',availableAt:'2026-03-10T12:00:00Z',evidenceRef:'fixture-v2'};
const early='2026-02-20T00:00:00Z', late='2026-03-20T00:00:00Z';
test('later revision cannot leak into earlier snapshot',()=>{const r=select([revision,base],early);assert.equal(r.selected[0].value,100);assert.equal(r.excluded['future-availability'],1);});
test('latest available revision is selected, originals unchanged',()=>{const r=select([Object.freeze(base),Object.freeze(revision)],late);assert.equal(r.selected[0].value,110);assert.equal(base.value,100);assert.equal(r.modelEligible,false);});
test('unknown and unverified availability fail closed',()=>{const r=select([{...base,firstAvailableVerified:false},{...base,availableAt:null}],early);assert.equal(r.selected.length,0);assert.equal(r.excluded['unverified-availability'],1);assert.equal(r.excluded['unknown-availability'],1);});
test('publication required and cannot follow availability',()=>{const r=select([{...base,publishedAt:null},{...base,publishedAt:'2026-02-11T00:00:00Z'}],early);assert.equal(r.selected.length,0);assert.equal(r.excluded['unknown-publication'],1);assert.equal(r.excluded['invalid-publication'],1);});
test('duplicates collapse, conflicting version is quarantined',()=>{assert.equal(select([base,{...base}],early).selected.length,1);const r=select([base,{...base,value:123}],early);assert.equal(r.selected.length,0);assert.equal(r.excluded['conflicting-version'],2);});
test('ambiguous revision ordering is not invented',()=>{const r=select([base,{...base,versionId:'v3'}],early);assert.equal(r.selected.length,0);assert.equal(r.excluded['ambiguous-latest'],2);});
test('missing latest value stays missing',()=>{const r=select([base,{...revision,value:null}],late);assert.equal(r.selected.length,0);assert.equal(r.excluded['missing-or-invalid-value'],2);});
test('separate source series and dates never overwrite each other',()=>{const r=select([base,{...base,sourceId:'other'},{...base,seriesId:'CPI'},{...base,observationDate:'2026-01-30'}],early);assert.equal(r.selected.length,4);});
test('bad identity, future observed date and invalid cutoff rejected',()=>{const r=select([{...base,observationDate:'2026-02-30'},{...base,observationDate:'2026-02-15'},{...base,sourceId:''}],early);assert.equal(r.selected.length,0);assert.equal(r.excluded['invalid-identity'],2);assert.equal(r.excluded['future-observation'],1);assert.throws(()=>select([], '2026-02-20'));});
test('equivalent timezones and exact cutoff',()=>{const r=select([base],'2026-02-10T21:00:00+09:00');assert.equal(r.selected.length,1);});

test('date review metadata distinguishes missing and invalid values without publishing values',()=>{
 const a=select([{...base,value:null},{...base,observationDate:'2026-01-30',value:'bad'}],early);
 assert.deepEqual(a.reviewGroups.map(g=>g.status),['invalid-value','missing-value']);
 assert.ok(a.reviewGroups.every(g=>!Object.hasOwn(g,'value')));
 const b=select([base,{...base}],early);
 assert.equal(b.reviewGroups[0].duplicateCount,1);
 assert.equal(b.reviewGroups[0].status,'numeric');
});
