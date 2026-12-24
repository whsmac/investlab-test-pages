import test from 'node:test';import assert from 'node:assert/strict';
import {pairedForecastReview} from '../src/analysis/phase2-forecast-paired.mjs';
const h='a'.repeat(64);
const f=(modelId,baseDate,targetDate,value,extra={})=>({seriesId:modelId+baseDate,version:1,revisionOf:null,ticker:'NDX',modelId,modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt:baseDate+'T22:00:00Z',recordedAt:baseDate+'T22:00:00Z',inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value}],...extra});
const obs=(date,close)=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'});
const packet=()=>({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f('A','2024-01-02','2024-01-12',110),f('B','2024-01-02','2024-01-12',103),f('A','2024-01-15','2024-01-25',102),f('B','2024-01-15','2024-01-25',95)],observations:[obs('2024-01-02',100),obs('2024-01-12',105),obs('2024-01-15',100),obs('2024-01-25',96)]});
const opt={consent:true,asOf:'2024-02-01T00:00:00Z',ticker:'NDX',mode:'declared-issued',version:'first',models:['A','B'],horizonDays:10,from:'2024-01-01',to:'2024-01-31'};
test('same sample MAE, direction and flat benchmark',()=>{const r=pairedForecastReview(packet(),opt);assert.equal(r.n,2);assert.equal(r.metrics[0].maePctPoints,5.5);assert.equal(r.metrics[1].maePctPoints,1.5);assert.equal(r.metrics[1].directionRate,1);assert.equal(r.metrics[0].flatMaePctPoints,4.5);assert.equal(r.metrics[1].improvementPctPoints,3);assert.equal(r.minimumSampleMet,false);assert.equal(r.actualForecastCount,0);});
test('missing model and duplicates are excluded, not cherry picked',()=>{let p=packet();p.forecasts.pop();p.forecasts.push({...p.forecasts[0],seriesId:'dup'});let r=pairedForecastReview(p,opt);assert.equal(r.n,0);assert.deepEqual(r.audit.map(x=>x.status),['duplicate','missing-model']);assert.equal(r.metrics[0].maePctPoints,null);});
test('mismatched issue cutoff and missing target cannot enter sample',()=>{let p=packet();p.forecasts[1].issuedAt='2024-01-02T23:00:00Z';p.forecasts[1].recordedAt=p.forecasts[1].issuedAt;p.observations.pop();let r=pairedForecastReview(p,opt);assert.deepEqual(r.audit.map(x=>x.status),['different-cutoff','incomplete']);});
test('model configuration changes suppress pooled metric',()=>{const p=packet();p.forecasts[2].modelVersion='v2';const r=pairedForecastReview(p,opt);assert.equal(r.n,2);assert.equal(r.metrics[0].maePctPoints,null);assert.deepEqual(r.mixedConfigurations,['A']);});
test('overlapping outcome windows excluded deterministically',()=>{const p=packet();p.forecasts.push(f('A','2024-01-05','2024-01-15',102),f('B','2024-01-05','2024-01-15',100));p.observations.push(obs('2024-01-05',100));const r=pairedForecastReview(p,opt);assert.equal(r.n,2);assert.equal(r.audit[1].status,'overlap');});
test('date range, horizon and mode remain separate',()=>{assert.equal(pairedForecastReview(packet(),{...opt,from:'2024-01-20'}).n,1);assert.equal(pairedForecastReview(packet(),{...opt,horizonDays:20}).n,0);assert.equal(pairedForecastReview(packet(),{...opt,mode:'historical-simulation'}).n,0);assert.throws(()=>pairedForecastReview(packet(),{...opt,version:'all'}));});

test('late declared recording excluded from common issued comparison but simulations stay separate',()=>{
 const q=packet();q.forecasts[0].recordedAt='2024-01-13T00:00:00Z';
 const a=pairedForecastReview(q,opt);assert.equal(a.n,1);assert.equal(a.audit[0].status,'late-recording');assert.equal(a.metrics[0].maePctPoints,6);
 const sim={...q,forecasts:q.forecasts.map(x=>({...x,mode:'historical-simulation',recordedAt:'2024-01-31T00:00:00Z'}))};
 assert.equal(pairedForecastReview(sim,{...opt,mode:'historical-simulation'}).n,2);
});
test('baseline available after input cutoff cannot enter paired sample',()=>{
 const q=packet();q.observations[0].availableAt='2024-01-02T21:30:00Z';
 const a=pairedForecastReview(q,opt);assert.equal(a.n,1);assert.equal(a.audit[0].status,'incomplete');
});

test('24-10 exact evaluation window updates common sample counts and metrics, including empty and reversed range',()=>{const p=packet();const full=pairedForecastReview(p,opt),one=pairedForecastReview(p,{...opt,from:'2024-01-20'}),empty=pairedForecastReview(p,{...opt,from:'2024-01-26'});assert.deepEqual(full.metrics.map(m=>m.n),[2,2]);assert.deepEqual(one.metrics.map(m=>m.n),[1,1]);assert.deepEqual(one.metrics.map(m=>m.maePctPoints),[6,1]);assert.deepEqual(empty.metrics.map(m=>[m.n,m.maePctPoints,m.directionRate]),[[0,null,null],[0,null,null]]);assert.equal(empty.paired.length,0);assert.throws(()=>pairedForecastReview(p,{...opt,from:'2024-02-01'}));assert.equal(full.independentlyVerified,false);assert.equal(full.calendarVerified,false);});

