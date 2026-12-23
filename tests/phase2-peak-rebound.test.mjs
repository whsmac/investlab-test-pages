import test from 'node:test';import assert from 'node:assert/strict';import {discoverPeakRebound,readPeakBreadth,reviewPeakBreadth} from '../src/analysis/phase2-peak-rebound.mjs';
const rows=prices=>prices.map((close,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),close}));
const config=d=>({ticker:'NDX',from:d[0].date,to:d.at(-1).date,settings:{lookback:20,momentumDays:2,nearPeakPct:5,correctionPct:8,reboundPct:40,retreatPct:3,maxEpisodeSessions:40}});
const data=()=>rows([...Array(21).fill(100),90,85,90,94,96,97,93,92,84]);
test('first correction, weakening near peak, failure candidate, then low break are dated separately',()=>{const d=data(),r=discoverPeakRebound(d,config(d));for(const k of ['first-decline','rebound-observed','near-peak-deceleration','rebound-failure-candidate','prior-low-broken'])assert.ok(r.events.some(x=>x.kind===k),k);const a=r.events.find(x=>x.kind==='rebound-failure-candidate'),b=r.events.find(x=>x.kind==='prior-low-broken');assert.ok(a.date<b.date);assert.ok(a.close>a.troughClose);assert.equal(r.episodes[0].status,'lower-low');assert.equal(r.operationalAlert,false);});
test('successful recovery remains a control even following a failed rebound candidate',()=>{const d=rows([...Array(21).fill(100),90,85,93,97,93,98,101]);const r=discoverPeakRebound(d,config(d));assert.ok(r.events.some(x=>x.kind==='peak-recovered'));assert.ok(r.events.some(x=>x.kind==='rebound-failure-candidate'));assert.equal(r.episodes[0].status,'recovered');assert.ok(!r.events.some(x=>x.kind==='prior-low-broken'));});
test('cutoff and prefix equality; no future outcomes and no hindsight signal revision',()=>{const d=data(),o={...config(d),to:d[27].date};const a=discoverPeakRebound(d,o),b=discoverPeakRebound(d.slice(0,28),o);assert.deepEqual(a,b);assert.equal(a.episodes[0].status,'open');assert.ok(a.events.every(e=>e.follow.every(f=>!f.date||f.date<=o.to)));const strip=({follow,...v})=>v;assert.deepEqual(discoverPeakRebound(d,config(d)).events.filter(e=>e.date<=o.to).map(strip),a.events.map(strip));});
test('gaps terminate episodes, later short history is not a new observation candidate',()=>{const d=rows([...Array(21).fill(100),90,85,93,null,80,70]);const r=discoverPeakRebound(d,config(d));assert.equal(r.episodes[0].status,'gap-interrupted');assert.ok(!r.events.some(x=>x.kind==='prior-low-broken'));});
test('TQQQ is auxiliary, requires adjusted close and real post-listing dates',()=>{const d=data();assert.throws(()=>discoverPeakRebound(d,{...config(d),ticker:'TQQQ'}));const r=discoverPeakRebound(d,{...config(d),ticker:'TQQQ',adjusted:true});assert.equal(r.modelEligible,false);const pre=d.map((r,i)=>({...r,date:new Date(Date.UTC(2005,0,1+i)).toISOString().slice(0,10)}));assert.throws(()=>discoverPeakRebound(pre,{...config(pre),ticker:'TQQQ',adjusted:true}));assert.throws(()=>discoverPeakRebound(d,{...config(d),settings:{bad:2}}));});

test('continuing lower lows do not generate a new first-decline each day',()=>{const d=rows([...Array(21).fill(100),90,85,90,94,96,97,93,92,84,82,81,80]);const r=discoverPeakRebound(d,config(d));assert.equal(r.events.filter(e=>e.kind==='first-decline').length,1);assert.equal(r.episodes.length,1);});
test('gap beyond cutoff cannot change an open episode; explicit missing observation within cutoff interrupts',()=>{const d=rows([...Array(21).fill(100),90,85,93,null,80,70]);const o={...config(d),to:d[23].date};assert.deepEqual(discoverPeakRebound(d,o),discoverPeakRebound(d.slice(0,24),o));assert.equal(discoverPeakRebound(d,o).episodes[0].status,'open');const q={...o,to:d[24].date};assert.deepEqual(discoverPeakRebound(d,q),discoverPeakRebound(d.slice(0,25),q));assert.equal(discoverPeakRebound(d,q).episodes[0].status,'gap-interrupted');});

