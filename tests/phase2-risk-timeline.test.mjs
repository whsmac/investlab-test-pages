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

test('historical raw distribution excludes current observation and uses only known vintages, including ties',()=>{
 const rows=Array.from({length:21},(_,i)=>row('2020-01-'+String(i+1).padStart(2,'0'),Math.min(i+1,20)));
 const r=buildRiskTimeline([...rows,row('2020-01-01',100,'2020-01-22','v2')],config('2020-01-21','2020-01-22'));
 const a=v(r).historicalDistribution,b=v(r,1).historicalDistribution;
 assert.equal(a.pooled.numericCount,20);assert.equal(a.pooled.mean,10.5);assert.ok(Math.abs(a.pooled.sampleStdDev-Math.sqrt(35))<1e-12);assert.equal(a.pooled.percentile,97.5);assert.ok(Math.abs(a.pooled.zScore-9.5/Math.sqrt(35))<1e-12);
 assert.equal(a.pooled.lastDate,'2020-01-20');assert.ok(Math.abs(b.pooled.mean-15.45)<1e-12);assert.equal(b.pooled.percentile,92.5);assert.equal(a.sameCalendarMonth,null);assert.equal(a.riskScore,null);assert.equal(a.calendarVerified,false);assert.equal(a.modelEligible,false);
});
test('historical distribution withholds known unusable, short and stale inputs; constants have no z score',()=>{
 const rows=Array.from({length:21},(_,i)=>row('2020-01-'+String(i+1).padStart(2,'0'),10));
 const a=v(buildRiskTimeline(rows,config('2020-01-21'))).historicalDistribution.pooled;assert.equal(a.status,'constant-baseline');assert.equal(a.percentile,50);assert.equal(a.zScore,null);
 const q=[...rows];q[4]={...q[4],value:null};const b=v(buildRiskTimeline(q,config('2020-01-21'))).historicalDistribution.pooled;assert.equal(b.status,'known-unusable');assert.equal(b.knownUnusableCount,1);assert.equal(b.percentile,null);
 assert.equal(v(buildRiskTimeline(rows.slice(0,4),config('2020-01-04'))).historicalDistribution.pooled.status,'insufficient-sample');
 assert.equal(v(buildRiskTimeline(rows,config('2020-01-30'))).historicalDistribution.status,'current-unavailable');
});
test('exact monthly cadence has separate same-calendar-month baseline, not seasonal adjustment',()=>{
 const rows=Array.from({length:6},(_,i)=>row((2015+i)+'-01-01',i+1,undefined,'v1',{seriesId:'I01',sourceId:'synthetic-m2'}));
 const r=buildRiskTimeline(rows,{checkpoints:[{label:'monthly',asOf:instant('2020-01-01')}],bindings:[{seriesId:'I01',sourceId:'synthetic-m2',unit:'fixture',maxAgeDays:40}]});
 const a=r.snapshots[0].indicators.find(i=>i.id==='I01').historicalDistribution;
 assert.equal(a.pooled.status,'insufficient-sample');assert.equal(a.sameCalendarMonth.numericCount,5);assert.equal(a.sameCalendarMonth.percentile,100);assert.equal(a.sameCalendarMonth.mean,3);assert.equal(a.seasonalAdjustmentVerified,false);assert.equal(a.riskDirection,null);
});