test('404-405 fixed annual growth uses identical sample and preserves zero-growth flat benchmark',()=>{
 const p=packet(),flat=pairedForecastReview(p,opt),zero=pairedForecastReview(p,{...opt,annualGrowthPct:0}),g=pairedForecastReview(p,{...opt,annualGrowthPct:10});
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
 assert.equal(flat.growthBenchmark,undefined);assert.deepEqual(g.audit,flat.audit);assert.equal(g.n,2);
 const v=100*(Math.pow(1.1,10/365)-1);near(g.growthBenchmark.horizonReturnPct,v);
 near(g.growthBenchmark.maePctPoints,(Math.abs(v-5)+Math.abs(v+4))/2);assert.equal(g.growthBenchmark.directionRate,.5);
 for(let i=0;i<2;i++){near(zero.metrics[i].growthImprovementPctPoints,flat.metrics[i].improvementPctPoints);near(g.metrics[i].growthImprovementPctPoints,g.growthBenchmark.maePctPoints-flat.metrics[i].maePctPoints);}
 const mixed=packet();mixed.forecasts[2].modelVersion='v2';assert.equal(pairedForecastReview(mixed,{...opt,annualGrowthPct:10}).metrics[0].growthImprovementPctPoints,null);
 assert.equal(pairedForecastReview(p,{...opt,annualGrowthPct:10,from:'2024-01-26'}).growthBenchmark.maePctPoints,null);
 for(const x of [-1,101,NaN,'10'])assert.throws(()=>pairedForecastReview(p,{...opt,annualGrowthPct:x}));
 assert.equal(g.modelPromotionAllowed,false);assert.equal(g.actualForecastCount,0);
});

test('406-407 earliest supplied window stays reserved even when incomplete',()=>{
 const q=packet();
 q.forecasts=q.forecasts.filter(x=>!(x.modelId==='B'&&x.baseDate==='2024-01-02'));
 q.forecasts.push(f('A','2024-01-05','2024-01-15',102),f('B','2024-01-05','2024-01-15',100));
 q.observations.push(obs('2024-01-05',100));
 const r=pairedForecastReview(q,{...opt,annualGrowthPct:10});
 assert.deepEqual(r.audit.map(x=>x.status),['missing-model','overlap','paired']);
 assert.equal(r.n,1);assert.equal(r.growthBenchmark.n,1);assert.equal(r.paired[0].baseDate,'2024-01-15');
 assert.equal(r.selectionRule,'earliest-supplied-window-reserved-before-completeness');
 assert.equal(r.candidateUniverse,'supplied-union-only');assert.equal(r.planPreregistrationVerified,false);
 const complete=packet();complete.forecasts.push(f('A','2024-01-05','2024-01-15',102),f('B','2024-01-05','2024-01-15',100));complete.observations.push(obs('2024-01-05',100));
 const missing=structuredClone(complete);missing.observations=missing.observations.filter(x=>x.date!=='2024-01-12');
 assert.deepEqual(pairedForecastReview(missing,opt).audit.map(x=>x.status),['incomplete','overlap','paired']);
 assert.equal(pairedForecastReview(complete,opt).audit[1].status,'overlap');
});

test('408-409 pre-input regime groups reconcile to fixed cohort and exclude late or gapped history',()=>{
 const p=packet();
 const history=Array.from({length:60},(_,i)=>obs(new Date(Date.UTC(2024,0,2)-(60-i)*86400000).toISOString().slice(0,10),90+i/6));
 p.observations.push(...history);
 const r=pairedForecastReview(p,{...opt,annualGrowthPct:10});
 const up=r.regimeReview.segments.find(x=>x.bucket==='UP_LOWER'),unknown=r.regimeReview.segments.find(x=>x.bucket==='UNKNOWN');
 assert.equal(r.n,2);assert.equal(up.n,1);assert.equal(unknown.n,1);assert.equal(up.metrics[0].maePctPoints,5);assert.equal(up.metrics[1].maePctPoints,2);
 assert.equal(r.paired[1].regime.reason,'history-gap');assert.equal(r.regimeReview.segments.reduce((n,x)=>n+x.n,0),r.n);
 assert.equal(up.minimumSampleMet,false);assert.equal(r.regimeReview.regimePredictionAccuracy,null);assert.equal(r.regimeReview.actualEvaluatedPairs,0);
 const late=structuredClone(p);late.observations.find(x=>x.date===history[0].date).availableAt='2024-01-03T00:00:00Z';
 const l=pairedForecastReview(late,opt);assert.equal(l.n,2);assert.equal(l.paired[0].regime.reason,'late-history');assert.equal(l.regimeReview.unknownCount,2);
 const mixed=structuredClone(p);mixed.forecasts[2].modelVersion='v2';assert.equal(pairedForecastReview(mixed,opt).regimeReview.segments.find(x=>x.bucket==='UP_LOWER').metrics[0].maePctPoints,null);
});
test('one late model excludes the period across models and both benchmark denominators',()=>{
 const p=packet();
 p.forecasts[3].recordedAt='2024-01-15T22:00:01Z';
 const r=pairedForecastReview(p,{...opt,annualGrowthPct:10});
 assert.equal(r.n,2);
 assert.equal(r.timing.atIssue,1);assert.equal(r.timing.sameDay,1);
 assert.deepEqual(r.timing.metrics.map(x=>x.mae),[5,2]);
 assert.deepEqual(r.timing.metrics.map(x=>x.flatGain),[0,3]);
 for(const m of r.timing.metrics)assert.equal(m.growthGain,Math.abs(r.paired[0].growthBenchmark.errorPctPoints)-m.mae);
 p.forecasts[2].modelVersion='v2';
 assert.equal(pairedForecastReview(p,opt).timing.metrics[0].mae,null);
 for(const f of p.forecasts)f.mode='historical-simulation';
 const s=pairedForecastReview(p,{...opt,mode:'historical-simulation'});
 assert.equal(s.timing.simulation,2);assert.equal(s.timing.atIssue,0);
 assert.ok(s.timing.metrics.every(m=>m.flatGain===null));
});

