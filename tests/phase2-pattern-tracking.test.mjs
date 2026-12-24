import test from 'node:test';import assert from 'node:assert/strict';
import {fixedCaseTimeline,freezePatternSnapshot,validatePatternSnapshot,comparePatternSnapshots,appendPatternCheckpoint,patternCheckpointRows,appendFixedPatternObservation,reviewFrozenPatternPath,makePatternArchive,validatePatternArchive,frozenPathEpisodes,appendPatternEpisodeHistory,patternEpisodeHistoryRows,validatePatternEpisodeHistory} from '../src/analysis/phase2-pattern-tracking.mjs';
const config={ticker:'NDX',priceBasis:'index_close',window:5,horizon:5,caseCount:3,method:'price',maProfile:'requested',lookback:40,threshold:10,distanceLimit:8,source:'Yahoo Finance unofficial chart endpoint'};
const m={rank:1,start:'2020-01-01',end:'2020-01-07',outcomeEnd:'2020-01-14',distancePct:2,forwardReturnPct:1,worstFromStartPct:-2,maxDrawdownPct:-3,historyPathPct:[-1,-2,-3,-4,0],futurePathPct:[1,2,3,2,1]};
const r={status:'INSUFFICIENT_MATCHES',queryStart:'2026-01-01',queryEnd:'2026-01-07',window:5,horizon:5,displayCount:3,method:'price',priceBasis:'index_close',maxDistancePct:8,crashThresholdPct:10,queryPathPct:[1,2,3,4,0],periods:[],volumeUsed:false,weights:{price:1,gap:0,slope:0,order:0,volume:0},matches:[m]};
test('snapshot preserves original cases and rejects future/out-of-scope records',()=>{const s=freezePatternSnapshot(r,config);assert.equal(s.modelEligible,false);assert.equal(s.summaryPath,null);assert.deepEqual(s.config.weights,r.weights);assert.deepEqual(validatePatternSnapshot(s),s);assert.throws(()=>freezePatternSnapshot({...r,matches:[{...m,outcomeEnd:r.queryEnd}]},config));assert.throws(()=>validatePatternSnapshot({...s,modelEligible:true}));});
test('later same settings compare retained distances without calling missing case divergence',()=>{const a=freezePatternSnapshot(r,config),b=freezePatternSnapshot({...r,queryStart:'2026-02-01',queryEnd:'2026-02-07',matches:[{...m,distancePct:3}]},config);assert.equal(comparePatternSnapshots(a,b)[0].distanceChange,1);const c={...b,cases:[]};assert.equal(comparePatternSnapshots(a,c)[0].status,'not-selected');assert.equal(comparePatternSnapshots(a,c)[0].distanceChange,null);assert.throws(()=>comparePatternSnapshots(b,a));assert.throws(()=>comparePatternSnapshots(a,{...b,config:{...b.config,weights:{price:.8,gap:.2,slope:0,order:0,volume:0}}}));assert.throws(()=>comparePatternSnapshots(a,{...b,config:{...b.config,lookback:10}}));});

test('freeze original descriptive median and bounds without recomputing after query changes',()=>{const m2={...m,rank:2,start:'2019-01-01',end:'2019-01-07',outcomeEnd:'2019-01-14'},m3={...m,rank:3,start:'2018-01-01',end:'2018-01-07',outcomeEnd:'2018-01-14'};const future=Array.from({length:6},(_,i)=>({median:i,p10:i?i-1:0,p90:i?i+1:0}));const s=freezePatternSnapshot({...r,matches:[m,m2,m3],statistics:{medianPathPct:[1,2,3,4,5]},future},config);assert.equal(s.summaryPath[5].median,5);assert.throws(()=>validatePatternSnapshot({...s,summaryPath:s.summaryPath.slice(1)}));});

test('session checkpoints preserve initial record, deduplicate, compare adjacent dates and never infer divergence',()=>{const a=freezePatternSnapshot(r,config),b=freezePatternSnapshot({...r,queryStart:'2026-02-01',queryEnd:'2026-02-07',matches:[{...m,distancePct:3}]},config),c=freezePatternSnapshot({...r,queryStart:'2026-03-01',queryEnd:'2026-03-07',matches:[]},config),d=freezePatternSnapshot({...r,queryStart:'2026-04-01',queryEnd:'2026-04-07',matches:[{...m,distancePct:4}]},config);const original=JSON.stringify(a),one=appendPatternCheckpoint(a,[],b);assert.equal(appendPatternCheckpoint(a,one,b).length,1);assert.throws(()=>appendPatternCheckpoint(a,one,{...b,cases:[]}));const two=appendPatternCheckpoint(a,one,c),three=appendPatternCheckpoint(a,two,d),rows=patternCheckpointRows(a,three);assert.equal(one.length,1);assert.equal(JSON.stringify(a),original);assert.deepEqual(rows.map(x=>x.status),['retained','not-selected','newly-selected']);assert.deepEqual(rows.map(x=>x.distanceChange),[1,null,null]);assert.deepEqual(rows.map(x=>x.baselineRank),[1,1,1]);assert.throws(()=>appendPatternCheckpoint(a,three,b));assert.throws(()=>appendPatternCheckpoint(a,one,{...c,config:{...c.config,lookback:10}}));});