import {reviewLongScenarioRisk,buildLongScenario} from '../src/analysis/phase2-long-scenarios.mjs';
const lrContext={ticker:'NDX',baseDate:'2020-01-06',months:3};
const lrPacket=(records=[],overrides={})=>({format:'INVESTLAB_LONG_RISK_LOCAL_V1',kind:'synthetic',ticker:'NDX',asOf:instant('2020-01-06'),bindings,records,...overrides});
test('residual 80: all 16 domains and 40 indicators, only date-eligible raw evidence, no score or forecast',()=>{
 const p=lrPacket([row('2020-01-01',10),row('2020-01-03',12),row('2020-01-05',16),row('2020-01-06',90,'2020-01-07')]);
 const before=JSON.stringify(p);
 const r=reviewLongScenarioRisk(lrContext,p,{consent:true});
 assert.equal(r.domains.length,16);assert.equal(r.domains.flatMap(d=>d.indicators).length,40);
 const a=r.domains.flatMap(d=>d.indicators).find(i=>i.id==='I10');
 assert.equal(a.value,16);assert.equal(a.changePerCalendarDay,2);assert.equal(a.streakCalendarDays,4);
 assert.equal(r.riskScore,null);assert.equal(r.forecastAdjustment,null);assert.equal(r.marketRegime,null);assert.equal(r.modelEligible,false);assert.equal(r.sourceVerified,false);assert.equal(r.operationalAlert,false);
 assert.equal(r.targetDate,'2020-04-06');assert.equal(JSON.stringify(p),before);assert.ok(!JSON.stringify(r).includes('synthetic-fixture'));
});
test('residual 80: reject mismatches, missing consent, private fields and invalid horizon',()=>{
 const p=lrPacket();
 assert.throws(()=>reviewLongScenarioRisk(lrContext,p));
 for(const q of [{...p,ticker:'SPX'},{...p,asOf:instant('2020-01-07')},{...p,asOf:'2020-01-06'},{...p,kind:'actual'},{...p,portfolio:{cash:100}},{...p,bindings:[{seriesId:'I10',sourceId:'synthetic-vix',unit:'index points'}]},{...p,records:[{...row('2020-01-01',10),accountId:'private'}]}])assert.throws(()=>reviewLongScenarioRisk(lrContext,q,{consent:true}));
 assert.throws(()=>reviewLongScenarioRisk({...lrContext,months:1},p,{consent:true}));
 assert.throws(()=>reviewLongScenarioRisk({...lrContext,portfolio:{}},p,{consent:true}));
});
test('residual 80: stale and missing observations remain missing, not zero; scenario unchanged for every approved horizon',()=>{
 const p=lrPacket([row('2019-12-30',10)]);
 for(const months of [3,6,12,24,36]){
  const ctx={...lrContext,months};
  const input={...ctx,assumptions:['optimistic','base','pessimistic'].map((scenario,i)=>({scenario,indexReturnPct:10-i*10,assetReturnPct:null}))};
  const before=buildLongScenario(input),r=reviewLongScenarioRisk(ctx,p,{consent:true}),a=r.domains.flatMap(d=>d.indicators).find(i=>i.id==='I10');
  assert.equal(a.status,'stale-observation');assert.equal(a.value,null);assert.equal(a.rawDirection,null);assert.equal(r.domains.reduce((n,d)=>n+d.unavailable,0),39);
  assert.equal(r.targetDate,before.targetDate);assert.deepEqual(buildLongScenario(input),before);
 }
});

test('432-433 research floor prevents pre-2000 risk direction, acceleration and streak leakage',()=>{
 const old=row('1999-12-31',100),a=row('2000-01-03',10),b=row('2000-01-05',14),c=row('2000-01-07',22);
 const rows=[old,a,b,c],original=JSON.stringify(rows);
 const r=buildRiskTimeline(rows,config('2000-01-03','2000-01-05','2000-01-07'));
 const first=v(r),second=v(r,1),third=v(r,2);
 assert.equal(first.latest.value,10);assert.equal(first.prior,null);assert.equal(first.rawDirection,null);assert.equal(first.excluded['before-research-floor'],1);
 assert.equal(second.changePerCalendarDay,2);assert.equal(second.accelerationPerCalendarDaySquared,null);assert.equal(second.streakStartDate,'2000-01-03');assert.equal(second.streakObservations,2);
 assert.equal(third.changePerCalendarDay,4);assert.equal(third.accelerationPerCalendarDaySquared,1);assert.equal(third.streakCalendarDays,4);assert.equal(third.riskDirection,null);
 assert.equal(JSON.stringify(rows),original);
 const only=v(buildRiskTimeline([old],config('2000-01-01')));assert.equal(only.status,'no-eligible-vintage');assert.equal(only.latest,null);
 assert.throws(()=>buildRiskTimeline(rows,config('1999-12-31')),/2000년/);
 assert.equal(v(buildRiskTimeline(rows,config('2000-01-07'))).modelEligible,false);
});