test('actual direction counts and matched directional advantages retain empty bins',()=>{
 const p=packet();
 p.forecasts[2].recordedAt='2024-01-15T22:00:01Z';
 const {all,atIssue}=pairedForecastReview(p,{...opt,annualGrowthPct:10}).directionSummaryByTime;
 assert.deepEqual(all[1].bySign.map(b=>[b.n,b.correct]),[[1,1],[0,0],[1,1]]);
 assert.equal(all[0].flat.deltaPP,50);
 assert.equal(all[1].growth.onlyModel,1);assert.equal(all[1].growth.deltaPP,50);
 assert.deepEqual(atIssue.map(x=>x.n),[1,1]);
 assert.equal(atIssue[1].growth.deltaPP,0);
});
test('exact flat outcomes, absent growth assumption and mixed configurations',()=>{
 const p=packet();p.observations[1].close=100;p.forecasts[2].modelVersion='v2';
 const {all,atIssue}=pairedForecastReview(p,opt).directionSummaryByTime;
 assert.equal(all[0].status,'mixed');assert.equal(atIssue[0].flat,undefined);
 assert.equal(all[1].flat.onlyBaseline,1);assert.equal(all[1].flat.onlyModel,1);
 assert.equal(all[1].flat.deltaPP,0);assert.equal(all[1].growth,null);
});

import {pairedGainSensitivity} from '../src/analysis/phase2-forecast-paired.mjs';
test('one-window omission never changes the paired selection, exact bounds and growth disabled',()=>{
 const d=packet();d.forecasts[0].points[0].value=105;
 const r=pairedForecastReview(d,opt),saved=structuredClone(r);
 const rows=pairedGainSensitivity(r),a=rows[0];
 assert.equal(rows.length,2);assert.equal(a.n,2);
 assert.deepEqual([a.low,a.high,a.better,a.worse,a.equal,a.signReversal],[-2,5,1,1,0,true]);
 assert.deepEqual([a.best.date,a.worst.date],['2024-01-12','2024-01-25']);
 assert.equal(a.gain,r.metrics[0].improvementPctPoints);assert.deepEqual(r,saved);
});
test('strict timing applies to all models, zero growth is explicit and one period has no bounds',()=>{
 const p=packet();p.forecasts[1].recordedAt='2024-01-02T22:00:01Z';
 const r=pairedForecastReview(p,{...opt,annualGrowthPct:0}),rows=pairedGainSensitivity(r,true);
 assert.equal(rows.length,4);assert.equal(rows[0].gain,rows[1].gain);
 assert.ok(rows.every(x=>x.n===1&&x.low===null&&x.high===null));
});
test('mixed, empty and invalid paired results have no apparent advantage',()=>{
 const p=packet();p.forecasts[2].modelVersion='v2';
 const r=pairedForecastReview(p,opt);assert.equal(pairedGainSensitivity(r)[0].status,'mixed');
 r.paired[0].errors[1].errorPctPoints=Infinity;
 assert.equal(pairedGainSensitivity(r)[1].status,'invalid');
 assert.equal(pairedGainSensitivity({...r,paired:[]})[1].status,'empty');
});

import {pairedConfigurationReview as split} from '../src/analysis/phase2-forecast-paired.mjs';
test('joint settings split both models and never unfreeze a mixed aggregate',()=>{
 for(const change of [{parametersHash:'b'.repeat(64)},{modelVersion:'v2'}]){
  const p=packet();Object.assign(p.forecasts[3],change);
  const r=pairedForecastReview(p,opt),before=structuredClone(r),g=split(r);
  assert.deepEqual(g.map(x=>x.n),[1,1]);assert.equal(g[0].metrics[0].setting,g[1].metrics[0].setting);
  assert.notEqual(g[0].metrics[1].setting,g[1].metrics[1].setting);
  assert.equal(g[1].metrics[0].mae,6);assert.equal(r.metrics[1].maePctPoints,null);
  assert.deepEqual(r,before);assert.ok(!JSON.stringify(g).includes(h));
 }
});
test('timing partitions, simulation, and empty samples',()=>{
 const p=packet();p.forecasts[3].recordedAt='2024-01-15T22:00:01Z';
 assert.deepEqual(split(pairedForecastReview(p,opt)).map(x=>x.timing),['at-issue','same-day']);
 assert.deepEqual(split(pairedForecastReview(p,{...opt,horizonDays:8})),[]);
 for(const f of p.forecasts)f.mode='historical-simulation';
 const g=split(pairedForecastReview(p,{...opt,mode:'historical-simulation'}));
 assert.equal(g.length,1);assert.equal(g[0].timing,'simulation');
});
test('excess direction and magnitude reconcile with mean gain including explicit zero',()=>{
 const p=packet();p.forecasts[0].points[0].value=112;
 const [g]=split(pairedForecastReview(p,{...opt,annualGrowthPct:0}));
 const [a,b]=g.metrics,[x,y]=a.comparisons;
 assert.deepEqual({...x,benchmark:'growth'},y);assert.equal(x.missCost,1);assert.equal(x.magnitudeCost,1);
 assert.equal(x.worst.targetDate,'2024-01-12');assert.equal(x.worst.signedError,7);
 assert.equal(b.comparisons[0].worst,null);assert.equal(b.comparisons[0].saved,3);
 for(const m of g.metrics)for(const z of m.comparisons)assert.equal(z.gain,z.saved-z.missCost-z.magnitudeCost);
 const [normal]=split(pairedForecastReview(packet(),opt));assert.equal(normal.metrics[0].comparisons.length,1);assert.equal(normal.metrics[0].comparisons[0].ties,1);
});
test('annual assumption uses the same dates for every comparison',()=>{
 const r=pairedForecastReview(packet(),{...opt,annualGrowthPct:12});
 split(r)[0].metrics.forEach((m,i)=>assert.ok(Math.abs(m.comparisons[1].gain-r.metrics[i].growthImprovementPctPoints)<1e-10));
});