test('checkpoint cap rejects overflow without mutating earlier history; equivalent reordered JSON is idempotent',()=>{const a=freezePatternSnapshot(r,config);const snap=i=>freezePatternSnapshot({...r,queryStart:new Date(Date.UTC(2026,1,i+1)).toISOString().slice(0,10),queryEnd:new Date(Date.UTC(2026,1,i+7)).toISOString().slice(0,10),matches:[{...m,distancePct:3}]},config);let history=[];for(let i=0;i<30;i++)history=appendPatternCheckpoint(a,history,snap(i));const before=JSON.stringify(history),last=history.at(-1),reorder=Object.fromEntries(Object.entries(last).reverse());assert.equal(appendPatternCheckpoint(a,history,reorder).length,30);assert.throws(()=>appendPatternCheckpoint(a,history,snap(30)),/30건/);assert.equal(JSON.stringify(history),before);assert.equal(patternCheckpointRows(a,history).length,30);assert.throws(()=>patternCheckpointRows(a,[history[1],history[0]]));});

test('fixed observation keeps original case even when not selected, and rejects inconsistent or overwritten evidence',()=>{const a=freezePatternSnapshot(r,config),b=freezePatternSnapshot({...r,queryStart:'2026-02-01',queryEnd:'2026-02-07',matches:[]},config),cp=appendPatternCheckpoint(a,[],b),row={start:m.start,end:m.end,baselineRank:1,baselineDistance:2,currentDistance:11,distanceChange:9,status:'rescored'},history=appendFixedPatternObservation(a,cp,[],[row]);assert.equal(history[0].rows[0].currentRank,null);assert.equal(history[0].rows[0].currentDistance,11);assert.deepEqual(appendFixedPatternObservation(a,cp,history,[row]),history);assert.throws(()=>appendFixedPatternObservation(a,cp,history,[{...row,currentDistance:12,distanceChange:10}]));assert.throws(()=>appendFixedPatternObservation(a,cp,[],[{...row,baselineRank:2}]));assert.throws(()=>appendFixedPatternObservation(a,cp,[],[{...row,status:'missing-features'}]));});

test('frozen path comparison uses only the selected as-of prefix and preserves original envelope',()=>{const m2={...m,rank:2,start:'2019-01-01',end:'2019-01-07',outcomeEnd:'2019-01-14'},m3={...m,rank:3,start:'2018-01-01',end:'2018-01-07',outcomeEnd:'2018-01-14'},future=Array.from({length:6},(_,i)=>({median:0,p10:i?-2:0,p90:i?2:0})),a=freezePatternSnapshot({...r,matches:[m,m2,m3],statistics:{medianPathPct:[0,0,0,0,0]},future},config);const prices=[['2026-01-01',101],['2026-01-02',102],['2026-01-05',103],['2026-01-06',104],['2026-01-07',100],['2026-01-08',99],['2026-01-09',95],['2026-01-12',105],['2026-01-13',100],['2026-01-14',100],['2026-01-15',1000]].map(([date,close])=>({date,close}));const opt={asOf:'2026-01-09',ticker:config.ticker,priceBasis:config.priceBasis,source:config.source};const original=JSON.stringify(a),p=reviewFrozenPatternPath(a,prices,opt);assert.equal(p.status,'partial');assert.equal(p.observedCount,2);assert.deepEqual(p.observations.map(x=>x.position),['within','below']);assert.deepEqual(p,reviewFrozenPatternPath(a,prices.slice(0,7),opt));const done=reviewFrozenPatternPath(a,prices,{...opt,asOf:'2026-01-15'});assert.equal(done.status,'complete');assert.equal(done.observedCount,5);assert.equal(done.observations[2].position,'above');assert.equal(done.alertEnabled,false);assert.equal(done.causality,null);assert.equal(JSON.stringify(a),original);assert.equal(reviewFrozenPatternPath(a,prices,{...opt,asOf:'2026-01-07'}).status,'awaiting-observations');assert.equal(reviewFrozenPatternPath(freezePatternSnapshot(r,config),prices,opt).status,'insufficient-frozen-cases');assert.equal(reviewFrozenPatternPath(a,prices.map((x,i)=>i===0?{...x,close:150}:x),opt).status,'baseline-path-changed');assert.throws(()=>reviewFrozenPatternPath(a,prices,{...opt,ticker:'SPX'}));assert.throws(()=>reviewFrozenPatternPath(a,prices,{...opt,source:'unknown'}));assert.equal(reviewFrozenPatternPath(a,prices.slice(1),opt).status,'baseline-unavailable');const gap=reviewFrozenPatternPath(a,[...prices.slice(0,6),{date:'2026-01-20',close:95}],{...opt,asOf:'2026-01-20'});assert.equal(gap.status,'observed-gap');assert.equal(gap.observedCount,1);assert.equal(gap.observations.at(-1).date,'2026-01-08');assert.throws(()=>reviewFrozenPatternPath(a,[...prices.slice(0,6),prices[5]],opt));assert.throws(()=>reviewFrozenPatternPath(a,prices,{...opt,asOf:'2026-01-06'}));});