test('momentum context is observation-only with finite metrics and explicit insufficient history',()=>{const d=data(),r=discoverPeakRebound(d,config(d)),e=r.events.find(x=>x.kind==='near-peak-deceleration');const m=e.priceEvidence;assert.ok(Number.isFinite(m.slopePctPerObservation));assert.ok(Number.isFinite(m.slopeChange));assert.ok(m.rsi14>=0&&m.rsi14<=100);assert.ok(m.reboundSessions>0);assert.ok(m.rollingHighLastDate<=e.date);assert.equal(m.validated,false);const o={...config(d),to:e.date};assert.deepEqual(discoverPeakRebound(d,o).events.find(x=>x.id===e.id).priceEvidence,m);});
test('local breadth only compares prior available same-universe vintages and exposes counterevidence',()=>{const row=(date,advancing,extra={})=>({ticker:'NDX',date,source:'local-a',universe:'u',evidenceRef:'fixture',publishedAt:date+'T21:00:00Z',availableAt:date+'T22:00:00Z',firstAvailableVerified:true,advancing,declining:100-advancing,unchanged:0,...extra});const raw={format:'INVESTLAB_PEAK_BREADTH_LOCAL_V1',records:[row('2020-01-24',60),row('2020-01-25',40),row('2020-01-28',99),row('2020-01-26',98,{availableAt:'2020-01-28T00:00:00Z'}),row('2020-01-27',97,{firstAvailableVerified:false}),row('2020-01-27',96,{ticker:'SPX'}),row('2020-01-24',20,{source:'local-b'}),row('2020-01-25',70,{source:'local-b'}),row('2020-01-01',20,{source:'stale'}),row('2020-01-02',30,{source:'stale'})]};const e={ticker:'NDX',date:'2020-01-28',priceEvidence:{price5Pct:2}};assert.throws(()=>readPeakBreadth(raw));const a=reviewPeakBreadth(raw,e,{consent:true});assert.deepEqual(a.map(x=>[x.source,x.changePctPoints,x.direction]),[['local-a',-20,'supports'],['local-b',50,'counter'],['stale',null,'unassessed']]);assert.equal(a[0].latest.date,'2020-01-25');assert.ok(a.every(x=>!x.modelEligible&&!x.sourceVerified));assert.throws(()=>readPeakBreadth({...raw,records:[raw.records[0],raw.records[0]]},{consent:true}));assert.throws(()=>readPeakBreadth({...raw,records:[row('2020-01-24',30,{availableAt:'2020-01-23T22:00:00Z'})]},{consent:true}));});

test('local pivots require following observation; moving reentry and pivot direction never use future prices',()=>{
 const d=rows([...Array(21).fill(100),90,85,90,94,90,93,89,92,84]),o=config(d),all=discoverPeakRebound(d,o);
 const e=all.events.find(x=>x.kind==='rebound-failure-candidate');
 assert.ok(e);const s=e.structureEvidence;assert.ok(s.high.latest.confirmedAt<=e.date);assert.ok(s.high.latest.date<s.high.latest.confirmedAt);assert.equal(s.high.latest.close,94);
 assert.ok(s.low.latest.confirmedAt<=e.date);assert.equal(s.moving.find(x=>x.period===120).position,'unassessed');assert.equal(s.validated,false);
 const prefix=discoverPeakRebound(d,{...o,to:e.date}).events.find(x=>x.id===e.id);assert.deepEqual(prefix.structureEvidence,s);
 const last=all.events.find(x=>x.kind==='prior-low-broken');assert.ok(last);assert.equal(last.structureEvidence.high.direction,'lower');assert.ok(last.structureEvidence.moving.some(x=>x.failedReentry));
});