function revisedPair(){
 const p=packet();
 p.forecasts.push(...p.forecasts.slice(0,2).map((f,i)=>({...f,version:2,revisionOf:1,
  issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',
  inputAvailableThrough:'2024-01-05T21:00:00Z',inputHash:'b'.repeat(64),
  parametersHash:i?h:'c'.repeat(64),points:[{date:f.targetDate,value:i?99:105}]})));
 return p;
}
const latestPair=(p,extra={})=>pairedForecastReview(p,{...opt,version:'latest',...extra});
test('paired revisions freeze both calendar windows and compare to fixed assumptions',()=>{
 const p=revisedPair(),r=latestPair(p,{annualGrowthPct:0}),[w,held]=r.revisionWindows;
 assert.equal(r.n,2);assert.equal(w.timing,'at-issue');assert.equal(w.shiftHours,72);
 assert.deepEqual(w.benchmarks,{flat:5,growth:5});
 assert.deepEqual(w.models.map(m=>[m.initial,m.final,m.gain,m.settingChanged,m.inputChanged]),[[5,0,5,true,true],[2,6,-4,false,true]]);
 assert.equal(held.status,'unrevised');assert.equal(held.models,undefined);
 assert.equal(pairedForecastReview(p,opt).revisionWindows,undefined);
 assert.equal(latestPair(p).revisionWindows[0].benchmarks.growth,undefined);
});
test('initial mismatches cannot enter latest revision comparison',()=>{
 for(const [field,value,status] of [['issuedAt','2024-01-02T21:30:00Z','cutoff'],['inputAvailableThrough','2024-01-02T20:59:00Z','unavailable'],['inputAvailableThrough','2024-01-02T21:30:00Z','cutoff'],['recordedAt','2024-01-03T00:00:00Z','late']]){
  const p=revisedPair();p.forecasts[0][field]=value;
  const r=latestPair(p);assert.equal(r.n,2);assert.equal(r.revisionWindows[0].status,status);
 }
});
test('initial delay, simulated revisions and identical input cutoffs stay explicit',()=>{
 const p=revisedPair();p.forecasts[0].recordedAt='2024-01-02T22:00:01Z';
 for(const f of p.forecasts.slice(4))f.inputAvailableThrough=p.forecasts[0].inputAvailableThrough;
 const w=latestPair(p).revisionWindows[0];assert.equal(w.timing,'same-day');assert.equal(w.shiftHours,0);
 for(const f of p.forecasts)f.mode='historical-simulation';
 assert.equal(latestPair(p,{mode:'historical-simulation'}).revisionWindows[0].timing,'simulation');
});
test('no fallback on mismatched latest cutoffs or a missing revision',()=>{
 const p=revisedPair();p.forecasts[4].inputAvailableThrough='2024-01-05T20:00:00Z';
 assert.deepEqual(latestPair(p).revisionWindows.map(x=>x.targetDate),['2024-01-25']);
 p.forecasts.pop();assert.equal(latestPair(p).audit[0].status,'different-cutoff');
});

import {pairedBenchmarkOutcomes} from '../src/analysis/phase2-forecast-paired.mjs';
const outcomes=(data=packet(),extra={})=>pairedBenchmarkOutcomes(pairedForecastReview(data,{...opt,annualGrowthPct:10,...extra}));
test('joint references preserve ties and reconcile exact same dates',()=>{
 const [a,b]=outcomes();
 assert.deepEqual([a.betterBoth,a.worseBoth,b.betterBoth,b.worseBoth],[0,1,2,0]);
 assert.deepEqual(a.groups.map(c=>[c.flat,c.growth]),[['equal','worse'],['worse','worse']]);
 assert.equal(new Set(a.groups.flatMap(c=>c.windows.map(w=>w.targetDate))).size,a.n);
});
test('zero growth is explicit and absent growth offers no second comparison',()=>{
 assert.deepEqual(outcomes(packet(),{annualGrowthPct:null}),[]);
 for(const r of outcomes(packet(),{annualGrowthPct:0}))assert.ok(r.groups.every(c=>c.flat===c.growth));
});
test('joint reference separates recording delays and simulation, excludes mixed settings',()=>{
 const p=packet();p.forecasts[0].recordedAt='2024-01-02T22:01:00Z';
 assert.deepEqual(outcomes(p).filter(x=>x.modelId==='A').map(x=>[x.timing,x.n]),[['at-issue',1],['same-day',1]]);
 for(const r of p.forecasts)r.mode='historical-simulation';
 p.forecasts[0].modelVersion='other';
 assert.deepEqual(outcomes(p,{mode:'historical-simulation'}).map(x=>[x.modelId,x.timing,x.n]),[['B','simulation',2]]);
});