test('private archive round trip preserves all history, rejects changed scope and duplicate dates, and never overwrites originals',()=>{const a=freezePatternSnapshot(r,config),b=freezePatternSnapshot({...r,queryStart:'2026-02-01',queryEnd:'2026-02-07',matches:[]},config),c=freezePatternSnapshot({...r,queryStart:'2026-03-01',queryEnd:'2026-03-07',matches:[{...m,distancePct:3}]},config),one=appendPatternCheckpoint(a,[],b),two=appendPatternCheckpoint(a,one,c),row={start:m.start,end:m.end,baselineRank:1,baselineDistance:2,currentDistance:11,distanceChange:9,status:'rescored'},h1=appendFixedPatternObservation(a,one,[],[row]),h2=appendFixedPatternObservation(a,two,h1,[{...row,currentDistance:3,distanceChange:1}]),packet=makePatternArchive(a,two,h2),restored=validatePatternArchive(JSON.parse(JSON.stringify(packet)));assert.deepEqual(restored,packet);assert.equal(restored.fixedHistory[0].rows[0].currentRank,null);assert.equal(restored.fixedHistory[1].rows[0].currentRank,1);assert.equal(restored.checkpoints.length,2);assert.equal(restored.privateOnly,true);assert.equal(restored.modelEligible,false);assert.equal(makePatternArchive(a,[],[]).checkpoints.length,0);const mutate=fn=>{const copy=JSON.parse(JSON.stringify(packet));fn(copy);return copy;};for(const fn of [p=>p.privateOnly=false,p=>p.modelEligible=true,p=>p.extra='private ledger',p=>p.checkpoints[1]=p.checkpoints[0],p=>p.fixedHistory.pop(),p=>p.fixedHistory[0].rows[0].currentRank=1,p=>p.fixedHistory[0].rows[0].extra='unexpected',p=>p.fixedHistory[0].rows[0].distanceChange=10,p=>p.fixedHistory[0].queryEnd='2026-02-08',p=>p.checkpoints[1].config.lookback=10])assert.throws(()=>validatePatternArchive(mutate(fn)));restored.baseline.queryPath[0]=99;assert.equal(packet.baseline.queryPath[0],1);assert.equal(a.queryPath[0],1);});

test('maximum supported manual archive round trip fits file limit and rejects 31st checkpoint',()=>{const day=i=>new Date(Date.UTC(2000,0,1+i)).toISOString().slice(0,10);const cfg={...config,window:240,horizon:240,caseCount:20,effectivePeriods:[],volumeUsed:false,weights:{price:1,gap:0,slope:0,order:0,volume:0}};const path=Array.from({length:240},(_,i)=>Math.sin(i)*7.123456789);path[239]=0;const future=Array.from({length:240},(_,i)=>Math.cos(i)*6.987654321);const cases=Array.from({length:20},(_,i)=>({rank:i+1,start:day(i*500),end:day(i*500+239),outcomeEnd:day(i*500+479),distancePct:2+i/10,forwardReturnPct:future.at(-1),worstFromStartPct:-7,maxDrawdownPct:-14,historyPathPct:path,futurePathPct:future}));const snap=i=>({format:'INVESTLAB_PATTERN_TRACKING_V2',config:cfg,queryStart:day(11000+i),queryEnd:day(11239+i),queryPath:path,cases:cases.map(x=>({...x,distancePct:x.distancePct+i/100})),summaryPath:Array.from({length:241},(_,j)=>({step:j,median:j?future[j-1]:0,p10:j?future[j-1]-2:0,p90:j?future[j-1]+2:0})),modelEligible:false,firstAvailableVerified:false});const baseline=validatePatternSnapshot(snap(0));let checkpoints=[],fixed=[];for(let i=1;i<=30;i++){const s=snap(i);checkpoints=appendPatternCheckpoint(baseline,checkpoints,s);fixed=appendFixedPatternObservation(baseline,checkpoints,fixed,baseline.cases.map((m,j)=>({start:m.start,end:m.end,baselineRank:m.rank,baselineDistance:m.distancePct,currentDistance:s.cases[j].distancePct,distanceChange:s.cases[j].distancePct-m.distancePct,status:'rescored'})));}const packet=makePatternArchive(baseline,checkpoints,fixed),raw=JSON.stringify(packet),restored=validatePatternArchive(JSON.parse(raw));assert.equal(restored.checkpoints.length,30);assert.equal(restored.fixedHistory.reduce((n,x)=>n+x.rows.length,0),600);assert.equal(raw.length<=12000000,true);assert.equal(JSON.stringify(restored),raw);assert.throws(()=>appendPatternCheckpoint(baseline,checkpoints,snap(31)),/30건/);});