test('first decline previous context dated strictly before event and not reused as rebound context',()=>{
 const d=data(),o=config(d),r=discoverPeakRebound(d,o),f=r.events.find(e=>e.kind==='first-decline');assert.ok(f.precedingDecline.date<f.date);assert.equal(f.precedingDecline.retrospectiveSelection,true);assert.equal(f.precedingDecline.context.reboundSessions,null);assert.ok(r.events.filter(e=>e.kind!=='first-decline').every(e=>e.precedingDecline===null));assert.deepEqual(discoverPeakRebound(d,{...o,to:f.date}).events.find(e=>e.id===f.id).precedingDecline,f.precedingDecline);
});

test('stage trace retains only observed prefix through selected event and distinguishes recovery from expiry',()=>{
 const d=data(),o=config(d),r=discoverPeakRebound(d,o);
 const first=r.events.find(e=>e.kind==='first-decline'),last=r.events.find(e=>e.kind==='prior-low-broken');
 assert.deepEqual(first.observedStageTrace.map(x=>x.kind),['first-decline']);assert.equal(last.observedStageTrace[0].kind,'first-decline');assert.equal(last.observedStageTrace.at(-1).transition,'lower-low-observation');
 assert.ok(last.observedStageTrace.every(x=>x.date<=last.date));assert.equal(new Set(last.observedStageTrace.map(x=>x.kind)).size,last.observedStageTrace.length);
 const cut=discoverPeakRebound(d,{...o,to:last.date,from:last.date}).events.find(e=>e.id===last.id);assert.deepEqual(cut.observedStageTrace,last.observedStageTrace);
 const before=discoverPeakRebound(d,{...o,to:first.date}).events.find(e=>e.id===first.id);assert.deepEqual(before.observedStageTrace,first.observedStageTrace);
 assert.equal(first.operationalAlert,false);
 const rec=rows([...Array(21).fill(100),90,85,91,97,101]);const e=discoverPeakRebound(rec,config(rec)).events.find(x=>x.kind==='peak-recovered');assert.equal(e.observedStageTrace.at(-1).transition,'recovery-observation');
});

import {recoveryCaseReview} from '../src/analysis/phase2-peak-rebound.mjs';
test('recovery review distinguishes direct recovery, failed rebound candidate and lower low',()=>{
 const run=d=>recoveryCaseReview(discoverPeakRebound(d,config(d)),d).cases[0];
 const base=Array(21).fill(100);
 const direct=run(rows([...base,90,101]));
 assert.equal(direct.status,'recovered');assert.equal(direct.lead,null);
 const recovered=run(rows([...base,90,85,93,97,93,98,101]));
 assert.ok(recovered.failure);assert.equal(recovered.lead,4);
 assert.equal(run(data()).status,'lower-low');assert.equal(run(data()).lead,null);
});
test('recovery review excludes carry-in and never labels open or interrupted cases recovered',()=>{
 const d=rows([...Array(21).fill(100),90,96,100]);
 const run=(rows,changes)=>recoveryCaseReview(discoverPeakRebound(rows,{...config(rows),...changes}),rows);
 assert.equal(run(d,{to:d[22].date}).cases[0].status,'open');
 assert.equal(run(d,{from:d[22].date}).excluded,1);
 const gap=run(rows([...Array(21).fill(100),90,96,null,100]),{}).cases[0];
 assert.equal(gap.status,'gap-interrupted');assert.equal(gap.lead,null);
});

