import test from 'node:test';import assert from 'node:assert/strict';
import {buildRiskTimeline} from '../src/analysis/phase2-risk-timeline.mjs';
const instant=d=>d+'T22:00:00Z';
const row=(d,value,available=d,version='v1',extra={})=>({seriesId:'I10',sourceId:'synthetic-vix',versionId:version,value,observationDate:d,publishedAt:instant(available),availableAt:instant(available),evidenceRef:'synthetic-fixture',firstAvailableVerified:true,...extra});
const bindings=[{seriesId:'I10',sourceId:'synthetic-vix',unit:'index points',maxAgeDays:5}];
const config=(...dates)=>({checkpoints:dates.map(d=>({label:d,asOf:instant(d)})),bindings});
const v=(r,n=0)=>r.snapshots[n].indicators.find(i=>i.id==='I10');
test('registry complete at every checkpoint; no source binding is not zero risk',()=>{const r=buildRiskTimeline([],config('2020-01-01','2020-01-02'));assert.equal(r.snapshots[0].indicators.length,40);assert.equal(r.snapshots[0].domains.length,16);assert.equal(v(r).status,'no-eligible-vintage');assert.equal(r.snapshots[0].indicators[0].status,'unbound-source');assert.ok(r.snapshots.every(s=>s.domains.every(d=>d.riskScore===null&&d.availableForReview+d.stale+d.unavailable===d.expected)));});
test('late releases and revisions are not available at earlier cutoffs',()=>{const rows=[row('2020-01-01',10),row('2020-01-02',12,'2020-01-03'),row('2020-01-01',99,'2020-01-04','v2')];const r=buildRiskTimeline(rows,config('2020-01-02','2020-01-03','2020-01-04'));assert.equal(v(r).latest.value,10);assert.equal(v(r,1).prior.value,10);assert.equal(v(r,1).change,2);assert.equal(v(r,2).prior.value,99);assert.equal(v(r,2).rawDirection,'decreasing');assert.equal(v(r,2).riskDirection,null);assert.equal(v(r,2).modelEligible,false);});
test('missing or conflicting latest observation is not replaced by an older value',()=>{const a=row('2020-01-01',10),b=row('2020-01-02',null);assert.equal(v(buildRiskTimeline([a,b],config('2020-01-02'))).status,'latest-unusable');const c=row('2020-01-02',15);assert.equal(v(buildRiskTimeline([a,c,{...c,value:16}],config('2020-01-02'))).status,'latest-unusable');});
test('explicit sources only; unverified rows excluded; raw streak and rate remain descriptive',()=>{const rows=[row('2020-01-01',10),row('2020-01-03',12),row('2020-01-05',16),row('2020-01-06',100,'2020-01-06','v1',{firstAvailableVerified:false}),row('2020-01-06',500,'2020-01-06','v1',{sourceId:'other'})];const r=buildRiskTimeline(rows,config('2020-01-06','2020-01-12'));assert.equal(r.otherSourceRecords,1);const a=v(r);assert.equal(a.latest.value,16);assert.equal(a.changePerCalendarDay,2);assert.equal(a.streakStartDate,'2020-01-01');assert.equal(a.streakObservations,3);assert.equal(a.streakCalendarDays,4);assert.equal(v(r,1).status,'stale-observation');assert.equal(v(r,1).riskDirection,null);});
test('invalid immediate prior breaks rate; negative base does not produce percentage',()=>{const rows=[row('2020-01-01',10),row('2020-01-02',null),row('2020-01-03',20)];assert.equal(v(buildRiskTimeline(rows,config('2020-01-03'))).prior,null);const a=v(buildRiskTimeline([row('2020-01-01',-2),row('2020-01-02',-1)],config('2020-01-02')));assert.equal(a.change,1);assert.equal(a.changePct,null);});
test('strict timestamp, chronological checkpoints and unique bindings',()=>{assert.throws(()=>buildRiskTimeline([],{...config('2020-01-02'),checkpoints:[{label:'date only',asOf:'2020-01-02'}]}));assert.throws(()=>buildRiskTimeline([],config('2020-01-03','2020-01-02')));assert.throws(()=>buildRiskTimeline([],{...config('2020-01-02'),bindings:[...bindings,...bindings]}));});

test('raw acceleration uses adjacent irregular observation interval midpoints',()=>{
 const rows=[row('2020-01-01',10),row('2020-01-03',14),row('2020-01-07',30)];
 const a=v(buildRiskTimeline(rows,config('2020-01-07')));
 assert.equal(a.previousChangePerCalendarDay,2);assert.equal(a.changePerCalendarDay,4);
 assert.equal(a.accelerationSpanDays,3);assert.equal(a.accelerationPerCalendarDaySquared,2/3);
 assert.equal(a.riskDirection,null);assert.equal(a.modelEligible,false);
 const missing=v(buildRiskTimeline([row('2020-01-01',null),...rows.slice(1)],config('2020-01-07')));
 assert.equal(missing.changePerCalendarDay,4);assert.equal(missing.accelerationPerCalendarDaySquared,null);
 const conflict=v(buildRiskTimeline([...rows,{...rows[0],value:11}],config('2020-01-07')));
 assert.equal(conflict.accelerationPerCalendarDaySquared,null);
});
test('future revision cannot change earlier raw acceleration',()=>{
 const rows=[row('2020-01-01',10),row('2020-01-03',14),row('2020-01-07',30),row('2020-01-01',12,'2020-01-08','v2')];
 const r=buildRiskTimeline(rows,config('2020-01-07','2020-01-08'));
 assert.equal(v(r).accelerationPerCalendarDaySquared,2/3);
 assert.equal(v(r,1).accelerationPerCalendarDaySquared,1);
});