test('434-435 long scenario reuses timeline acceleration and streak evidence, suppresses stale and missing',()=>{
 const records=[row('2020-01-01',10),row('2020-01-03',14),row('2020-01-06',26)];
 const p=lrPacket(records),before=JSON.stringify(p),r=reviewLongScenarioRisk(lrContext,p,{consent:true});
 const a=r.domains.flatMap(d=>d.indicators).find(i=>i.id==='I10');
 assert.equal(a.priorObservationDate,'2020-01-03');assert.equal(a.previousChangePerCalendarDay,2);assert.equal(a.changePerCalendarDay,4);assert.equal(a.accelerationPerCalendarDaySquared,0.8);assert.equal(a.accelerationSpanDays,2.5);assert.equal(a.streakStartDate,'2020-01-01');assert.equal(a.streakObservations,3);assert.equal(a.streakCalendarDays,5);
 assert.equal(JSON.stringify(p),before);assert.equal(r.riskScore,null);assert.equal(r.forecastAdjustment,null);assert.ok(!JSON.stringify(r).includes('synthetic-vix'));
 const stale=reviewLongScenarioRisk(lrContext,lrPacket(records,{bindings:[{...bindings[0],maxAgeDays:0}],records:records.slice(0,2)}),{consent:true}).domains.flatMap(d=>d.indicators).find(i=>i.id==='I10');
 const missing=reviewLongScenarioRisk(lrContext,lrPacket([records[0],{...records[1],value:null},records[2]]),{consent:true}).domains.flatMap(d=>d.indicators).find(i=>i.id==='I10');
 for(const x of [stale,missing]){assert.equal(x.previousChangePerCalendarDay,null);assert.equal(x.accelerationPerCalendarDaySquared,null);assert.equal(x.streakStartDate,null);assert.equal(x.streakObservations,null);}
 assert.equal(stale.status,'stale-observation');assert.equal(missing.status,'available-for-review');
});

test('576 raw persistence inspection orders only fresh non-flat comparable observations',()=>{
 const make=(id,d,value)=>row(d,value,d,'v1',{seriesId:id,sourceId:'fixture-'+id});
 const ids=['I10','I11','I12','I13','I14'];
 const b=ids.map(seriesId=>({seriesId,sourceId:'fixture-'+seriesId,unit:'fixture units',maxAgeDays:seriesId==='I14'?0:5}));
 const records=[make('I10','2020-01-01',10),make('I10','2020-01-06',20),make('I11','2020-01-03',20),make('I11','2020-01-06',10),make('I12','2020-01-01',5),make('I12','2020-01-06',5),make('I13','2020-01-06',2),make('I14','2020-01-01',10),make('I14','2020-01-03',20)];
 const packet=lrPacket(records,{bindings:b}),before=JSON.stringify(packet),r=reviewLongScenarioRisk(lrContext,packet,{consent:true});
 assert.deepEqual(r.persistence.map(x=>[x.indicatorId,x.direction,x.days,x.observations]),[['I10','increasing',5,2],['I11','decreasing',3,2]]);
 assert.equal(r.persistence[0].domainId,'R03');assert.equal(r.persistence[0].startDate,'2020-01-01');assert.equal(r.persistence[0].endDate,'2020-01-06');
 assert.equal(r.riskScore,null);assert.equal(r.forecastAdjustment,null);assert.equal(JSON.stringify(packet),before);
 assert.deepEqual(reviewLongScenarioRisk(lrContext,lrPacket([]),{consent:true}).persistence,[]);
});