import {reviewFirstLargeGain} from '../src/analysis/phase2-peak-rebound.mjs';
test('first large gain freezes the pre-gain trough even without a 40% rebound',()=>{
 const d=rows([...Array(21).fill(100),90,80,83,80,79,101]);
 const run=i=>reviewFirstLargeGain(discoverPeakRebound(d,{...config(d),to:d[i].date}),d).cases[0];
 assert.equal(run(22).outcome,'no-gain');
 assert.equal(run(24).outcome,'unresolved');
 assert.equal(run(25).outcome,'lower-low');
 assert.equal(run(26).gain.troughDate,d[22].date);
 assert.equal(run(26).gain.resolvedOn,d[25].date);
 assert.equal(run(26).outcome,'lower-low');assert.equal(run(26).status,'recovered');
});
test('large gain cutoffs are ticker-specific, direct recovery counts and gaps censor',()=>{
 const base=Array(21).fill(100);
 const run=(values,ticker)=>{const d=rows([...base,...values]);return reviewFirstLargeGain(discoverPeakRebound(d,{...config(d),ticker}),d).cases[0];};
 assert.equal(run([90,91.8],'NDX').outcome,'no-gain');
 assert.equal(run([90,91.8],'SPX').outcome,'unresolved');
 const direct=run([90,101],'NDX');
 assert.equal(direct.gain.date,direct.gain.resolvedOn);
 assert.equal(direct.outcome,'recovered');
 const interrupted=run([90,93,null,100],'NDX');
 assert.equal(interrupted.outcome,'unresolved');assert.equal(interrupted.status,'gap-interrupted');
});

import {reviewApproachOutcomes} from '../src/analysis/phase2-peak-rebound.mjs';
test('approach evidence is unchanged by a later decline or a new high, and excludes rebound dates',()=>{
 const d=rows([...Array(20).fill(100),93,95,97,98,99,90,85,94,97,98,99]);
 const at=discoverPeakRebound(d,{...config(d),to:d[24].date}),full=discoverPeakRebound(d,config(d));
 const control=discoverPeakRebound(rows([...d.slice(0,25).map(r=>r.close),101]),config(d));
 assert.deepEqual(full.approaches,at.approaches);assert.deepEqual(control.approaches,at.approaches);
 assert.equal(at.approaches.at(-1).slowing,true);
 assert.equal(reviewApproachOutcomes(at,d).periods[0].slowing.missing,1);
 assert.equal(reviewApproachOutcomes(full,d).periods[0].slowing.hits,1);
 assert.equal(reviewApproachOutcomes(control,d).periods[0].slowing.hits,0);
 assert.ok(full.approaches.every(p=>p.date<d[25].date));
});
test('all eligible approaches partition by outcome availability and overlap across both groups',()=>{
 const d=rows([...Array(20).fill(100),93,95,97,98,99,null,90,85,100]);
 const a=discoverPeakRebound(d,config(d));
 const result=reviewApproachOutcomes(a,d);
 assert.ok(a.approaches.length>=2);
 for(const {slowing,other} of result.periods){
  assert.equal([slowing,other].reduce((n,b)=>n+b.n+b.missing+b.overlap,0),a.approaches.length);
  assert.equal(slowing.hits+other.hits,0);
 }
 assert.ok(result.periods.at(-1).other.overlap+result.periods.at(-1).slowing.overlap>0);
});

import {reviewFailureTiming} from '../src/analysis/phase2-peak-rebound.mjs';
test('candidate lead excludes same-day breaks and counts a direct jump as missed',()=>{
 const d=data(),r=reviewFailureTiming(discoverPeakRebound(d,config(d)),d);
 assert.equal(r.lowerLows,1);assert.equal(r.withoutCandidate,0);
 assert.equal(r.candidates[0].elapsed,2);assert.equal(r.periods[0].neither,1);
 assert.equal(r.periods[1].broken,1);assert.equal(r.periods[4].short,0);
 const jump=rows([...Array(21).fill(100),90,85,95,84]);
 const j=reviewFailureTiming(discoverPeakRebound(jump,config(jump)),jump);
 assert.equal(j.withoutCandidate,1);assert.equal(j.candidates.length,0);
});
test('recovery competes with rebreak, a prefix at candidate time has no known result',()=>{
 const d=rows([...Array(21).fill(100),90,85,93,97,93,100,84]);
 const run=n=>reviewFailureTiming(discoverPeakRebound(d,config(d.slice(0,n))),d);
 assert.ok(run(26).periods.every(x=>x.short===1));
 assert.ok(run(28).periods.every(x=>x.recovered===1&&x.broken===0));
 assert.equal(run(26).candidates[0].date,run(28).candidates[0].date);
});