test('frozen envelope excursions distinguish recovery, opposite side, open end and data gap without future leakage',()=>{const m2={...m,rank:2,start:'2019-01-01',end:'2019-01-07',outcomeEnd:'2019-01-14'},m3={...m,rank:3,start:'2018-01-01',end:'2018-01-07',outcomeEnd:'2018-01-14'},future=Array.from({length:6},(_,i)=>({median:0,p10:i?-2:0,p90:i?2:0})),a=freezePatternSnapshot({...r,matches:[m,m2,m3],statistics:{medianPathPct:[0,0,0,0,0]},future},config);const prices=[['2026-01-01',101],['2026-01-02',102],['2026-01-05',103],['2026-01-06',104],['2026-01-07',100],['2026-01-08',95],['2026-01-09',90],['2026-01-12',105],['2026-01-13',100],['2026-01-14',95],['2026-01-15',100]].map(([date,close])=>({date,close}));const opt={asOf:'2026-01-09',ticker:config.ticker,priceBasis:config.priceBasis,source:config.source};const partial=frozenPathEpisodes(a,prices,opt);assert.equal(partial.episodes.length,1);assert.equal(partial.episodes[0].observedSessions,2);assert.equal(partial.episodes[0].endReason,'as-of-ended');assert.equal(partial.episodes[0].nextObservedDate,null);assert.equal(partial.episodes[0].maxExcursionDate,'2026-01-09');assert.ok(Math.abs(partial.episodes[0].maxExcursionPctPoints-8)<1e-9);assert.deepEqual(partial,frozenPathEpisodes(a,prices.slice(0,7),opt));const done=frozenPathEpisodes(a,prices,{...opt,asOf:'2026-01-15'});assert.deepEqual(done.episodes.map(x=>x.endReason),['opposite-side','returned-within','horizon-ended']);assert.deepEqual(done.episodes.map(x=>x.direction),['below','above','below']);assert.deepEqual(done.episodes.map(x=>x.nextObservedDate),['2026-01-12','2026-01-13',null]);assert.equal(done.alertEnabled,false);assert.equal(done.causality,null);const gap=frozenPathEpisodes(a,[...prices.slice(0,7),{date:'2026-01-20',close:95}],{...opt,asOf:'2026-01-20'});assert.equal(gap.episodes[0].endReason,'data-gap');assert.equal(gap.episodes[0].nextObservedDate,null);assert.equal(frozenPathEpisodes(a,prices,{...opt,asOf:'2026-01-07'}).episodes.length,0);});

test('frozen envelope boundary ignores numerical noise but retains real excess',()=>{const m2={...m,rank:2,start:'2019-01-01',end:'2019-01-07',outcomeEnd:'2019-01-14'},m3={...m,rank:3,start:'2018-01-01',end:'2018-01-07',outcomeEnd:'2018-01-14'},future=Array.from({length:6},(_,i)=>({median:0,p10:i?-2:0,p90:i?2:0})),a=freezePatternSnapshot({...r,matches:[m,m2,m3],statistics:{medianPathPct:[0,0,0,0,0]},future},config);const prices=[['2026-01-01',101],['2026-01-02',102],['2026-01-05',103],['2026-01-06',104],['2026-01-07',100],['2026-01-08',98-1e-11],['2026-01-09',102+1e-11],['2026-01-12',97.999],['2026-01-13',102.001]].map(([date,close])=>({date,close}));const opt={asOf:'2026-01-13',ticker:config.ticker,priceBasis:config.priceBasis,source:config.source};const review=reviewFrozenPatternPath(a,prices,opt);assert.deepEqual(review.observations.map(x=>x.position),['within','within','below','above']);assert.equal(frozenPathEpisodes(a,prices,opt).episodes.length,2);});