const jointLoss=data=>outcomes(data)[0].groups.flatMap(g=>g.windows).filter(w=>w.pattern);
test('dual losses distinguish a direction miss from overshooting a decline',()=>{
 const p=packet();
 const [x]=jointLoss(p);
 assert.deepEqual([x.pattern,x.actualReturnPct,x.predictedReturnPct],['opposite',-4,2]);
 p.forecasts[2].points[0].value=90;
 const [y]=jointLoss(p);
 assert.deepEqual([y.pattern,y.actualReturnPct,y.predictedReturnPct],['overshoot',-4,-10]);
});
test('flat outcome stands alone and a tie against one reference is excluded',()=>{
 const p=packet();p.observations[3].close=100;
 assert.deepEqual(jointLoss(p).map(w=>w.pattern),['flatActual']);
 p.forecasts[2].points[0].value=100;
 assert.deepEqual(jointLoss(p),[]);
});
test('overshooting a rise is counted once per window and reconciles with joint totals',()=>{
 const p=packet();p.forecasts[0].points[0].value=120;
 assert.equal(jointLoss(p)[0].pattern,'overshoot');
 for(const x of outcomes(p))assert.equal(x.groups.flatMap(c=>c.windows).filter(w=>w.pattern).length,x.worseBoth);
});

import {jointLossOverlap} from '../src/analysis/phase2-forecast-paired.mjs';
const overlap=(p,extra={})=>jointLossOverlap(pairedForecastReview(p,{...opt,annualGrowthPct:10,...extra}));
test('joint loss overlap does not count ties and is independent of model order',()=>{
 const p=packet();
 assert.deepEqual(overlap(p)[0].counts,{all:0,some:0,one:1,none:1});
 p.forecasts[3].points[0].value=105;
 assert.deepEqual(overlap(p)[0].counts,{all:1,some:0,one:0,none:1});
 assert.deepEqual(overlap(p),overlap(p,{models:['B','A']}));
});
test('partial overlap across three models counts one window once',()=>{
 const p=packet();
 p.forecasts.push(f('C','2024-01-02','2024-01-12',105),f('C','2024-01-15','2024-01-25',101));
 const [x]=overlap(p,{models:['C','A','B']});
 assert.deepEqual(x.counts,{all:0,some:1,one:0,none:1});
 assert.deepEqual(x.rows[1].losses.map(y=>y.modelId),['A','C']);
});
test('no overlap pooling across timing or silently shrinking to eligible models',()=>{
 const p=packet();p.forecasts[0].recordedAt='2024-01-02T22:01:00Z';
 assert.equal(overlap(p).length,2);
 assert.deepEqual(overlap(p,{annualGrowthPct:null}),[]);
 p.forecasts[0].modelVersion='mixed';
 assert.deepEqual(overlap(p),[]);
});

test('a tie is not a joint miss, new and persistent misses stay separate',()=>{
 const p=revisedPair();
 const states=()=>latestPair(p,{annualGrowthPct:10}).revisionWindows[0].models.map(x=>x.transition);
 assert.deepEqual(states(),['neither','new']);
 p.forecasts[0].points[0].value=111;
 p.forecasts[1].points[0].value=98;
 assert.deepEqual(states(),['resolved','persistent']);
 p.forecasts[4].points[0].value=110;
 assert.deepEqual(states(),['resolved','persistent']);
});
test('transition requires two benchmarks and eligible vintages, including explicit zero growth',()=>{
 const p=revisedPair();
 assert.equal(latestPair(p).revisionWindows[0].models[0].transition,null);
 const [w,held]=latestPair(p,{annualGrowthPct:0}).revisionWindows;
 assert.equal(w.models[1].transition,'new');
 assert.equal(held.models,undefined);
});

import {revisionTransitionGroups} from '../src/analysis/phase2-forecast-paired.mjs';
const transitions=p=>revisionTransitionGroups(latestPair(p,{annualGrowthPct:10}));
test('transition groups separate input identity from cutoff and setting changes',()=>{
 const p=revisedPair();
 p.forecasts[4].inputHash=h;
 const [a,b]=transitions(p);
 assert.deepEqual([a.cutoff,a.inputChanged,a.settingChanged,a.counts.neither],['later',false,true,1]);
 assert.deepEqual([b.cutoff,b.inputChanged,b.settingChanged,b.counts.new],['later',true,false,1]);
 assert.equal(a.windows.length,1);
 assert.deepEqual(revisionTransitionGroups(latestPair(p)),[]);
});
test('earlier, same and later data cutoffs are not merged or treated as proof of improvement',()=>{
 const p=revisedPair();
 for(const f of p.forecasts.slice(0,2))f.inputAvailableThrough='2024-01-02T21:10:00Z';
 for(const f of p.forecasts.slice(4))f.inputAvailableThrough='2024-01-02T21:00:00Z';
 assert.equal(transitions(p)[0].cutoff,'earlier');
 for(const f of p.forecasts.slice(4))f.inputAvailableThrough='2024-01-02T21:10:00Z';
 assert.equal(transitions(p)[0].cutoff,'same');
});