import {reviewFailureDelay} from '../src/analysis/phase2-peak-rebound.mjs';
test('strictly positive remaining lead and delayed close basis, with no outcome beyond cutoff',()=>{
 const d=data();
 const run=n=>reviewFailureDelay(discoverPeakRebound(d,config(d.slice(0,n))),d);
 const [one,three]=run(d.length).periods;
 assert.equal(one.broken[0].remaining,1);
 assert.ok(Math.abs(one.broken[0].movePct-100*(84/92-1))<1e-8);
 assert.equal(three.lateBreak,1);assert.equal(three.broken.length,0);
 assert.ok(run(-1).periods.every(x=>x.unresolved===1&&!x.broken.length));
});
test('resolution at delay is late and recovery does not count as a break',()=>{
 const run=path=>{
  const d=rows([...Array(21).fill(100),90,85,93,97,93,...path]);
  return reviewFailureDelay(discoverPeakRebound(d,config(d)),d).periods[0];
 };
 assert.equal(run([84]).lateBreak,1);assert.equal(run([100]).lateRecovery,1);
 const r=run([96,100]);assert.equal(r.broken.length,0);
 assert.ok(Math.abs(r.recovered[0].movePct-100*(100/96-1))<1e-8);
});
import {reviewPeakRetests} from '../src/analysis/phase2-peak-rebound.mjs';
const retest=(tail,offset=0)=>{
 const d=rows([...Array(21).fill(100),90,...tail]);
 return reviewPeakRetests(discoverPeakRebound(d,{...config(d),to:d.at(-1-offset).date}),d);
};
test('retest includes exact lower boundary once and ends at first equality',()=>{
 const r=retest([95,94,96,100,103]);
 assert.equal(r.cases.length,1);
 assert.equal(r.cases[0].date,'2020-01-23');
 assert.equal(r.counts.equal,1);
 assert.equal(r.counts.above,0);
 assert.equal(retest([95,101]).counts.above,1);
});
test('skip direct recovery, keep unresolved prefix distinct from lower low',()=>{
 assert.equal(retest([94.99,101]).direct,1);
 assert.equal(retest([95,89],1).counts.open,1);
 assert.equal(retest([95,89]).counts['lower-low'],1);
 assert.equal(retest([91]).unreached,1);
 assert.equal(retest([95,...Array(40).fill(96)]).counts.expired,1);
});
import {reviewRetestDelay} from '../src/analysis/phase2-peak-rebound.mjs';
function delayed(tail,scenario=null,cut=0,open=null){
 const d=rows([...Array(21).fill(100),90,95,...tail]);
 d[23].open=open;
 return reviewRetestDelay(discoverPeakRebound(d,{...config(d),to:d.at(-1-cut).date}),d,{horizon:5,scenario});
}
const sale={cashPct:100,feeBps:0,adverseFillBps:0};
test('fixed window keeps later declines after recovery, separate gap and close',()=>{
 const r=delayed([100,110,90,95,90],sale,0,96);
 assert.equal(r.samples.length,1);
 assert.ok(Math.abs(r.meanGapPct-100/95)<1e-9);
 assert.deepEqual(r.summary.map(x=>[x.delay,x.fall,x.flat]),[[1,1,0],[3,0,1]]);
 assert.ok(Math.abs(r.summary[0].deltaPct-1000/95)<1e-9);
 assert.ok(Math.abs(r.summary[0].downsidePct+10)<1e-9);
 assert.ok(Math.abs(r.summary[0].upsidePct-10)<1e-9);
 assert.equal(r.actualAlerts,0);
});
test('missing, cutoff and null gap never supply prices',()=>{
 for(const x of [delayed([96,97,null,98,99]),delayed([96,97,98,99,100],null,1)]){
  assert.equal(x.missing,1);assert.equal(x.summary[0].remainingPct,null);
 }
 const x=delayed([96,97,98,99,100]);
 assert.equal(x.meanGapPct,null);assert.equal(x.summary[0].deltaPct,null);
});
test('opportunity cost and proportional one-way expenses, zero sale equals hold',()=>{
 const path=[95,96,97,99,105];
 const x=delayed(path,{...sale,cashPct:50,feeBps:100,adverseFillBps:100});
 assert.ok(Math.abs(x.samples[0].delays[0].cash.costPct-0.995)<1e-9);
 assert.ok(x.summary[0].deltaPct<0);
 assert.equal(delayed(path,{...sale,cashPct:0}).summary[0].deltaPct,0);
 assert.throws(()=>delayed(path,{...sale,feeBps:-1}));
});
test('a second retest at the first endpoint is excluded from both delays',()=>{
 const x=delayed([100,100,100,90,95,98,100,100,100,100]);
 assert.deepEqual([x.total,x.overlap,x.samples.length],[2,1,1]);
});
test('same terminal date for both fills, with proportional costs',()=>{
 const r=delayed([100,110,90,95,98],{cashPct:50,feeBps:100,adverseFillBps:100},0,96);
 const {cash,intradayPct}=r.openingComparison;
 assert.ok(Math.abs(intradayPct-400/96)<1e-9);
 assert.ok(Math.abs(cash.differencePct+200/95*.99*.99)<1e-9);
 assert.ok(cash.openDeltaPct<0&&cash.closeDeltaPct>0);
 assert.equal(cash.lower,1);
 assert.equal(r.samples[0].opening.date,r.samples[0].delays[0].date);
});
test('missing opens remove only the matching close from the pair',()=>{
 const r=delayed([100,100,100,100,90,95,98,100,100,100,100],sale,0,101);
 const p=r.openingComparison;
 assert.deepEqual([p.count,p.omitted,p.cash.higher],[1,1,1]);
 assert.equal(p.cash.closeDeltaPct,r.samples[0].delays[0].cash.deltaVsHoldPct);
 assert.notEqual(p.cash.closeDeltaPct,r.summary[0].deltaPct);
});
test('unavailable opens, disabled sale and zero allocation remain distinct',()=>{
 const path=[100,100,100,100,100];
 for(const open of [0,null,NaN,-1,'100'])assert.equal(delayed(path,sale,0,open).openingComparison.cash,null);
 assert.equal(delayed(path,null,0,98).openingComparison.cash,null);
 assert.equal(delayed(path,sale,0,100).openingComparison.cash.tied,1);
 assert.equal(delayed(path,{...sale,cashPct:0},0,96).openingComparison.cash.tied,1);
});
test('common delay cohort requires all three dates before resolution, by outcome',()=>{
 for(const [terminal,key] of [[84,'broken'],[100,'recovered']]){
  const d=rows([...Array(21).fill(100),90,85,93,97,93,92,91,90,89,88,terminal]);
  const result=reviewFailureDelay(discoverPeakRebound(d,config(d)),d);
  assert.equal(result.common[key].count,1);
  for(const [i,price] of [92,90,88].entries())
   assert.ok(Math.abs(result.common[key].means[i]-100*(terminal/price-1))<1e-9);
  assert.deepEqual(result.common[key==='broken'?'recovered':'broken'].means,[null,null,null]);
 }
});
test('early resolution remains in coverage but cannot distort longer delay comparisons',()=>{
 const path=[...Array(21).fill(100),90,85,93,97,93];
 const d=rows([...path,99,100,...path,92,91,90,89,88,100]);
 const r=reviewFailureDelay(discoverPeakRebound(d,config(d)),d);
 assert.equal(r.periods[0].recovered.length,2);
 assert.equal(r.periods[2].lateRecovery,1);
 assert.equal(r.common.recovered.count,1);
 assert.ok(Math.abs(r.common.recovered.means[0]-100*(100/92-1))<1e-9);
});