test('900 monthly calendar coverage distinguishes late, unusable and duplicate periods without release assumptions',()=>{
 const m=(d,value,available=d,version='v1')=>row(d,value,available,version,{seriesId:'I01',sourceId:'synthetic-m2'});
 const records=[m('2020-01-01',1),m('2020-01-01',2,'2020-02-01','v2'),m('2020-02-01',3,'2020-06-02'),m('2020-03-01',null),m('2020-04-01',4),m('2020-04-15',5),m('2020-05-01',6),m('2020-05-20',7)];
 const r=buildRiskTimeline(records,{checkpoints:['2020-06-01','2020-06-02'].map(d=>({label:d,asOf:instant(d)})),bindings:[{seriesId:'I01',sourceId:'synthetic-m2',unit:'fixture'}]});
 const a=r.snapshots.map(s=>s.indicators.find(i=>i.id==='I01').historicalDistribution);
 assert.deepEqual(a[0].periodCoverage,{basis:'calendar-month',spanPeriods:4,singleNumericPeriods:1,unusablePeriods:1,multipleDatePeriods:1,absentPeriods:1,currentPeriodEarlierDates:1,calendarVerified:false});
 assert.equal(a[1].periodCoverage.absentPeriods,0);assert.equal(a[1].periodCoverage.singleNumericPeriods,2);assert.equal(a[0].sameCalendarMonth.status,'ambiguous-period');assert.equal(a[0].sameCalendarMonth.percentile,null);
 assert.equal(a[1].modelEligible,false);
});
import {describeHistoricalDistribution} from '../src/analysis/phase2-risk-historical-distribution.mjs';
test('900 quarter coverage spans year boundary; no cadence claim for daily or unknown frequency',()=>{
 const dates=['2019-10-01','2020-01-01','2020-03-01','2020-07-01'];const selected=new Map(dates.map((d,i)=>[d,{value:i,observationDate:d}]));
 const opts={dates,selected,latest:selected.get(dates.at(-1)),status:'available-for-review'};
 assert.deepEqual(describeHistoricalDistribution({...opts,frequency:'분기'}).periodCoverage,{basis:'calendar-quarter',spanPeriods:3,singleNumericPeriods:1,unusablePeriods:0,multipleDatePeriods:1,absentPeriods:1,currentPeriodEarlierDates:0,calendarVerified:false});
 for(const frequency of ['일간','월간/분기',null])assert.equal(describeHistoricalDistribution({...opts,frequency}).periodCoverage,null);
});
test('900 same-month duplicate dates suppress seasonal numeric statistics',()=>{
 const dates=['2015-01-01','2015-01-02','2016-01-01','2017-01-01','2018-01-01','2019-01-01','2020-01-01'];
 const selected=new Map(dates.map((d,i)=>[d,{value:i,observationDate:d}]));
 const a=describeHistoricalDistribution({dates,selected,latest:selected.get(dates.at(-1)),status:'available-for-review',frequency:'월간'});
 assert.equal(a.sameCalendarMonth.status,'ambiguous-period');assert.equal(a.sameCalendarMonth.mean,null);assert.equal(a.sameCalendarMonth.percentile,null);assert.equal(a.periodCoverage.multipleDatePeriods,1);
});

test('quarterly observation dates can fall in different months without pooling other quarters',()=>{
 const dates=['2018-01-02','2019-02-01','2020-03-01','2021-01-01','2022-03-01','2022-04-01','2023-03-01'];
 const selected=new Map(dates.map((d,i)=>[d,{observationDate:d,value:i}]));
 const opts={selected,latest:selected.get(dates.at(-1)),status:'available-for-review',frequency:'분기'};
 const r=describeHistoricalDistribution({...opts,dates});
 assert.equal(r.sameCalendarQuarter.numericCount,5);
 assert.equal(r.sameCalendarQuarter.mean,2);
 assert.equal(r.sameCalendarQuarter.percentile,100);
 assert.equal(r.sameCalendarMonth.status,'insufficient-sample');
 assert.equal(describeHistoricalDistribution({...opts,dates,frequency:'월간'}).sameCalendarQuarter,null);
 assert.equal(describeHistoricalDistribution({...opts,dates,status:'stale-observation'}).sameCalendarQuarter,null);
 for(const d of ['2019-01-01','2023-02-01']){
  const q=describeHistoricalDistribution({...opts,dates:[...dates,d].sort()}).sameCalendarQuarter;
  assert.equal(q.status,'ambiguous-period');assert.equal(q.percentile,null);assert.equal(q.zScore,null);
 }
});
test('quarterly comparisons exclude future releases and change only after revision availability',()=>{
 const make=(date,value,available=date,version='v1')=>row(date,value,available,version,{seriesId:'I16',sourceId:'eps'});
 const rows=['2018-10-01','2019-11-01','2020-12-01','2021-10-01','2022-12-01','2023-12-01'].map((d,i)=>make(d,i));
 rows.push(make('2019-11-01',11,'2023-12-05','v2'));
 const result=buildRiskTimeline(rows,{...config('2023-12-01','2023-12-05'),bindings:[{seriesId:'I16',sourceId:'eps',unit:'pct',maxAgeDays:10}]});
 const [before,after]=result.snapshots.map(s=>s.indicators.find(i=>i.id==='I16').historicalDistribution.sameCalendarQuarter);
 assert.equal(before.mean,2);assert.equal(after.mean,4);
 assert.equal(before.percentile,100);assert.equal(after.percentile,80);
});