import {selectedPerformance,linkWarningPerformance} from '../src/analysis/phase2-forecast-linked-performance.mjs';
function linkedFixture(p=packet()){
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h}));
 const windows=p.forecasts.filter(x=>x.modelId==='A').map(x=>({
  anchor:x.baseDate,issuedAt:x.issuedAt,inputAvailableThrough:x.inputAvailableThrough,
  sessions:Array.from({length:5},(_,i)=>new Date(Date.parse(x.baseDate)+(i+1)*2*86400000).toISOString().slice(0,10))
 }));
 const observations=p.observations.map(({ticker,...o})=>o);
 for(const w of windows)for(const d of w.sessions.slice(0,-1))observations.push(obsWithoutTicker(d,d==='2024-01-04'?89:100));
 function obsWithoutTicker(date,close){const {ticker,...rest}=obs(date,close);return rest;}
 const issues=p.forecasts.map(({baseDate:anchor,baseClose:referenceClose,modelId,modelVersion,parametersHash,inputHash,issuedAt,recordedAt,inputAvailableThrough})=>
  ({anchor,referenceClose,modelId,modelVersion,parametersHash,inputHash,issuedAt,recordedAt,inputAvailableThrough,probability:modelId==='A'?.8:.2}));
 return {format:'INVESTLAB_WARNING_LOCAL_V1',plan:{models,windows,mode:opt.mode,ticker:opt.ticker,horizon:5,dropPct:10,decisionThreshold:.5},observations,issues};
}
test('24-10 selected graph separates point, cumulative and remaining sample',()=>{
 const p=packet(),r=pairedForecastReview(p,opt);
 const s=selectedPerformance(r,'2024-01-02','2024-01-12');
 assert.deepEqual([s.position,s.actual,s.rows[0].predicted,s.rows[0].cumulative,s.rows[0].remaining],[1,5,10,5,6]);
 assert.equal(selectedPerformance(r,'2024-01-15','2024-01-25').rows[0].cumulative,5.5);
 assert.equal(selectedPerformance(r,'2024-01-01','2024-01-11').status,'outside');
 p.forecasts.pop();
 assert.equal(selectedPerformance(pairedForecastReview(p,opt),'2024-01-15','2024-01-25').status,'missing-model');
});
test('24-10 mixed settings do not produce pooled errors, singleton has no remainder',()=>{
 const p=packet();p.forecasts[2].modelVersion='v2';
 const s=selectedPerformance(pairedForecastReview(p,opt),'2024-01-15','2024-01-25');
 assert.equal(s.rows[0].cumulative,null);assert.equal(s.rows[0].remaining,null);
 assert.equal(selectedPerformance(pairedForecastReview(p,{...opt,to:'2024-01-12'}),'2024-01-02','2024-01-12').rows[0].remaining,null);
});
test('24-10 target accuracy, warning confusion counts and leads on one fixed intersection',()=>{
 const p=packet(),w=linkedFixture(p),r=pairedForecastReview(p,opt);
 const out=linkWarningPerformance(r,p,w,opt),[a,b]=out.metrics;
 assert.deepEqual([out.n,out.events,a.mae,a.directionHits,a.tp,a.fp,a.meanLeadSessions,b.fn,b.tn,b.meanLeadSessions],[2,1,5.5,1,1,1,1,1,1,null]);
 assert.equal(out.actualAlertsEnabled,false);assert.equal(out.minimumMet,false);
 w.issues.pop();
 const cut=linkWarningPerformance(r,p,w,opt);
 assert.deepEqual([cut.n,cut.metrics[0].mae,cut.metrics[0].falsePositiveRate,cut.excluded.length,r.n],[1,5,null,1,2]);
});
test('24-10 reject mismatched declarations and shared observations across all selected models',()=>{
 const p=packet(),r=pairedForecastReview(p,opt);
 for(const change of [w=>w.issues[0].inputHash='b'.repeat(64),w=>w.issues[0].recordedAt='2024-01-02T23:00:00Z',
  w=>w.observations[1].sourceRef='different',w=>w.observations[1].close=100,w=>w.observations[1].availableAt='2024-01-12T23:00:00Z',
  w=>w.plan.windows[0].sessions[4]='2024-01-13']){
  const w=linkedFixture(p);change(w);const x=linkWarningPerformance(r,p,w,opt);
  assert.deepEqual(x.metrics.map(m=>m.n),[1,1]);assert.equal(x.windows[0].base,'2024-01-15');
 }
 assert.throws(()=>linkWarningPerformance(r,p,linkedFixture(p),{...opt,consent:false}));
 assert.throws(()=>linkWarningPerformance(r,p,linkedFixture(p),{...opt,ticker:'SPX'}));
});

