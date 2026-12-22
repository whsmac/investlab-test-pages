import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewShockReleases} from '../src/analysis/phase2-shock-releases.mjs';
const date='2024-01-10';
const record=(d,value,when=d)=>({seriesId:'I13',sourceId:'fixture',observationDate:d,value,
 versionId:when,publishedAt:d+'T10:00:00Z',availableAt:when+'T12:00:00Z',firstAvailableVerified:true,evidenceRef:'fixture'});
const base=[record('2024-01-07',4),record('2024-01-08',3)];
const packet=records=>({anchors:[{date}],comparisonDate:'2024-01-18',rules:[{indicatorId:'I13',direction:'increasing'}],
 risk:{bindings:[{seriesId:'I13',sourceId:'fixture',unit:'bp',maxAgeDays:20}],records}});
const view=records=>reviewShockReleases(packet(records),date)[0];
const point=(r,n)=>r.points.find(p=>p.offset===n);
test('a correction to the older value changes direction only once it becomes available',()=>{
 const revised={...record('2024-01-07',1,'2024-01-11'),publishedAt:'2024-01-09T17:00:00Z'};
 const r=view([...base,revised]);
 assert.deepEqual(r.points.filter(p=>p.offset<=0),view(base).points.filter(p=>p.offset<=0));
 assert.equal(r.firstMatch,'D+1');assert.deepEqual(r.preEventMatches,[]);
 assert.equal(point(r,1).update,'prior-revision');assert.equal(point(r,1).inputDate,'2024-01-07');
 assert.equal(point(r,1).availabilityPhase,'after');assert.equal(point(r,7).update,'carried');
 assert.equal(r.points.at(-1).offset,7);assert.equal(r.modelEligible,false);
});
test('UTC instant, not displayed date, determines day. Unverified and foreign sources cannot override',()=>{
 const next={...record('2024-01-09',8),availableAt:'2024-01-11T08:59:59+09:00'};
 const r=view([...base,next,{...record(date,0),firstAvailableVerified:false},{...record(date,2),sourceId:'other'}]);
 assert.equal(r.firstMatch,'D0');assert.equal(point(r,0).availabilityPhase,'same-day');
 assert.equal(point(r,-1).state,'different');
 assert.equal(view([...base,{...next,availableAt:'2024-01-11T09:00:00+09:00'}]).firstMatch,'D+1');
});
test('conflicting revisions, stale data and missing prior do not turn into opposing signals',()=>{
 const r=view([...base,{...base[1],value:10}]);
 assert.equal(point(r,-1).reason,'latest-unusable');
 assert.equal(point(view([base[1]]),0).reason,'missing-prior');
 const p=packet(base);p.risk.bindings[0].maxAgeDays=1;
 assert.equal(point(reviewShockReleases(p,date)[0],0).reason,'stale-observation');
 p.rules=[{indicatorId:'I10',direction:'increasing'}];assert.deepEqual(reviewShockReleases(p,date),[]);
});
test('comparison day excluded and checkpoints stop at research floor',()=>{
 const p=packet([]);p.anchors=[{date:'2000-01-01'}];p.comparisonDate='2000-01-02';
 assert.deepEqual(reviewShockReleases(p,'2000-01-01')[0].points.map(x=>x.label),['D0']);
});