test('827 explicit chronological episode history preserves observed prefix and V1 archive compatibility',()=>{
 const m2={...m,rank:2,start:'2019-01-01',end:'2019-01-07',outcomeEnd:'2019-01-14'},m3={...m,rank:3,start:'2018-01-01',end:'2018-01-07',outcomeEnd:'2018-01-14'},future=Array.from({length:6},(_,i)=>({median:0,p10:i?-2:0,p90:i?2:0})),a=freezePatternSnapshot({...r,matches:[m,m2,m3],statistics:{medianPathPct:[0,0,0,0,0]},future},config);
 const prices=[['2026-01-01',101],['2026-01-02',102],['2026-01-05',103],['2026-01-06',104],['2026-01-07',100],['2026-01-08',95],['2026-01-09',90],['2026-01-12',105],['2026-01-13',100],['2026-01-14',95]].map(([date,close])=>({date,close}));
 const opt={asOf:'2026-01-09',ticker:config.ticker,priceBasis:config.priceBasis,source:config.source},one=appendPatternEpisodeHistory(a,[],prices,opt),two=appendPatternEpisodeHistory(a,one,prices,{...opt,asOf:'2026-01-14'});
 assert.deepEqual(appendPatternEpisodeHistory(a,one,prices,opt),one);assert.equal(one.length,1);assert.equal(two.length,2);
 const view=patternEpisodeHistoryRows(a,two);assert.deepEqual(view[0],frozenPathEpisodes(a,prices,opt));assert.equal(view[0].episodes[0].endReason,'as-of-ended');assert.deepEqual(view[1].episodes.map(e=>e.endReason),['opposite-side','returned-within','horizon-ended']);
 const v1=makePatternArchive(a,[],[]),v2=makePatternArchive(a,[],[],two);assert.equal(v1.format,'INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V1');assert.deepEqual(validatePatternArchive(v1),v1);assert.equal(v2.format,'INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V2');assert.deepEqual(validatePatternArchive(JSON.parse(JSON.stringify(v2))),v2);assert.equal(v2.modelEligible,false);
 assert.throws(()=>appendPatternEpisodeHistory(a,two,prices,opt));assert.throws(()=>appendPatternEpisodeHistory(a,[],prices,{...opt,asOf:a.queryEnd}));assert.throws(()=>appendPatternEpisodeHistory(a,one,prices.map((p,i)=>i===5?{...p,close:94}:p),{...opt,asOf:'2026-01-14'}));
 const mutate=fn=>{const copy=JSON.parse(JSON.stringify(v2));fn(copy.episodeHistory);return copy;};
 for(const fn of [h=>h[0].observations[0].position='within',h=>h[1].observations[0].date='2026-01-10',h=>h[1].observations[0].p10=-3,h=>h[1].status='partial',h=>h.reverse(),h=>h[1].observations[0].actual=-99])assert.throws(()=>validatePatternArchive(mutate(fn)));
 assert.throws(()=>validatePatternEpisodeHistory(a,Array(31).fill(one[0])));
});

import {summarizeFrozenEpisodes} from '../src/analysis/phase2-pattern-tracking.mjs';
test('count separately by session, return, opposite-side exit, and unobserved return',()=>{
 const episodes=['returned-within','opposite-side','as-of-ended','data-gap','horizon-ended'].map((endReason,i)=>({direction:i%2?'below':'above',observedSessions:i+1,endReason}));
 assert.deepEqual(summarizeFrozenEpisodes({observedCount:20,episodes}),{above:9,below:6,within:5,returned:1,reversed:1,unresolved:3});
 assert.equal(summarizeFrozenEpisodes({observedCount:4,episodes:[]}).returned,0);
});