test('first competing outcome exits exactly one interval, including a boundary tie at the peak',()=>{
 const start=[...Array(21).fill(100),90,85,93,97,93];
 for(const delay of [1,2,3,4,5,6,10,11,20,21]){
  for(const terminal of [84,100]){
   const d=rows([...start,...Array(delay-1).fill(92),terminal]);
   const {intervals}=reviewFailureTiming(discoverPeakRebound(d,config(d)),d);
   for(const x of intervals){
    assert.equal(x.entering,Number(x.start<=delay));
    assert.equal(x.broken,Number(x.start<=delay&&delay<=x.end&&terminal===84));
    assert.equal(x.recovered,Number(x.start<=delay&&delay<=x.end&&terminal===100));
    assert.equal(x.continuing,Number(delay>x.end));
   }
  }
 }
});
test('a missing observation or cutoff removes an unresolved candidate once, never as a control',()=>{
 for(const gap of [false,true]){
  const d=rows([...Array(21).fill(100),90,85,93,97,93,92,...(gap?[null,80]:[])]);
  const {intervals}=reviewFailureTiming(discoverPeakRebound(d,config(d)),d);
  assert.equal(intervals[0].continuing,1);
  assert.equal(intervals[1].stop[gap?'gap':'open'],1);
  for(const x of intervals)assert.equal(x.entering,x.continuing+x.broken+x.recovered+Object.values(x.stop).reduce((a,b)=>a+b,0));
  assert.equal(intervals[2].entering,0);
 }
});