import {commonPerformance} from '../src/analysis/phase2-forecast-linked-performance.mjs';
import {reviewFuturePriceRegimes} from '../src/analysis/phase2-price-regime-review.mjs';
import {compareInstitutionCohort} from '../src/analysis/phase2-institution-model-comparison.mjs';
function allSources(){
 const p=packet(),w=linkedFixture(p);
 const review=pairedForecastReview(p,{...opt,annualGrowthPct:0});
 const warning=linkWarningPerformance(review,p,w,opt);
 const regime=reviewFuturePriceRegimes(p,{format:'INVESTLAB_PRICE_REGIME_LOCAL_V1',
  plan:{ticker:opt.ticker,mode:opt.mode,policyId:'endpoint-return-5pct-v1',horizonDays:10,models:w.plan.models},
  windows:w.plan.windows.map(({anchor,issuedAt,inputAvailableThrough,sessions})=>({
   baseDate:anchor,targetDate:sessions.at(-1),issuedAt,inputAvailableThrough,
   predictions:p.forecasts.filter(x=>x.baseDate===anchor).map(({modelId,seriesId,inputHash,recordedAt})=>({modelId,seriesId,inputHash,recordedAt,issuedAt,regime:modelId==='A'?'UP':'SIDEWAYS'}))
  }))},opt);
 const institution=compareInstitutionCohort(p,{format:'INVESTLAB_INSTITUTION_LOCAL_V1',
  records:w.plan.windows.map(({anchor,sessions},i)=>({id:'i'+i,groupId:'g',institution:'Fixture',ticker:'NDX',
   publishedAt:anchor+(i===0?'T20:30:00Z':'T21:30:00Z'),target:sessions.at(-1),precision:'day',scenario:'base',unit:'index_points',value:103,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'}))},
  {...opt,scenario:'base',maxAgeDays:7,groupId:'g',institutionName:'Fixture'});
 return {review,regime,warning,institution};
}
test('24-10 linked regime, institution, warnings and simple assumptions all use one denominator',()=>{
 const s=allSources(),c=commonPerformance(s.review,s);
 assert.deepEqual([c.n,c.flat,c.growth,c.institutionMae,c.events,c.enough],[1,5,5,2,1,false]);
 assert.deepEqual(c.metrics.map(m=>[m.n,m.mae,m.hits,m.regimeHits,m.alarm.n,m.alarm.tp]),[[1,5,1,1,1,1],[1,2,1,0,1,0]]);
 assert.match(c.excluded[0].reasons[0],/자료 기준 이후/);
 assert.equal(commonPerformance(s.review,{regime:s.regime,warning:s.warning}).n,2);
 assert.equal(s.institution.n,2);
});
test('24-10 no replacement when linked period excludes one model, original or series',()=>{
 const s=allSources();
 s.review.paired[0].errors[0].version=2;
 const c=commonPerformance(s.review,s);
 assert.equal(c.n,0);assert.equal(c.flat,null);assert.equal(c.metrics[1].mae,undefined);
 assert.match(c.excluded[0].reasons.join(),/최초 국면/);
 s.review.paired[0].errors[0].version=1;s.institution.paired[0].rows[0].seriesId='another';
 assert.equal(commonPerformance(s.review,s).n,0);
 s.regime.ticker='SPX';
 assert.equal(commonPerformance(s.review,{regime:s.regime}).n,0);
});
test('24-10 six selected models keep IDs, suppress only mixed settings and handle missing data',()=>{
 const p=packet();
 for(const id of ['C','D','E','F'])p.forecasts.push(...p.forecasts.slice(0,4).filter(x=>x.modelId==='A').map(x=>({...x,seriesId:id+x.baseDate,modelId:id})));
 p.forecasts.at(-1).modelVersion='other';
 const r=pairedForecastReview(p,{...opt,models:['A','B','C','D','E','F']});
 const c=commonPerformance(r);
 assert.equal(c.metrics.length,6);assert.equal(c.metrics[5].mixed,true);
 assert.equal(c.metrics[5].comparisons,undefined);assert.equal(c.metrics[4].comparisons.flat.n,c.n);
 assert.equal(c.metrics[5].mae,undefined);assert.equal(c.metrics[4].mae,5.5);
 assert.equal(c.metrics[0].regimeHits,null);assert.equal(c.institutionMae,null);
});
test('22-37 model error reductions and counts on exactly the linked cohort',()=>{
 const s=allSources(),[a,b]=commonPerformance(s.review,s).metrics;
 assert.deepEqual(a.comparisons.institution,{n:1,improvement:-3,better:0,worse:1,equal:0});
 assert.equal(b.comparisons.institution.equal,1);
 assert.equal(a.comparisons.flat.equal,1);
 assert.deepEqual(b.comparisons.growth,{n:1,improvement:3,better:1,worse:0,equal:0});
 const p=pairedForecastReview(packet(),opt);
 for(const m of commonPerformance(p).metrics){
  assert.equal(m.comparisons.growth,null);assert.equal(m.comparisons.institution,null);
  const r=m.comparisons.flat;assert.equal(r.better+r.equal+r.worse,p.n);
 }
});

import {reviewEconomicCycles} from '../src/analysis/phase2-forecast-linked-performance.mjs';
function cycles(){
 const p=packet(),review=pairedForecastReview(p,opt);
 const raw={ticker:'NDX',policy:'fixture',windows:[{baseDate:'2024-01-02',targetDate:'2024-01-12',source:'fixture',
  actual:'회복',availableAt:'2024-01-13T00:00:00Z',predictions:p.forecasts.slice(0,2).map(({modelId,seriesId,recordedAt})=>({modelId,seriesId,recordedAt,cycle:modelId==='A'?'침체':'회복'}))}]};
 return {raw,review,p,run:()=>reviewEconomicCycles(review,p,raw,opt.asOf)};
}
test('22-37 economic cycle uses separate labels and the exact linked denominator',()=>{
 const {run,review}=cycles(),cycle=run(),r=commonPerformance(review,{cycle});
 assert.equal(r.n,1);assert.equal(r.excluded.length,1);assert.equal(r.enough,false);
 assert.deepEqual(r.metrics.map(x=>[x.cycleHits,x.regimeHits]),[[0,null],[1,null]]);
 assert.equal(commonPerformance({...review},{cycle}).n,0);
 const s=allSources();
 const linked=commonPerformance(s.review,{...s,cycle:reviewEconomicCycles(s.review,packet(),cycles().raw,opt.asOf)});
 assert.equal(linked.n,1);assert.deepEqual(linked.metrics.map(m=>[m.cycleHits,m.regimeHits]),[[0,1],[1,0]]);
});
test('22-37 economic post assessment and issued forecast boundaries fail closed',()=>{
 for(const change of [w=>w.actual='UP',w=>w.availableAt='2024-01-12T23:59:59Z',w=>w.availableAt='2024-02-01T00:00:01Z',
  w=>w.predictions.pop(),w=>w.predictions[0].recordedAt='2024-01-02T22:01:00Z',w=>w.predictions[1]=w.predictions[0],
  w=>w.predictions[0].seriesId='wrong',w=>w.targetDate='2024-01-25',w=>w.source=' ']){
  const {raw,run}=cycles();change(raw.windows[0]);assert.throws(run);
 }
 const {raw,run}=cycles();raw.windows.push(raw.windows[0]);assert.throws(run);
});

import {derivativePairs} from '../src/analysis/forecast-derivative-pairs.mjs';
const six=()=>{
 const p=packet();
 for(const id of ['C','D','E','F'])p.forecasts.push(...p.forecasts.filter(x=>x.modelId==='A').map(x=>f(id,x.baseDate,x.targetDate,id==='E'?105:100)));
 return p;
};
const allSix=(p,extra={})=>pairedForecastReview(p,{...opt,models:['F','B','C','E','D','A'],...extra});
test('16-9 use model identity, fixed six-way dates and signed error reductions',()=>{
 const p=six(),r=allSix(p),[e,g]=derivativePairs(r);
 assert.deepEqual([e.reference,e.candidate,g.reference,g.candidate],['A','E','D','F']);
 assert.deepEqual([e.n,e.improved,e.worse,e.meanGain],[2,1,1,1]);
 assert.equal(g.equal,2);assert.equal(e.attributionVerified||g.modelEligible,false);
 p.forecasts=p.forecasts.filter(x=>!(x.modelId==='C'&&x.baseDate==='2024-01-02'));
 const q=allSix(p);
 assert.deepEqual(derivativePairs(q).map(x=>x.n),[1,1]);
 assert.deepEqual(q.audit[0].issues,[{modelId:'C',reason:'missing-model'}]);
});
test('16-9 mixed settings suppress aggregate, strict recording scope never re-admits excluded periods',()=>{
 const p=six(),last=p.forecasts.find(x=>x.modelId==='E'&&x.targetDate==='2024-01-25');
 last.modelVersion='v2';last.recordedAt='2024-01-15T23:00:00Z';
 const r=allSix(p);
 assert.equal(derivativePairs(r)[0].status,'mixed');assert.equal(derivativePairs(r)[0].meanGain,null);
 assert.equal(derivativePairs(r,{atIssueOnly:true})[0].n,1);
 assert.equal(derivativePairs(allSix(p,{models:['B','F']}))[0].status,'missing-reference');
 p.observations.splice(1,1);
 assert.equal(derivativePairs(allSix(p),{atIssueOnly:true})[0].status,'empty');
 assert.equal(allSix(p).audit[0].issues.length,6);
});
test('16-9 duplicate and absent models can coexist without scoring partial forecasts',()=>{
 const p=six();
 p.forecasts.pop();p.forecasts.push({...p.forecasts[2],seriesId:'duplicate'});
 const r=allSix(p);
 assert.equal(r.n,1);assert.equal(r.audit[1].status,'duplicate');
 assert.deepEqual(r.audit[1].issues,[{modelId:'F',reason:'missing-model'},{modelId:'A',reason:'duplicate'}]);
});

import {sixModelHorizons} from '../src/analysis/phase2-forecast-paired.mjs';
test('16-9 six model horizon cohorts reserve dates independently, including incomplete horizons',()=>{
 const p=six();
 for(const id of 'ABCDEF')p.forecasts.push(f(id,'2024-01-02','2024-01-25',100,{seriesId:'long'+id}));
 p.forecasts.push(f('E','2024-01-12','2024-01-15',104,{seriesId:'shortE',baseClose:105}));
 const report=sixModelHorizons(p,opt);
 assert.deepEqual(report.map(x=>[x.horizonDays,x.n,x.candidateCount]),[[3,0,1],[10,2,2],[23,1,1]]);
 assert.deepEqual(report[0].audit[0].issues.map(x=>x.modelId),['A','B','C','D','F']);
 for(const x of report)assert.deepEqual(x,allSix(p,{horizonDays:x.horizonDays,models:[...'ABCDEF']}));
 assert.deepEqual(sixModelHorizons(p,{...opt,from:'2024-01-25'}).map(r=>r.n),[1,1]);
 assert.deepEqual(sixModelHorizons(p,{...opt,ticker:'SPX'}),[]);
 for(const patch of [{version:'all'},{consent:false},{to:'2023-12-12'}])assert.throws(()=>sixModelHorizons(p,{...opt,...patch}));
});
test('16-9 separate recording scope, simulation and late target data',()=>{
 const p=six();
 p.forecasts[0].recordedAt='2024-01-02T23:00:00Z';
 const [all]=sixModelHorizons(p,opt);
 assert.equal(all.timing.atIssue,1);
 assert.equal(derivativePairs(all,{atIssueOnly:true})[0].n,1);
 p.forecasts.forEach(x=>x.mode='historical-simulation');
 assert.deepEqual(sixModelHorizons(p,opt),[]);
 const [simulation]=sixModelHorizons(p,{...opt,mode:'historical-simulation'});
 assert.equal(simulation.timing.simulation,2);
 assert.equal(simulation.timing.atIssue,0);
});

import {forecastIssues} from '../src/ui/forecast-derivative-pairs.mjs';
test('audit names each discrepant field without treating the first model as correct',()=>{
 const p=packet();
 Object.assign(p.forecasts[1],{baseClose:101,issuedAt:'2024-01-02T23:00:00Z',recordedAt:'2024-01-02T23:00:00Z',inputAvailableThrough:'2024-01-02T21:30:00Z'});
 const r=pairedForecastReview(p,opt),a=r.audit[0];
 assert.equal(r.n,1);
 assert.deepEqual(a.differences,[{reference:'A',modelId:'B',fields:['baseClose','issuedAt','inputAvailableThrough']}]);
 assert.match(forecastIssues(a),/A 대비 B 기준 종가·발행 시각·입력 마감 다름/);
 const rev=pairedForecastReview(p,{...opt,models:['B','A']});
 assert.equal(rev.n,r.n);
 assert.match(forecastIssues(rev.audit[0]),/B 대비 A/);
});
test('same-day delay identifies the model without dropping the inclusive cohort',()=>{
 const p=packet();
 p.forecasts[1].recordedAt='2024-01-02T23:00:00Z';
 const r=pairedForecastReview(p,opt);
 assert.equal(r.n,2);
 assert.equal(r.timing.atIssue,1);
 assert.match(forecastIssues(r.audit[0]),/당일 지연 모델 B/);
 assert.equal(forecastIssues(r.audit[1]),'');
});