import {summarizeEpisodeResolution} from '../src/analysis/phase2-pattern-tracking.mjs';
const run=(observedSessions,endReason,direction='below')=>({observedSessions,endReason,direction,start:'2026-01-08',nextObservedDate:null});
test('episode resolution counts the first transition once on the exact boundary',()=>{
 const [low,high]=summarizeEpisodeResolution([{episodes:[
  {...run(3,'opposite-side'),nextObservedDate:'2026-01-11'},
  {...run(1,'returned-within','above'),start:'2026-01-11'}
 ]}]);
 assert.equal(low.continued,2);
 assert.equal(low.outcomes[0].persisting,1);
 assert.deepEqual(low.outcomes[1],{offset:3,returned:0,reversed:1,persisting:0,unknown:0});
 assert.equal(low.outcomes.at(-1).returned,0);
 assert.equal(high.fromOpposite,1);
 assert.equal(high.outcomes[0].returned,1);
});
test('episode resolution censors only beyond observed persistence',()=>{
 const [low]=summarizeEpisodeResolution(['data-gap','horizon-ended','as-of-ended'].map(reason=>({episodes:[run(5,reason)]})));
 assert.equal(low.outcomes[1].persisting,3);
 assert.equal(low.outcomes[2].unknown,3);
 assert.equal(low.outcomes[3].unknown,3);
});
test('episode resolution separates windows and conserves starts',()=>{
 const rows=summarizeEpisodeResolution([{episodes:[{...run(1,'opposite-side'),nextObservedDate:'2026-01-08'}]},{episodes:[run(10,'returned-within','above')]},{episodes:[]}]);
 assert.equal(rows[1].fromOpposite,0);
 assert.equal(rows[1].outcomes[3].returned,1);
 for(const row of rows)for(const o of row.outcomes)assert.equal(o.returned+o.reversed+o.persisting+o.unknown,row.starts);
 assert.ok(summarizeEpisodeResolution([]).every(r=>r.starts===0));
});
test('fixed case timeline separates search membership and distance, without bridging a missing observation',()=>{
 const a=freezePatternSnapshot(r,config);
 const history=[10,null,1,3].map((currentDistance,i)=>({queryEnd:'2026-0'+(i+2)+'-07',rows:[{
  start:m.start,end:m.end,baselineRank:1,currentRank:i<2?null:1,currentDistance,status:i===1?'missing-features':'rescored'
 }]}));
 const x=fixedCaseTimeline(a,history,1);
 assert.deepEqual(x.rows.map(r=>r.selection),['initial','left','absent','returned','retained']);
 assert.deepEqual(x.rows.map(r=>r.previousDelta),[null,8,null,null,2]);
 assert.deepEqual(x.rows.map(r=>r.initialDelta),[0,8,null,-1,1]);
 assert.deepEqual([x.nearest.date,x.farthest.date,x.missing],['2026-04-07','2026-02-07',1]);
 assert.equal(x.comparable,2);
 assert.equal(x.closer,null);
 assert.deepEqual(x.farther,{from:a.queryEnd,to:history[0].queryEnd,delta:8});
 const repeats=history.map((entry,i)=>({...entry,rows:[{...entry.rows[0],status:'rescored',currentDistance:[1,1,0,0][i]}]}));
 const y=fixedCaseTimeline(a,repeats,1);
 assert.equal(y.comparable,4);
 assert.deepEqual(y.closer,{from:a.queryEnd,to:history[0].queryEnd,delta:-1});
 assert.equal(y.farther,null);
 assert.throws(()=>fixedCaseTimeline(a,history,2));
 assert.throws(()=>fixedCaseTimeline(a,history.reverse(),1));
});

import {fixedCohortChanges} from '../src/analysis/phase2-pattern-tracking.mjs';
test('20-5 cohort includes dropped cases with distances but skips both sides of a missing measurement',()=>{
 const other={...m,rank:2,start:'2021-01-01',end:'2021-01-07',outcomeEnd:'2021-01-14',distancePct:4};
 const a=freezePatternSnapshot({...r,matches:[m,other]},config);
 const history=[[1,9],[null,null],[3,4],[3,2]].map((values,i)=>({queryEnd:'2026-0'+(i+2)+'-07',
  rows:a.cases.map((x,j)=>({baselineRank:x.rank,start:x.start,end:x.end,currentDistance:values[j],
   status:values[j]===null?'missing-features':'rescored',currentRank:values[j]===null||values[j]>8?null:x.rank}))}));
 const out=fixedCohortChanges(a,history);
 assert.deepEqual(out.map(x=>x.median),[2,null,null,-1]);
 assert.deepEqual(out[0].counts,{closer:1,farther:1,same:0,missing:0,left:1,returned:0});
 assert.deepEqual(out[0].fartherRanks,[2]);assert.deepEqual(out[3].closerRanks,[2]);
 assert.equal(out[2].counts.returned,2);assert.equal(out[2].counts.missing,2);
 assert.equal(out[3].counts.same,1);assert.equal(out[3].previous,history[2].queryEnd);
});

test('20-5 same case dates with revised history, forward path or endpoint cannot masquerade as a distance change',()=>{
 const original=freezePatternSnapshot(r,config);
 const next=patch=>freezePatternSnapshot({...r,queryStart:'2026-02-01',queryEnd:'2026-02-07',matches:[{...m,distancePct:3,...patch}]},config);
 for(const [patch,status] of [
  [{historyPathPct:[-1,-1,-3,-4,0]},'source-path-changed'],
  [{futurePathPct:[1,1,3,2,1]},'outcome-path-changed'],
  [{outcomeEnd:'2020-01-15'},'outcome-path-changed']
 ]){
  const current=next(patch),[change]=comparePatternSnapshots(original,current);
  assert.equal(change.status,status);
  assert.deepEqual([change.priorDistance,change.currentDistance,change.distanceChange],[2,3,null]);
  assert.equal(patternCheckpointRows(original,[current])[0].status,status);
 }
 assert.equal(comparePatternSnapshots(original,next({futurePathPct:[1+1e-9,2,3,2,1]}))[0].distanceChange,1);
});
test('20-5 changed followup and unavailable cycle or wave conditions survive a private archive round trip without a score',()=>{
 const base=freezePatternSnapshot(r,config),next=freezePatternSnapshot({...r,queryStart:'2026-02-01',queryEnd:'2026-02-07',matches:[]},config);
 for(const status of ['cycle-mismatch','wave-mismatch','outcome-path-changed']){
  const row={start:m.start,end:m.end,baselineRank:1,baselineDistance:2,currentDistance:null,distanceChange:null,status};
  const fixed=appendFixedPatternObservation(base,[next],[],[row]);
  const archive=validatePatternArchive(makePatternArchive(base,[next],fixed));
  const point=fixedCaseTimeline(base,archive.fixedHistory,1).rows[1];
  assert.equal(point.status,status);assert.equal(point.previousDelta,null);
  assert.equal(archive.modelEligible,false);
 }
});