import {compareFailurePeriods} from '../src/analysis/phase2-peak-rebound.mjs';
test('whole episodes only, inclusive second start and terminal boundary exclusion',()=>{
 const d=data(),r=discoverPeakRebound(d,config(d));
 const replay=i=>compareFailurePeriods(r,d,d[i].date);
 assert.equal(replay(21).after.counts.breakWith,1);
 assert.equal(replay(21).after.medianLead,2);
 assert.equal(replay(29).crossing.length,1);
 assert.equal(replay(29).before.total+replay(29).after.total,0);
 assert.throws(()=>compareFailurePeriods(r,d,'2020-02-30'));
 assert.throws(()=>compareFailurePeriods(r,d,'2021-01-01'));
});
test('a recovery after a candidate is a counterexample and a missing outcome stays unresolved',()=>{
 for(const [tail,key] of [[[101],'recoveryWith'],[[84],'breakWithout'],[[null,84],'gap-interrupted'],[[],'open']]){
  const d=rows([...Array(21).fill(100),90,85,93,97,...(key==='breakWithout'?[]:[93]),...tail]);
  const r=compareFailurePeriods(discoverPeakRebound(d,config(d)),d,d[20].date);
  assert.equal(r.after.counts[key],1);
  assert.equal(r.after.medianLead,null);
  assert.equal(r.actualAlerts,0);
 }
});

import {retestFollowup} from '../src/analysis/phase2-peak-rebound.mjs';
function followRetest(tail,horizon=3,cut=0){
 const d=rows([...Array(21).fill(100),90,...tail]);
 return retestFollowup(discoverPeakRebound(d,{...config(d),to:d.at(-1-cut).date}),d,horizon);
}
test('strict frozen high and trough, both outcomes and first side survive episode termination',()=>{
 const [a]=followRetest([95,100,101,89]).cases;
 assert.equal(a.first,'above');assert.ok(a.above<a.below);
 const [b]=followRetest([95,90,89,102]).cases;
 assert.equal(b.first,'below');assert.ok(b.below<b.above);
 assert.equal(followRetest([95,90,100,98]).cases[0].first,'neither');
});
test('sideways uses entire path, includes band edge and can coexist with a breakout',()=>{
 assert.equal(followRetest([95,96.9,93.1,95]).cases[0].sideways,true);
 assert.equal(followRetest([95,97,95,95]).cases[0].sideways,false);
 const [c]=followRetest([99,100.5,100,99]).cases;
 assert.equal(c.sideways,true);assert.equal(c.first,'above');
});
test('incomplete paths split gaps and cutoff, no outcome or missing rate from empty denominator',()=>{
 assert.equal(followRetest([95,96,null,98,99]).gap,1);
 const x=followRetest([95,96,97,98],3,1);
 assert.equal(x.short,1);assert.equal(x.cases.length,0);assert.equal(x.missingPct,100);
 assert.equal(followRetest([91,92]).missingPct,null);
 assert.throws(()=>followRetest([95,98],2));
});
test('earlier complete follow-up reserves its endpoint across a subsequent correction',()=>{
 const x=followRetest([95,101,90,96,97,98,100]);
 assert.equal(x.total,2);assert.equal(x.overlap,1);assert.equal(x.cases.length,1);
});