import {fixedCohortInterval} from '../src/analysis/phase2-pattern-tracking.mjs';
test('20-5 custom endpoints preserve dropped originals and distinguish intervening gaps from unchanged distance',()=>{
 const other={...m,rank:2,start:'2021-01-01',end:'2021-01-07',outcomeEnd:'2021-01-14',distancePct:4};
 const a=freezePatternSnapshot({...r,matches:[m,other]},config);
 const history=[[9,null],[3,null],[2,3],[10,2]].map((values,i)=>({queryEnd:'2026-0'+(i+2)+'-07',
  rows:a.cases.map((x,j)=>({baselineRank:x.rank,start:x.start,end:x.end,currentDistance:values[j],
   status:values[j]===null?'missing-features':'rescored',currentRank:values[j]===null||values[j]>8?null:x.rank}))}));
 const copy=structuredClone(history);
 const [b,c,d,e]=history.map(x=>x.queryEnd);
 const interval=(from,to)=>fixedCohortInterval(a,history,from,to);
 const span=interval(a.queryEnd,d);
 assert.deepEqual(span.sameRanks,[1]);
 assert.equal(span.steps,3);
 assert.deepEqual(span.gaps,[{rank:2,first:b,count:2}]);
 assert.equal(span.median,0);
 assert.equal(span.counts.left,2);
 assert.equal(span.counts.returned,2);
 assert.deepEqual(interval(b,d).closerRanks,[1]);
 assert.equal(interval(b,d).median,-7);
 assert.equal(interval(c,e).median,7);
 assert.deepEqual(interval(d,e),fixedCohortChanges(a,history).at(-1));
 assert.equal(interval(d,e).median,3.5);
 assert.deepEqual(history,copy);
 for(const pair of [[b,b],[d,c],['2026-01-03',e],[c,'2026-07-01']])assert.throws(()=>interval(...pair));
});
test('comparison identifies both changed settings and effective factors',()=>{
 const a=freezePatternSnapshot(r,config),b=structuredClone(a);
 b.queryEnd='2026-02-07';
 b.config.lookback=10;
 b.config.volumeUsed=!a.config.volumeUsed;
 assert.throws(()=>comparePatternSnapshots(a,b),e=>e.message.includes('검색기간')&&e.message.includes('거래량 적용'));
});
function savedDistances(values){
 const base=freezePatternSnapshot(r,config);
 const history=values.map((currentDistance,i)=>({queryEnd:'2026-0'+(i+2)+'-07',rows:[{
  start:m.start,end:m.end,baselineRank:1,currentRank:null,currentDistance,status:currentDistance===null?'missing-features':'rescored'
 }]}));
 return (i=0)=>fixedCohortInterval(base,history,i?history[i-1].queryEnd:base.queryEnd,history.at(-1).queryEnd);
}
test('20-5 unchanged endpoints preserve reversals, plateaus and exact limit crossings',()=>{
 const read=savedDistances([8,10,10,8,1,2]);
 const x=read(),[path]=x.paths;
 assert.deepEqual(x.sameRanks,[1]);
 assert.deepEqual([path.closer,path.farther,path.flat],[2,3,1]);
 assert.deepEqual(path.turns.map(t=>[t.to,t.closer]),[['2026-05-07',true],['2026-07-07',false]]);
 assert.deepEqual(path.crossings.map(t=>[t.to,t.outside]),[['2026-03-07',true],['2026-05-07',false]]);
 assert.equal(read(3).paths[0].turns.length,1);
 assert.equal(read(4).paths[0].crossings.length,0);
});
test('20-5 no reversal inferred across a measurement gap or outside selected dates',()=>{
 const read=savedDistances([10,null,1,0,3]);
 assert.deepEqual(read().paths,[]);
 assert.equal(read(3).paths[0].turns.length,1);
 assert.equal(read(4).paths[0].turns.length,0);
});

import {patternSelectionChanges} from '../src/analysis/phase2-pattern-tracking.mjs';
test('20-5 returning original and later entrant retain distinct provenance through empty searches',()=>{
 const base=freezePatternSnapshot(r,config);
 const other={...m,start:'2021-01-01',end:'2021-01-07',outcomeEnd:'2021-01-14'};
 const h=[[other],[],[m],[other],[{...other,distancePct:4}]].map((matches,i)=>
  freezePatternSnapshot({...r,queryStart:'2026-0'+(i+2)+'-01',queryEnd:'2026-0'+(i+2)+'-07',matches},config));
 const steps=patternSelectionChanges(base,h);
 assert.deepEqual(steps[0].rows.map(x=>x.state),['left','new']);
 const a=steps[2].rows[0],b=steps[3].rows[1];
 assert.deepEqual([a.state,a.initialRank,a.skipped,a.adjacentDelta],['returned',1,2,null]);
 assert.deepEqual([b.state,b.initialRank,b.skipped,b.lastDate],['returned',null,2,h[0].queryEnd]);
 assert.equal(steps[4].rows[0].adjacentDelta,2);
 assert.throws(()=>patternSelectionChanges(base,h.reverse()));
});
test('20-5 unchanged revised dates never restore a comparison against the original path',()=>{
 const base=freezePatternSnapshot(r,config);
 const h=[2,3].map(i=>freezePatternSnapshot({...r,queryStart:'2026-0'+i+'-01',queryEnd:'2026-0'+i+'-07',
  matches:[{...m,distancePct:i,historyPathPct:[-5,-2,-3,-4,0]}]},config));
 const [a,b]=patternSelectionChanges(base,h);
 assert.equal(a.rows[0].previousChange,'source-path-changed');
 assert.equal(b.rows[0].initialChange,'source-path-changed');
 assert.equal(b.rows[0].previousChange,null);
 assert.equal(b.rows[0].adjacentDelta,null);
});
test('20-5 checkpoint table flags a revised returning path through another retained date',()=>{
 const base=freezePatternSnapshot(r,config);
 const revised={...m,futurePathPct:[1,1,3,2,1]};
 const h=[[],[revised],[{...revised,distancePct:4}],[m],[{...m,distancePct:3}]].map((matches,i)=>
  freezePatternSnapshot({...r,queryStart:'2026-0'+(i+2)+'-01',queryEnd:'2026-0'+(i+2)+'-07',matches},config));
 const rows=patternCheckpointRows(base,h);
 assert.equal(rows[1].selection,'returned');
 assert.equal(rows[1].skipped,1);
 assert.equal(rows[2].initialChange,'outcome-path-changed');
 assert.equal(rows[3].previousChange,'outcome-path-changed');
 assert.deepEqual(rows.map(x=>x.distanceChange),[null,null,null,null,1]);
});
test('20-5 stale fixed score is rejected when restored search dates match but prices changed',()=>{
 const base=freezePatternSnapshot(r,config);
 const next=freezePatternSnapshot({...r,queryStart:'2026-02-01',queryEnd:'2026-02-07'},config);
 const row={start:m.start,end:m.end,baselineRank:1,baselineDistance:2,currentDistance:2,distanceChange:0,status:'rescored'};
 const fixed=appendFixedPatternObservation(base,[next],[],[row]);
 const packet=makePatternArchive(base,[next],fixed);
 for(const change of [{futurePathPct:[1,1,3,2,1]},{historyPathPct:[-4,-2,-3,-4,0]},{outcomeEnd:'2020-01-15'}]){
  const other=structuredClone(packet);
  Object.assign(other.checkpoints[0].cases[0],change);
  assert.throws(()=>validatePatternArchive(other),/가격경로/);
 }
 assert.equal(validatePatternArchive(packet).fixedHistory[0].rows[0].currentDistance,2);
});

import {compareGapPaths} from '../src/analysis/phase2-pattern-tracking.mjs';
test('20-5 replay separates extra turns from unavailable distances and refuses changed endpoints',()=>{
 const base=freezePatternSnapshot(r,config);
 const history=[10,2].map((currentDistance,i)=>({queryEnd:'2026-0'+(i+2)+'-07',rows:[{
  start:m.start,end:m.end,baselineRank:1,currentRank:1,currentDistance,status:'rescored'
 }]}));
 const [mid,end]=history.map(x=>x.queryEnd);
 const compare=(from=base.queryEnd,mode='gap')=>compareGapPaths(base,history,[{queryEnd:mid,mode}],from,end);
 assert.equal(compare(base.queryEnd,'batch'),null);
 assert.deepEqual(compare(mid),{restored:[mid],endpoint:true});
 assert.deepEqual(compare().paired,[{rank:1,turns:[0,1],crossings:[0,2]}]);
 Object.assign(history[0].rows[0],{status:'missing-features',currentDistance:null,currentRank:null});
 assert.deepEqual(compare().lost,[{rank:1,first:mid,count:1}]);
 assert.deepEqual(compare().paired,[]);
});
