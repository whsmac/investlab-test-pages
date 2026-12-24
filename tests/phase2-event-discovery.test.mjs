import test from 'node:test';import assert from 'node:assert/strict';
import {discoverMoves,eventCountMatrix,movingAverageEvents,displayEventMovingAverages,EVENT_MAS,monthlyFiveMA,eventPeriodStart,recentEventListRange,describeEventResearchCoverage,splitEventRows,resolveEventResearchRange,resolveEventThresholds,initialIndexWindowThreshold,describeMoveCounts,replayRollingMoveUpdate,createManualEventCandidate,manualEventPeriod,MA_CONFIRMATION_WINDOWS,summarizeMAConfirmation} from '../src/analysis/phase2-event-discovery.mjs';
const rows=(prices,start='2020-01-01')=>prices.map((close,i)=>({date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),close}));
const opts={ticker:'NDX',from:'2020-01-01',to:'2020-12-31'};
test('1-day return uses previous close, both thresholds preserved but one cluster',()=>{const r=discoverMoves(rows([100,94,95,101,100]),{...opts,windows:[1],thresholds:[3,5]});assert.equal(r.hits.length,4);assert.equal(r.events.length,2);assert.equal(r.events.find(x=>x.direction==='down').hits.length,2);assert.ok(Math.abs(r.events.find(x=>x.direction==='down').strongestReturnPct+6)<1e-8);});
test('overlapping same direction grouped, disjoint or opposite not merged; future not in counts',()=>{const data=rows([100,95,90,89,95,100,92]);const r=discoverMoves(data,{...opts,to:data[4].date,windows:[1,3],thresholds:[3]});assert.ok(r.hits.every(x=>x.date<=data[4].date));assert.ok(r.events.some(x=>x.direction==='up'));assert.ok(r.events.every(x=>x.hits.every(h=>h.direction===x.direction)));});
test('missing values and long gaps stop returns and follow-up',()=>{const d=rows([100,90,null,70,80]);const r=discoverMoves(d,{...opts,windows:[1],thresholds:[5]});assert.equal(r.hits.length,2);assert.equal(r.events.find(x=>x.direction==='down').follow[0].status,'not-observed');assert.equal(splitEventRows(d).length,2);assert.equal(splitEventRows([{date:'2020-01-01',close:10},{date:'2020-01-20',close:20}]).length,2);});
test('9 profiles x 4 scopes with counts; dates clamp leap years',()=>{const d=rows([100,90,100,110,100]);assert.equal(eventCountMatrix(d,{ticker:'SPX',through:d.at(-1).date}).length,36);assert.equal(eventPeriodStart('2024-02-29',12),'2023-02-28');});
test('daily MA warmup preserved regardless visible period; 1/3/5 confirmation is separate later observation',()=>{const d=rows([...Array(30).fill(100),90,89,88,110,111,112]);const r=movingAverageEvents(d,{...opts,periods:[20]});const e=r.events.find(x=>x.direction==='down');assert.equal(e.date,d[30].date);assert.deepEqual(e.confirm.map(x=>x.status),['confirmed','confirmed','failed']);assert.equal(e.confirm[1].date,d[32].date);const restricted=movingAverageEvents(d,{...opts,from:d[30].date,periods:[20]});assert.deepEqual(restricted.events,r.events);});
test('monthly MA excludes last month and uses actual month buckets, no daily substitute',()=>{const d=rows(Array.from({length:220},(_,i)=>i<180?100:90));const r=monthlyFiveMA(d,opts);assert.ok(r.series.some(x=>x.ma===100));assert.ok(r.pending.length===1);assert.ok(r.events.every(x=>x.confirmationDate>x.date));assert.ok(r.series.every(x=>x.date<r.pending[0].date));assert.equal(r.modelEligible,false);});

test('monthly follow uses completed future month buckets; unfinished month stays provisional',()=>{const d=rows(Array.from({length:480},(_,i)=>i<180?100:90));const r=monthlyFiveMA(d,{ticker:'NDX',from:d[0].date,to:d.at(-1).date});const e=r.events.find(x=>x.direction==='down');assert.ok(e);assert.deepEqual(e.follow.map(x=>x.months),[1,3,6,12]);assert.equal(e.follow[0].status,'observed');assert.ok(e.follow[0].confirmationDate>e.follow[0].date);assert.equal(e.follow.at(-1).status,'not-observed');assert.ok(Number.isFinite(r.pending.at(-1).ma));assert.equal(r.pending.at(-1).status,'month-end-unconfirmed');});

test('explicit as-of caps move follow-up, with post-cutoff suffix unable to change result',()=>{
 const d=rows([100,90,95,110,120,130]);const to=d[1].date,asOf=d[2].date;
 const o={...opts,to,asOf,windows:[1],thresholds:[3]};
 const r=discoverMoves(d,o);assert.deepEqual(r,discoverMoves(d.slice(0,3),o));
 const e=r.events[0];assert.equal(e.follow[0].date,asOf);assert.equal(e.follow[1].status,'not-observed');
 assert.equal(discoverMoves(d,{...o,asOf:undefined}).events[0].follow[1].status,'observed');
 assert.throws(()=>discoverMoves(d,{...o,asOf:d[0].date}),/기준일/);
});
test('explicit as-of caps daily MA confirmation and follow-up',()=>{
 const d=rows([...Array(30).fill(100),90,89,88,110,111,112]);const o={...opts,to:d[30].date,asOf:d[31].date,periods:[20]};
 const r=movingAverageEvents(d,o);assert.deepEqual(r,movingAverageEvents(d.slice(0,32),o));
 const e=r.events.find(x=>x.direction==='down');assert.deepEqual(e.confirm.map(x=>x.status),['confirmed','not-observed','not-observed']);
 assert.equal(e.follow[0].status,'observed');assert.equal(e.follow[1].status,'not-observed');
});
test('monthly as-of withholds next-month confirmation and later outcomes until available',()=>{
 const d=rows(Array.from({length:480},(_,i)=>i<180?100:90));
 const all=monthlyFiveMA(d,{...opts,to:d.at(-1).date});const e=all.events.find(x=>x.direction==='down');assert.ok(e);
 const o={...opts,to:e.date,asOf:e.date};const pending=monthlyFiveMA(d,o);
 assert.ok(!pending.events.some(x=>x.id===e.id));assert.equal(pending.pending.at(-1).date,e.date);
 const confirmed=monthlyFiveMA(d,{...o,asOf:e.confirmationDate});
 const found=confirmed.events.find(x=>x.id===e.id);assert.ok(found);
 assert.ok(found.follow.every(x=>x.status==='not-observed'));
 assert.deepEqual(confirmed,monthlyFiveMA(d.filter(r=>r.date<=e.confirmationDate),{...o,asOf:e.confirmationDate}));
});

test('2000 inclusive boundary excludes every older warmup and event; preserves input bytes and later warmup',()=>{const old=rows(Array(35).fill(100),'1999-11-27'),future=rows([50,51,52,53,54,55,56],'2000-01-01');const mixed=[...old,...future],snapshot=JSON.stringify(mixed),o={ticker:'NDX',from:'2000-01-01',to:future.at(-1).date};assert.equal(old.at(-1).date,'1999-12-31');assert.deepEqual(splitEventRows(mixed),[future]);assert.deepEqual(discoverMoves(mixed,{...o,windows:[1],thresholds:[3]}),discoverMoves(future,{...o,windows:[1],thresholds:[3]}));assert.equal(discoverMoves(mixed,{...o,windows:[1]}).coverage.completeWindowCounts[1],6);const ma=movingAverageEvents(mixed,{...o,periods:[5]});assert.equal(ma.series[0].ma[5],null);assert.equal(ma.series[4].ma[5],52);assert.deepEqual(ma,movingAverageEvents(future,{...o,periods:[5]}));assert.deepEqual(monthlyFiveMA(mixed,o),monthlyFiveMA(future,o));assert.equal(eventPeriodStart('2000-01-15',120),'2000-01-01');assert.ok(eventCountMatrix(mixed,{ticker:'NDX',through:future.at(-1).date}).every(x=>x.from==='2000-01-01'));for(const fn of [discoverMoves,movingAverageEvents,monthlyFiveMA])assert.throws(()=>fn(mixed,{...o,from:'1999-12-31'}));assert.equal(JSON.stringify(mixed),snapshot);});

test('608 explicit event date range intersects supplied coverage and keeps separate follow-up cutoff',()=>{const d=rows([100,90,105,104,103,102]);const range=resolveEventResearchRange(d[1].date,d[2].date,d[0].date,d.at(-1).date);assert.deepEqual(range,{from:d[1].date,to:d[2].date,asOf:d.at(-1).date,clipped:false});const {clipped,...r}=range;const a=discoverMoves(d,{ticker:'NDX',...r,windows:[1],thresholds:[3]});assert.deepEqual(a.hits.map(x=>x.date),[d[1].date,d[2].date]);assert.ok(a.events.every(e=>e.date<=r.to));assert.equal(a.events.find(e=>e.date===d[2].date).follow.find(x=>x.sessions===3).date,d.at(-1).date);assert.deepEqual(resolveEventResearchRange('2019-01-01','2021-01-01',d[0].date,d.at(-1).date),{from:d[0].date,to:d.at(-1).date,asOf:d.at(-1).date,clipped:true});assert.equal(resolveEventResearchRange('2021-01-01','2021-02-01',d[0].date,d.at(-1).date),null);for(const [a,b] of [['1999-12-31','2020-01-01'],['2020-02-30','2020-03-01'],['2020-02-01','2020-01-01'],['','2020-01-01']])assert.throws(()=>resolveEventResearchRange(a,b,d[0].date,d.at(-1).date));});

test('609 independent index threshold selection preserves common defaults and rejects invalid conditions',()=>{assert.deepEqual(resolveEventThresholds('NDX','both'),[3,5]);assert.deepEqual(resolveEventThresholds('SPX','both'),[3,5]);const selection={NDX:'3',SPX:'1.5'},d=rows([100,102,100,104,100]);const run=ticker=>discoverMoves(d,{...opts,ticker,windows:[1],thresholds:resolveEventThresholds(ticker,'individual',selection)});assert.equal(run('NDX').hits.length,2);assert.equal(run('SPX').hits.length,4);assert.deepEqual(resolveEventThresholds('SPX','individual',{NDX:'3',SPX:'both'}),[3,5]);for(const value of ['','0','16','NaN','2.1','individual'])assert.throws(()=>resolveEventThresholds('NDX','individual',{NDX:value}));assert.throws(()=>resolveEventThresholds('QQQ','both'));});

test('613 separates overlapping threshold hits, intervals, dates and temporal groups without inventing causal counts',()=>{const r=discoverMoves(rows([100,90,81,72.9]),{...opts,windows:[1],thresholds:[3,5]});assert.deepEqual(describeMoveCounts(r),{conditionHits:6,uniqueIntervals:3,uniqueDates:3,temporalClusters:3,upClusters:0,downClusters:3,independentEvents:null,causalityVerified:false});assert.deepEqual(describeMoveCounts({hits:[],events:[]}),{conditionHits:0,uniqueIntervals:0,uniqueDates:0,temporalClusters:0,upClusters:0,downClusters:0,independentEvents:null,causalityVerified:false});});

test('614 rolling cutoff replay distinguishes new hits, retained groups and expired hits without mutating prior records',()=>{const d=[...rows([100,90,100],'2020-01-01'),...rows([100,90,81,100],'2023-01-01')],copy=structuredClone(d),v=replayRollingMoveUpdate(d,{ticker:'NDX',previousThrough:'2023-01-02',through:'2023-01-04',windows:[1],thresholds:[3,5]});assert.equal(v.previousFrom,'2020-01-02');assert.equal(v.currentFrom,'2020-01-04');assert.equal(v.newHitCount,4);assert.equal(v.expiredHitCount,4);assert.equal(v.newOnlyCandidates.length,2);assert.equal(v.continuedCandidates.length,1);assert.equal(v.priorOnlyCandidates.length,2);assert.equal(v.actualPriorSnapshotVerified,false);assert.equal(v.automaticRegistration,false);assert.equal(v.modelEligible,false);assert.deepEqual(d,copy);assert.throws(()=>replayRollingMoveUpdate(d,{ticker:'NDX',previousThrough:'2023-01-05',through:'2023-01-04'}));assert.throws(()=>replayRollingMoveUpdate(d,{ticker:'NDX',previousThrough:'2022-12-31',through:'2023-01-04'}));});

test('manual event uses only exact observed anchor and boundaries in a single segment',()=>{
 const rows=Array.from({length:80},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:100+i}));
 const opt={ticker:'NDX',from:rows[1].date,date:rows[4].date,to:rows[7].date};const e=createManualEventCandidate(rows,opt);
 assert.equal(e.id,'MANUAL-NDX-'+opt.from+'-'+opt.date+'-'+opt.to);assert.equal(e.observedCount,7);assert.ok(Math.abs(e.periodReturnPct-100*(107/101-1))<1e-9);assert.equal(e.follow[0].date,rows[5].date);assert.equal(e.direction,null);assert.equal(e.modelEligible,false);assert.equal(e.calendarVerified,false);
 assert.notEqual(createManualEventCandidate(rows,{...opt,ticker:'SPX'}).id,e.id);assert.deepEqual(manualEventPeriod(e),{from:opt.from,date:opt.date,to:opt.to});assert.equal(manualEventPeriod({...e,ticker:'SPX'}),null);assert.equal(manualEventPeriod({...e,date:rows[6].date}),null);
 for(const o of [{...opt,date:'1999-12-31'},{...opt,to:'2025-01-01'},{...opt,from:rows[6].date},{...opt,date:'2024-02-30'}])assert.throws(()=>createManualEventCandidate(rows,o));
 const missing=rows.map((r,i)=>i===3?{...r,close:null}:r);assert.throws(()=>createManualEventCandidate(missing,opt),/동일 연속 입력구간/);
});

test('extended daily MA persistence confirms only complete observation windows and preserves default horizons',()=>{
 const d=rows([...Array(20).fill(100),...Array.from({length:70},(_,i)=>90-i/2)]);
 const config={...opts,periods:[5],to:d.at(-1).date};
 const base=movingAverageEvents(d,config),extended=movingAverageEvents(d,{...config,confirmationWindows:MA_CONFIRMATION_WINDOWS});
 assert.equal(base.events.length,1);assert.deepEqual(base.events[0].confirm,extended.events[0].confirm.slice(0,3));assert.deepEqual(extended.events[0].confirm.map(c=>[c.sessions,c.status]),MA_CONFIRMATION_WINDOWS.map(n=>[n,'confirmed']));
 assert.equal(extended.events[0].confirm.at(-1).date,d[79].date);
 const cut=movingAverageEvents(d,{...config,confirmationWindows:MA_CONFIRMATION_WINDOWS,asOf:d[29].date,to:d[25].date});assert.deepEqual(cut.events[0].confirm.map(c=>c.status),['confirmed','confirmed','confirmed','confirmed','not-observed','not-observed']);
 const gap=rows([...Array(20).fill(100),90,89,88,null,...Array(70).fill(80)]);
 assert.deepEqual(movingAverageEvents(gap,{...config,confirmationWindows:MA_CONFIRMATION_WINDOWS}).events[0].confirm.map(c=>c.status),['confirmed','confirmed','not-observed','not-observed','not-observed','not-observed']);
 assert.throws(()=>movingAverageEvents(d,{...config,confirmationWindows:[2]}));
});
test('MA strength and persistence summaries use scoped anchors and separate full-window failure from missing data',()=>{
 const d=rows([...Array(20).fill(100),90,89,88,110,111,112]);
 const config={...opts,to:d.at(-1).date,periods:[5,240],confirmationWindows:MA_CONFIRMATION_WINDOWS};
 const r=movingAverageEvents(d,config),stats=summarizeMAConfirmation(r.events,config);
 const v=stats.find(x=>x.period===5&&x.direction==='down');assert.equal(v.candidates,1);assert.equal(v.medianAbsoluteGapPct,Math.abs(r.events.find(e=>e.direction==='down').gapPct));
 assert.deepEqual(v.windows.map(w=>[w.confirmed,w.failed,w.notObserved]),[[1,0,0],[1,0,0],[0,1,0],[0,0,1],[0,0,1],[0,0,1]]);
 for(const s of stats)for(const w of s.windows)assert.equal(w.confirmed+w.failed+w.notObserved,s.candidates);
 assert.ok(stats.filter(x=>x.period===240).every(x=>x.candidates===0&&x.medianAbsoluteGapPct===null));
 const scoped=summarizeMAConfirmation(r.events,{...config,from:d[21].date,direction:'down'});assert.ok(scoped.every(x=>x.candidates===0&&x.medianAbsoluteGapPct===null));assert.equal(scoped.length,2);
 assert.throws(()=>summarizeMAConfirmation([...r.events,...r.events],config));
});

test('675: eight daily SMA periods exact directions, independent arithmetic, bounded coverage and missing warmup',()=>{
 const periods=[5,10,20,50,60,120,200,240],d=rows([...Array(260).fill(100),150,20,null,...Array(10).fill(100)],'2020-01-01'),snapshot=JSON.stringify(d);
 for(const ticker of ['NDX','SPX']){
  const config={ticker,from:d[0].date,to:d.at(-1).date,asOf:d.at(-1).date,periods};
  const r=movingAverageEvents(d,config);assert.equal(r.calendarVerified,false);assert.equal(r.modelEligible,false);
  assert.deepEqual(r.eligibleByPeriod,Object.fromEntries(periods.map(p=>[p,262-p+Math.max(0,10-p)])));
  assert.equal(r.eligible,Object.values(r.eligibleByPeriod).reduce((a,b)=>a+b,0));
  for(const p of periods){
   const found=r.events.filter(e=>e.period===p);assert.deepEqual(found.map(e=>[e.date,e.direction]),[[d[261].date,'down'],[d[260].date,'up']]);
   for(const e of found){const i=d.findIndex(x=>x.date===e.date),reference=d.slice(i-p+1,i+1).reduce((sum,x)=>sum+x.close,0)/p;assert.ok(Math.abs(e.ma-reference)<1e-9);assert.equal(e.ticker,ticker);assert.equal(e.modelEligible,false);}
   const after=r.series.find(x=>x.date===d[263].date);assert.equal(after.ma[p],null);
   const cutoff=movingAverageEvents(d,{...config,from:d[260].date,to:d[261].date,asOf:d[261].date,periods:[p]});
   assert.equal(cutoff.eligibleByPeriod[p],2);assert.deepEqual(cutoff.events.map(e=>[e.date,e.direction]),found.map(e=>[e.date,e.direction]));
  }
  const short=movingAverageEvents(d,{...config,from:d[263].date});assert.deepEqual(short.eligibleByPeriod,Object.fromEntries(periods.map(p=>[p,Math.max(0,10-p)])));assert.equal(short.events.length,0);
 }
 assert.equal(JSON.stringify(d),snapshot);
});

test('679: exact contiguous persistence, equality and opposite break, cutoff and gap distinct from complete-window confirmation',()=>{
 const periods=[5],d=rows([...Array(20).fill(100),90,89,88,110,111,112]);
 const o={ticker:'NDX',from:d[0].date,to:d.at(-1).date,asOf:d.at(-1).date,periods,confirmationWindows:MA_CONFIRMATION_WINDOWS};
 let r=movingAverageEvents(d,o),down=r.events.find(e=>e.direction==='down'),up=r.events.find(e=>e.direction==='up');
 assert.deepEqual(down.persistence,{observedSessions:3,lastMaintainedDate:d[22].date,status:'ended',breakDate:d[23].date,breakReason:'opposite'});
 assert.deepEqual(up.persistence,{observedSessions:3,lastMaintainedDate:d[25].date,status:'right-censored',breakDate:null,breakReason:null});
 assert.equal(down.confirm.find(c=>c.sessions===10).status,'not-observed');
 const stats=summarizeMAConfirmation(r.events,o),a=stats.find(g=>g.direction==='down'),b=stats.find(g=>g.direction==='up');
 assert.deepEqual([a.durationEnded,a.durationCensored,a.durationUnknown,a.medianEndedDuration,a.longestCensoredLowerBound],[1,0,0,3,null]);
 assert.deepEqual([b.durationEnded,b.durationCensored,b.durationUnknown,b.medianEndedDuration,b.longestCensoredLowerBound],[0,1,0,null,3]);
 const cut=movingAverageEvents(d,{...o,to:d[20].date,asOf:d[21].date});assert.deepEqual(cut.events[0].persistence,{observedSessions:2,lastMaintainedDate:d[21].date,status:'right-censored',breakDate:null,breakReason:null});
 assert.deepEqual(cut,movingAverageEvents(d.slice(0,22),{...o,to:d[20].date,asOf:d[21].date}));
 const equal=rows([...Array(20).fill(100),110,102.5,120]);const eq=movingAverageEvents(equal,{...o,to:equal.at(-1).date,asOf:equal.at(-1).date}).events.find(e=>e.date===equal[20].date);
 assert.deepEqual(eq.persistence,{observedSessions:1,lastMaintainedDate:equal[20].date,status:'ended',breakDate:equal[21].date,breakReason:'equal'});
 const gap=rows([...Array(20).fill(100),90,89,null,120,125,130]);const g=movingAverageEvents(gap,{...o,to:gap.at(-1).date,asOf:gap.at(-1).date}).events[0];assert.deepEqual(g.persistence,{observedSessions:2,lastMaintainedDate:gap[21].date,status:'right-censored',breakDate:null,breakReason:null});
 const legacy={...down};delete legacy.persistence;const l=summarizeMAConfirmation([legacy],o).find(x=>x.direction==='down');assert.equal(l.durationUnknown,1);assert.equal(l.medianEndedDuration,null);
 assert.throws(()=>summarizeMAConfirmation([{...down,persistence:{...down.persistence,breakDate:down.date}}],o));
});
test('679: duration beyond sixty observations and completed-only medians, with no fabricated end or date',()=>{
 const d=rows([...Array(250).fill(100),...Array.from({length:90},(_,i)=>95-i/2),120,121]);
 const p=[5,10,20,50,60,120,200,240];
 for(const ticker of ['NDX','SPX']){
  const config={ticker,from:d[0].date,to:d.at(-1).date,asOf:d.at(-1).date,periods:p,confirmationWindows:MA_CONFIRMATION_WINDOWS},r=movingAverageEvents(d,config);
  for(const period of p){const down=r.events.find(e=>e.period===period&&e.direction==='down'),up=r.events.find(e=>e.period===period&&e.direction==='up');assert.equal(down.persistence.observedSessions,90);assert.equal(down.persistence.breakDate,d[340].date);assert.equal(up.persistence.observedSessions,2);assert.equal(up.persistence.status,'right-censored');assert.ok(down.confirm.every(c=>c.status==='confirmed'));assert.equal(down.modelEligible,false);}
  for(const g of summarizeMAConfirmation(r.events,config)){assert.equal(g.durationEnded+g.durationCensored+g.durationUnknown,g.candidates);assert.equal(g.medianEndedDuration,g.direction==='down'?90:null);}
 }
});

test('690 monthly provisional crossings preserve exact dates and never inflate monthly events',()=>{
 const d=rows(Array(214).fill(100)).map(r=>({...r,close:r.date==='2020-06-05'?90:r.date==='2020-06-20'?110:r.date.startsWith('2020-07')?80:100}));
 const o={ticker:'NDX',from:'2020-01-01',to:d.at(-1).date},before=JSON.stringify(d),r=monthlyFiveMA(d,o);
 const june=r.intramonth.find(m=>m.month==='2020-06'),july=r.intramonth.find(m=>m.month==='2020-07');
 assert.deepEqual(june.downDates,['2020-06-05']);assert.deepEqual(june.upDates,['2020-06-20']); // equality is not an up-cross
 assert.equal(june.lastSide,'equal');assert.equal(june.recoveredAtLast,true);assert.equal(june.confirmationDate,'2020-07-01');
 assert.deepEqual(july.downDates,['2020-07-01']);assert.equal(july.lastSide,'below');assert.equal(july.recoveredAtLast,false);assert.equal(july.confirmationDate,'2020-08-01');
 assert.deepEqual(r.events.filter(e=>e.direction==='down').map(e=>e.date),['2020-07-31']);
 for(const date of ['2020-06-05','2020-06-06','2020-06-30']){
  const q=monthlyFiveMA(d,{...o,to:date,asOf:date}),p=q.intramonth.at(-1);
  assert.equal(p.date,date);assert.equal(p.confirmationDate,null);assert.equal(p.status,'month-end-unconfirmed');assert.deepEqual(p.downDates,['2020-06-05']);assert.equal(p.recoveredAtLast,date!=='2020-06-05');assert.ok(!q.events.some(e=>e.date>= '2020-06-01'));
 }
 assert.equal(JSON.stringify(d),before);assert.ok(r.intramonth.every(m=>!m.calendarVerified&&!m.modelEligible));
});
test('690 monthly path only uses four contiguous prior months and rejects missing warmup or bridged observations',()=>{
 const d=rows(Array(214).fill(100)),o={ticker:'SPX',from:'2020-01-01',to:d.at(-1).date},r=monthlyFiveMA(d,o);
 assert.equal(r.intramonth[0].month,'2020-05');assert.equal(r.intramonth[0].initialSignAvailable,false);assert.equal(r.intramonth[1].initialSignAvailable,true);
 const broken=d.filter(x=>!(x.date>='2020-04-01'&&x.date<='2020-04-15')),p=monthlyFiveMA(broken,o);
 assert.ok(!p.intramonth.some(m=>m.month==='2020-05'||m.month==='2020-06'||m.month==='2020-07'));
 const warm=monthlyFiveMA(d,{...o,from:'2020-06-01',to:'2020-06-30',asOf:'2020-07-01'});
 assert.equal(warm.intramonth.length,1);assert.equal(warm.intramonth[0].confirmationDate,'2020-07-01');
});


test('727 recent observed day/week uses supplied closes, seven inclusive calendar days, no future or missing-session assumption',()=>{
 const d=[{date:'1999-12-31',close:9},{date:'2000-01-03',close:10},{date:'2000-01-07',close:11},{date:'2000-01-08',close:null},{date:'2000-01-10',close:12}];
 const range={from:'2000-01-01',to:'2000-01-09'};
 assert.deepEqual(recentEventListRange(d,{...range,period:'day'}),{from:'2000-01-07',to:'2000-01-07',calendarVerified:false});
 assert.deepEqual(recentEventListRange(d,{...range,period:'week'}),{from:'2000-01-01',to:'2000-01-07',calendarVerified:false});
 assert.deepEqual(recentEventListRange(d,{...range,from:'2000-01-04',period:'week'}),{from:'2000-01-04',to:'2000-01-07',calendarVerified:false});
 assert.equal(recentEventListRange(d,{from:'2000-01-08',to:'2000-01-09',period:'week'}),null);
 assert.throws(()=>recentEventListRange(d,{...range,period:'other'}));
});

test('731 36-month requested focus remains distinct from actual numeric observations and null gap markers',()=>{
 const r=[{date:'2000-01-01',close:10},{date:'2021-04-29',close:20},{date:'2021-04-30',close:21},{date:'2021-05-01',close:null},{date:'2024-04-29',close:22}];
 const from=eventPeriodStart('2024-04-30',36);
 assert.equal(from,'2021-04-30');assert.deepEqual(describeEventResearchCoverage(r,{from,to:'2024-04-30'}),{from,to:'2024-04-30',firstObservation:'2021-04-30',lastObservation:'2024-04-29',observations:2,missingOrBoundaryMarkers:1,fromBeforeFirst:false,toAfterLast:true,calendarVerified:false,sourceVerified:false});
 const empty=describeEventResearchCoverage(r,{from:'2021-05-01',to:'2021-05-02'});assert.equal(empty.observations,0);assert.equal(empty.firstObservation,null);assert.equal(empty.missingOrBoundaryMarkers,1);assert.equal(empty.fromBeforeFirst,null);
 assert.throws(()=>describeEventResearchCoverage(r,{from:'1999-12-31',to:'2024-04-30'}));
});

test('737 shared MA display and event algorithm respects all windows, 2000 cutoff, null and long date boundaries',()=>{
 const before=rows(Array(10).fill(999),'1999-12-22'),first=rows(Array.from({length:280},(_,i)=>100+i),'2000-01-01'),second=rows(Array.from({length:260},(_,i)=>500+i),'2001-01-01'),third=rows([null,900,901,902,903,904,905],'2001-09-18'),all=[...before,...first,...second,...third];
 const display=displayEventMovingAverages(all,EVENT_MAS),events=movingAverageEvents(all,{ticker:'NDX',from:first[0].date,to:third.at(-1).date,periods:EVENT_MAS});
 assert.equal(display[0].date,'2000-01-01');assert.equal(display[0].ma5,null);assert.equal(display.find(r=>r.date===second[0].date).gapBefore,true);
 for(const x of events.series){const d=display.find(r=>r.date===x.date);for(const n of EVENT_MAS)assert.equal(d['ma'+n],x.ma[n]);}
 for(const group of [first,second]){const last=display.find(r=>r.date===group.at(-1).date);for(const n of EVENT_MAS)assert.equal(last['ma'+n],group.slice(-n).reduce((s,r)=>s+r.close,0)/n);}
 const early=display.find(r=>r.date===second[3].date);assert.equal(early.ma5,null);assert.equal(early.ma240,null);
 assert.equal(display.find(r=>r.date===third[0].date).close,null);assert.equal(display.find(r=>r.date===third[1].date).gapBefore,true);assert.equal(display.at(-1).ma5,903);
 const crop=events.series.filter(r=>r.date>=second[250].date);assert.ok(crop.length);assert.equal(crop[0].ma[240],display.find(r=>r.date===crop[0].date).ma240);
});

// 818: exact approved initial (not calibrated) index/window profile, legacy comparisons unchanged.
test('818 proposed per-index and per-window thresholds are inclusive, symmetric and isolated from legacy filters',()=>{
 const profile='initial-index-window', windows=[1,3,5,10,20], expected={NDX:[3,4,5,7,10],SPX:[2,3,4,6,8]};
 for(const ticker of ['NDX','SPX'])for(const [i,w] of windows.entries()){
  const threshold=expected[ticker][i];
  assert.equal(initialIndexWindowThreshold(ticker,w),threshold);
  for(const sign of [-1,1]){
   const d=rows([...Array(w).fill(100),100+sign*threshold]);
   const o={...opts,ticker,from:d.at(-1).date,to:d.at(-1).date,windows:[w],thresholdProfile:profile};
   const a=discoverMoves(d,o); assert.equal(a.hits.length,1);assert.equal(a.hits[0].threshold,threshold);assert.equal(a.hits[0].direction,sign===1?'up':'down');assert.equal(a.modelEligible,false);
   d.at(-1).close=100+sign*(threshold-.01);assert.equal(discoverMoves(d,o).hits.length,0);
  }
 }
 const d=rows([100,102.5,100,103.5,100,106,...Array(22).fill(100)]),q={...opts,windows};
 for(const ticker of ['NDX','SPX']){
  const actual=discoverMoves(d,{...q,ticker,thresholdProfile:profile});
  assert.deepEqual(actual.hits.map(h=>[h.date,h.window,h.threshold]).sort(),windows.flatMap(w=>discoverMoves(d,{...q,ticker,windows:[w],thresholds:[initialIndexWindowThreshold(ticker,w)]}).hits.map(h=>[h.date,h.window,h.threshold])).sort());
  assert.deepEqual(discoverMoves(d,{...q,ticker}),discoverMoves(d,{...q,ticker,thresholds:[3,5],thresholdProfile:null}));
 }
 assert.throws(()=>initialIndexWindowThreshold('QQQ',1));assert.throws(()=>initialIndexWindowThreshold('NDX',7));assert.throws(()=>discoverMoves(d,{...q,thresholdProfile:'unknown'}));
 const replay=replayRollingMoveUpdate(d,{ticker:'SPX',previousThrough:d[1].date,through:d[2].date,windows:[1],thresholdProfile:profile});
 assert.equal(replay.newHitCount,1);
});

import {reviewIndexThresholds} from '../src/analysis/phase2-event-discovery.mjs';
test('23-40 fixed cuts match discovery and use the sample deviation without future rows',()=>{
 const data=rows([100,102,98.94,500]),selection={...opts,to:'2020-01-03',windows:[1]};
 const [n]=reviewIndexThresholds(data,selection);
 assert.equal(n.n,2);assert.ok(Math.abs(n.sdPct-5/Math.sqrt(2))<1e-8);
 assert.deepEqual([n.up,n.down,n.common3,n.common5,n.hitRatePct],[0,1,1,0,50]);
 const [s]=reviewIndexThresholds(data,{...selection,ticker:'SPX'});
 assert.deepEqual([s.up,s.down,s.hitRatePct],[1,1,100]);
 assert.deepEqual(reviewIndexThresholds(data.slice(0,3),selection),[n]);
 for(const ticker of ['NDX','SPX']){
  const d=rows(Array.from({length:60},(_,i)=>100+Math.sin(i)*7));
  const m=discoverMoves(d,{...opts,ticker,thresholdProfile:'initial-index-window'});
  for(const v of reviewIndexThresholds(d,{...opts,ticker})){
   assert.equal(v.n,m.coverage.completeWindowCounts[v.window]);
   assert.equal(v.up+v.down,m.hits.filter(h=>h.window===v.window).length);
  }
 }
});
test('23-40 no crossing missing values or long gaps, no false zero volatility',()=>{
 const [one,none]=reviewIndexThresholds([...rows([100,null,130,130]),...rows([160],'2020-01-24')],{...opts,windows:[1,3]});
 assert.deepEqual([one.n,one.sdPct,one.hitRatePct,none.n,none.hitRatePct],[1,null,0,0,null]);
 assert.throws(()=>reviewIndexThresholds([],{...opts,ticker:'TSLA'}));
});

test('window coverage reconciles each numeric endpoint once despite gaps and overlapping thresholds',()=>{
 const d=rows([100,90,80,null,70,60,50,40]);
 const x=discoverMoves(d,{...opts,windows:[1,3]});
 assert.deepEqual(x.coverage.windows[3],{first:d[7].date,last:d[7].date,initial:3,afterGap:3,priorBase:0});
 for(const n of [1,3]){
  const w=x.coverage.windows[n];
  assert.equal(w.initial+w.afterGap+x.coverage.completeWindowCounts[n],7);
 }
});
test('prior-range warmup is used only within the same segment and ignores later data',()=>{
 const d=[...rows([100,90,80,70]),...rows([50,40,30],'2020-01-12')];
 const options={...opts,from:d[3].date,to:d[5].date,windows:[3]};
 const x=discoverMoves(d,options).coverage;
 assert.deepEqual(x.windows[3],{first:d[3].date,last:d[3].date,initial:0,afterGap:2,priorBase:1});
 assert.deepEqual(x,discoverMoves(d.slice(0,6),options).coverage);
 const empty=discoverMoves(d,{...options,from:d[4].date}).coverage;
 assert.equal(empty.windows[3].first,null);assert.equal(empty.completeWindowCounts[3],0);
});

test('manual study drawdown can cross the anchor but each subperiod resets its running peak',()=>{
 const d=rows([90,120,100,80,110,30]);
 const o={ticker:'NDX',from:d[0].date,date:d[2].date,to:d[4].date};
 const {before,after,whole}=createManualEventCandidate(d,o).spans;
 assert.deepEqual([before.intervals,after.intervals,whole.intervals],[2,2,4]);
 assert.deepEqual([whole.peakDate,whole.troughDate],[d[1].date,d[3].date]);
 assert.equal(after.peakDate,d[2].date);
 assert.ok(Math.abs(after.maxDrawdownPct+20)<1e-9);
 assert.ok(Math.abs((1+before.returnPct/100)*(1+after.returnPct/100)-(1+whole.returnPct/100))<1e-12);
 assert.deepEqual(createManualEventCandidate(d.slice(0,5),o).spans.whole,whole);
});
test('a single observed date has no measurable return and flat prices have no decline dates',()=>{
 const d=rows([100,100]);
 const a=createManualEventCandidate(d,{ticker:'SPX',from:d[0].date,date:d[0].date,to:d[1].date});
 assert.equal(a.spans.before.returnPct,null);assert.equal(a.spans.before.maxDrawdownPct,null);
 assert.deepEqual([a.spans.after.maxDrawdownPct,a.spans.after.troughDate],[0,null]);
});

import {manualEventLevels} from '../src/analysis/phase2-event-discovery.mjs';
test('manual anchor averages include their own close, deduplicate dates and respect the end',()=>{
 const d=rows([10,20,30,40,50,60,999]);
 const e=createManualEventCandidate(d,{ticker:'NDX',from:d[4].date,date:d[4].date,to:d[5].date});
 const x=manualEventLevels(d,e);
 assert.deepEqual(x.map(a=>a.roles),[['from','date'],['to']]);
 assert.deepEqual(x.map(a=>a.averages[0].mean),[30,40]);
 assert.equal(x[0].averages[1].distancePct,null);
 assert.equal(x[1].averages[0].distancePct,50);
 assert.deepEqual(x,manualEventLevels(d.slice(0,6),e));
});
test('manual levels prohibit crossing gaps and discard warmup before a gap',()=>{
 const d=rows([100,100,100,100,null,100,100,110]);
 const e=createManualEventCandidate(d,{ticker:'SPX',from:d[5].date,date:d[6].date,to:d[7].date});
 assert.equal(manualEventLevels(d,e)[2].averages[0].mean,null);
 d[6].close=null;
 assert.throws(()=>manualEventLevels(d,e));
});

import {reviewPriorDeclines} from '../src/analysis/phase2-event-discovery.mjs';
const sampleCloses=values=>values.map((close,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close}));
const block=(a,b)=>[100,100,100,100,100,a,100,100,100,b,100,100];
const priorStudy=(values,changes={})=>reviewPriorDeclines(sampleCloses(values),{ticker:'NDX',from:'2024-01-01',to:'2024-12-31',...changes});
test('fixed blocks keep disjoint inputs, exact thresholds, separate false alarm denominators and misses',()=>{
 const x=priorStudy([...block(95,95),...block(95,96),...block(96,95),...block(96,96),...block(97,97)]);
 const a=x.blocks[0];assert.deepEqual(a.cases.map(v=>v.bucket),['tp','fp','fn','tn','tn']);
 assert.equal(a.alertFalseRate,.5);assert.equal(a.controlFalseRate,1/3);assert.equal(a.missRate,.5);
 assert.equal(a.cases[0].breach,'2024-01-10');
 for(const b of x.blocks)b.cases.forEach((v,i)=>{if(i)assert.ok(v.start>b.cases[i-1].end);});
 assert.equal(priorStudy(block(96,96),{ticker:'SPX'}).blocks[0].tp,1);
});
test('no gap bridging, no future tail, no warning rate from an empty denominator',()=>{
 const a=block(95,95);a[7]=null;
 assert.ok(priorStudy(a).blocks.every(b=>!b.cases.length));
 const b=priorStudy(block(95,95),{to:'2024-01-11'}).blocks[0];
 assert.equal(b.pending,1);assert.equal(b.missRate,null);assert.equal(b.alertFalseRate,null);
 assert.equal(priorStudy(block(100,100)).blocks[0].alertFalseRate,null);
});

import {discoverSessionMoves} from '../src/analysis/phase2-event-discovery.mjs';
test('23-39 early close, holiday and weekend use trading sessions only, missing session breaks the window',()=>{
 const input=rows([100,101,105,900,110,null,null,115],'2024-07-01');
 const opt={ticker:'NDX',from:'2024-07-05',to:'2024-07-08',thresholds:[3]};
 const x=discoverSessionMoves(input,opt);
 assert.equal(x.missing,0);
 assert.deepEqual(x.coverage.completeWindowCounts,{1:2,3:2,5:0,10:0,20:0});
 assert.equal(x.hits.find(h=>h.date==='2024-07-05'&&h.window===1).baseDate,'2024-07-03');
 const y=discoverSessionMoves(input.filter(r=>r.date!=='2024-07-05'),opt);
 assert.equal(y.missing,1);assert.equal(y.hits.length,0);
});
test('23-39 outside calendar and not-yet-available rows cannot create a session return',()=>{
 const opt={ticker:'SPX',from:'2026-12-03',to:'2026-12-08'};
 const input=rows([100,110,200,300,400,500],opt.from);
 const x=discoverSessionMoves(input,opt);
 assert.equal(x.last,'2026-12-04');assert.equal(x.clipped,true);
 assert.ok(x.hits.length>0&&x.hits.every(h=>h.date===x.last));
 assert.equal(discoverSessionMoves(input,{...opt,from:'2026-12-05'}),null);
 assert.throws(()=>discoverSessionMoves(input,{...opt,asOf:'2026-12-04'}));
});

import {createMoveReview} from '../src/analysis/phase2-move-review-groups.mjs';
function reviewInput(ticker,prices=[100,90,80],extra={}){
 const o={...opts,ticker,windows:[1],thresholds:[3,5],direction:'both',...extra};
 return {...o,move:discoverMoves(rows(prices),o)};
}
test('23-45 overlapping thresholds count once per interval and declarations cross indices',()=>{
 const r=createMoveReview([reviewInput('NDX'),reviewInput('SPX')]);
 assert.equal(r.items.length,4);
 const ids=r.items.map(x=>x.id);
 const first=r.assign(ids.slice(0,2),'공시 A');
 assert.equal(r.report().total.declaredEvents,null);
 assert.equal(r.report().total.pending,2);
 r.assign(ids.slice(2),'공시 B');
 assert.equal(r.report().total.declaredEvents,2);
 for(const row of r.report().rows){
  assert.equal(row.observed,2);
  assert.equal(row.declaredEvents,row.direction==='down'?2:0);
 }
 assert.equal(r.report().independentEvents,null);
 assert.equal(r.remove(first),true);
 assert.equal(r.report().total.pending,2);
});
test('23-64 invalid or overlapping assignments do not mutate the reviewed set',()=>{
 const r=createMoveReview([reviewInput('NDX')]),[a,b]=r.items.map(x=>x.id);
 for(const ids of [[],[a,a],[a,'missing']])assert.throws(()=>r.assign(ids,'A'));
 assert.throws(()=>r.assign([a],'  '));
 r.assign([a],'A');
 assert.throws(()=>r.assign([b,a],'B'));
 assert.equal(r.owner(b),undefined);
 r.assign([b],'B');
 assert.equal(r.report().total.declaredEvents,2);
});
test('no eligible observations stay unknown, zero hits stay zero, profiles follow index',()=>{
 const r=createMoveReview([reviewInput('SPX',[100,101],{windows:[1,3],direction:'up',thresholdProfile:'initial-index-window'})]);
 assert.deepEqual(r.report().rows.map(x=>[x.threshold,x.declaredEvents]),[[2,0],[3,null]]);
 assert.equal(r.report().total.declaredEvents,null);
});

test('event review file restores exact memberships across index order and recalculates pending',()=>{
 const a=createMoveReview([reviewInput('NDX'),reviewInput('SPX')]);
 a.assign(a.items.slice(0,2).map(x=>x.id),'공시 A');
 const saved=JSON.parse(JSON.stringify(a.snapshot()));
 const b=createMoveReview([reviewInput('SPX'),reviewInput('NDX')]);
 assert.equal(b.restore(saved),1);
 assert.equal(b.restore(saved),0);
 assert.deepEqual(b.snapshot(),saved);
 assert.equal(b.report().total.pending,2);
 assert.equal(b.report().independentEvents,null);
 const changed=createMoveReview([reviewInput('NDX',[100,90,79]),reviewInput('SPX')]);
 assert.throws(()=>changed.restore(saved));
 assert.equal(changed.report().groups.length,0);
});
test('late member conflict and forged counts never partly restore',()=>{
 const r=createMoveReview([reviewInput('NDX')]);
 for(const x of r.items)r.assign([x.id],x.date);
 const saved=r.snapshot(),b=createMoveReview([reviewInput('NDX')]);
 for(const alter of [
  s=>s.events[1].members[0].returnPct++,
  s=>s.events[1].members.push(s.events[0].members[0]),
  s=>s.events[1].eventId=s.events[0].eventId,
  s=>s.events[1].evidence=' ',
  s=>s.independentEvents=2,
  s=>s.events[1].members[0].thresholds.pop()
 ]){
  const raw=structuredClone(saved);alter(raw);
  assert.throws(()=>b.restore(raw));assert.equal(b.report().total.pending,2);
 }
 b.assign([b.items[1].id],'기존 분류');
 assert.throws(()=>b.restore(saved));assert.equal(b.report().groups.length,1);
 assert.deepEqual(r.snapshot(),saved);
});
test('two conditions distinguish shared intervals from declared events across tickers',()=>{
 const input=[reviewInput('NDX'),reviewInput('SPX')],r=createMoveReview(input);
 const at=(ticker,threshold)=>r.report().rows.findIndex(x=>x.ticker===ticker&&x.threshold===threshold&&x.direction==='down');
 const a=at('NDX',3),b=at('SPX',5),c=at('NDX',5);
 const by=t=>r.items.filter(x=>x.ticker===t).map(x=>x.id);
 const [n1,n2]=by('NDX'),[s1,s2]=by('SPX');
 const shared=r.assign([n1,s1],'joint');
 const first=r.assign([n2],'single');
 assert.equal(r.compareConditions(a,b).partition,null);
 assert.equal(r.compareConditions(a,c).sharedIntervals,2);
 assert.equal(r.compareConditions(a,c).declaredEvents,2);
 const last=r.assign([s2],'second');
 const x=r.compareConditions(a,b);
 assert.deepEqual(x.partition,{both:[shared],leftOnly:[first],rightOnly:[last]});
 assert.deepEqual([x.hits,x.sharedIntervals,x.declaredEvents,x.independentEvents],[4,0,3,null]);
 const copy=createMoveReview(input);copy.restore(JSON.parse(JSON.stringify(r.snapshot())));
 assert.deepEqual(copy.compareConditions(a,b),x);
 r.remove(shared);assert.equal(r.compareConditions(a,b).pending,2);
 assert.throws(()=>r.compareConditions(a,a));assert.throws(()=>r.compareConditions(0,-1));
});
test('zero occurrences and unavailable windows are distinct in a condition pair',()=>{
 const r=createMoveReview([reviewInput('SPX',[100,101],{windows:[1,3],direction:'up'})]);
 assert.equal(r.compareConditions(0,1).declaredEvents,0);
 assert.equal(r.compareConditions(0,2).coverage,false);
 assert.equal(r.compareConditions(0,2).declaredEvents,null);
});

import {followupBoard} from '../src/analysis/phase2-event-followup-board.mjs';
import {followEvent as makeFollow} from '../src/analysis/phase2-event-discovery.mjs';
test('23-177 whole-list follow-up partitions every daily event, separates last date and scope',()=>{
 const d=rows([100,95,96,97,98,99,100]);
 const events=[0,1,1].map(i=>({ticker:'NDX',date:d[i].date,follow:makeFollow(d,i)}));
 events.push({ticker:'NDX',follow:[{months:1}]},{ticker:'SPX',follow:events[0].follow});
 const board=followupBoard(events,d,{ticker:'NDX',through:d[6].date,scopeEnd:d[2].date});
 assert.equal(board.total,3);assert.equal(board.other,1);
 assert.deepEqual(board.periods.map(p=>p.sessions),[1,3,5,10,20,60]);
 assert.deepEqual(board.periods[2].counts,{completed:3,pending:0,gap:0,unmatched:0,latest:2,afterScope:3});
 assert.equal(board.periods[3].records[0].remaining,4);
 assert.equal(board.periods[0].counts.afterScope,0);
});
test('23-177 no gap bridging, stale follow-up or later endpoint promotion',()=>{
 const d=rows([100,101,null,102,103,104]);
 const event={ticker:'NDX',date:d[0].date,follow:makeFollow(d.slice(0,2),0)};
 const read=through=>followupBoard([event],d,{ticker:'NDX',through,scopeEnd:d[0].date}).periods;
 assert.equal(read(d[5].date)[1].counts.gap,1);
 assert.equal(read(d[1].date)[1].records[0].remaining,2);
 assert.equal(read(d[0].date)[0].records[0].observation,null);
 event.follow[0].date=d[3].date;
 assert.equal(read(d[5].date)[0].counts.unmatched,1);
});

test('23-177 repeated IDs count once per ticker, retain same-day signals and hold conflicting horizons',()=>{
 const d=rows(Array.from({length:61},(_,i)=>100+i));
 const event={id:'a',ticker:'NDX',date:d[0].date,follow:makeFollow(d,0)};
 const retry=structuredClone(event),other={...event,id:'b'};
 const read=events=>followupBoard(events,d,{ticker:'NDX',through:d.at(-1).date,scopeEnd:d[0].date});
 const full=read([event,retry,other,{...event,ticker:'SPX'}]);
 assert.equal(full.total,2);
 assert.equal(full.repeated,1);
 assert.equal(full.other,0);
 assert.deepEqual(full.periods.map(p=>p.counts.completed),[2,2,2,2,2,2]);
 retry.follow[2].returnPct+=1;
 for(const copies of [[event,retry],[retry,event]]){
  const review=read(copies);
  assert.deepEqual(review.periods.map(p=>p.counts.completed),[1,1,0,1,1,1]);
  assert.equal(review.periods[2].records[0].observation,null);
 }
 retry.date=d[1].date;
 assert.ok(read([event,retry]).periods.every(p=>p.records[0].ambiguous&&p.counts.unmatched===1));
});

test('23-177 a revised intermediate low or duplicated horizon cannot silently confirm a stale result',()=>{
 const d=rows([100,103,105,106,110,115]);
 const event={ticker:'NDX',id:'a',date:d[0].date,follow:makeFollow(d,0)};
 const read=()=>followupBoard([event],d,{ticker:'NDX',through:d[5].date,scopeEnd:d[0].date}).periods;
 d[2].close=90;
 assert.equal(read()[0].counts.completed,1);
 assert.equal(read()[1].counts.unmatched,1);
 assert.equal(read()[2].records[0].observation,null);
 event.follow=makeFollow(d,0);
 assert.equal(read()[2].counts.completed,1);
 event.follow.push({...event.follow[0]});
 assert.equal(read()[0].counts.unmatched,1);
 assert.equal(read()[1].counts.completed,1);
});

import {reviewEventSessions} from '../src/analysis/phase2-event-session-review.mjs';
import {SESSION_PACKET_FORMAT} from '../src/analysis/phase2-forecast-local-sessions.mjs';
function reviewDates(d,dates=d.map(r=>r.date),opts={}){
 const through=opts.through??d.at(-1).date;
 const event={ticker:'NDX',date:d[0].date,follow:makeFollow(d,0)};
 const board=followupBoard([event],d,{ticker:'NDX',through,scopeEnd:d[0].date});
 const packet={format:SESSION_PACKET_FORMAT,exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2020-01-01T00:00:00Z',
  from:dates[0],through:dates.at(-1),coverage:'complete-declared',sessions:dates,...opts.packet};
 return reviewEventSessions(board,d,packet,{consent:true,asOf:'2026-01-01T00:00:00Z',through,...opts});
}
test('23-177 session comparison keeps exact horizons, declarations and actual gap days separate',()=>{
 const d=rows(Array.from({length:61},(_,i)=>100+i));
 const result=reviewDates(d);
 assert.deepEqual(result.periods.map(p=>p.aligned),[1,1,1,1,1,1]);
 assert.equal(result.calendarVerified,false);assert.equal(result.modelEligible,false);
 const dates=d.map(r=>r.date);
 const missing=reviewDates(d.filter((_,i)=>i!==2),dates);
 assert.equal(missing.periods[0].aligned,1);
 assert.deepEqual(missing.periods[1].checks[0],{state:'missing',date:dates[2],target:dates[3]});
 const closed=reviewDates(d,dates.filter((_,i)=>i!==2));
 assert.equal(closed.periods[1].checks[0].state,'closed');
 assert.equal(closed.periods[1].checks[0].date,dates[2]);
 assert.equal(reviewDates(d,dates.slice(0,2)).periods[1].checks[0].state,'outside');
 assert.equal(reviewDates(d,dates,{through:dates[1]}).periods[1].checks[0].state,'pending');
 assert.equal(reviewDates(d,dates,{asOf:dates[3]+'T23:59:00Z'}).periods[1].checks[0].state,'pending');
});
test('23-177 known closure conflicts, consent, malformed lists and exchange mismatch fail closed',()=>{
 const d=rows([100,101,102,103,104],'2025-01-07');
 const result=reviewDates(d);
 assert.equal(result.periods[0].aligned,1);
 assert.equal(result.periods[1].checks[0].state,'checkpoint');
 assert.throws(()=>reviewDates(d,undefined,{consent:false}));
 assert.throws(()=>reviewDates(d,undefined,{packet:{exchange:'NYSE'}}));
 assert.throws(()=>reviewDates(d,undefined,{packet:{capturedAt:'2027-01-01T00:00:00Z'}}));
 assert.throws(()=>reviewDates(d,[d[0].date,d[0].date]));
});

test('23-177 calendar schedule moves only on observed sessions and isolates insufficient coverage',()=>{
 const d=rows(Array.from({length:61},(_,i)=>100+i));
 const dates=d.map(r=>r.date);
 const early=reviewDates(d,dates,{through:dates[1]});
 assert.deepEqual(early.schedule,{aligned:1,scheduled:5,held:0,next:dates[3],nextCount:1});
 const short=reviewDates(d,dates.slice(0,4),{through:dates[1]});
 assert.deepEqual(short.schedule,{aligned:1,scheduled:1,held:4,next:dates[3],nextCount:1});
 assert.equal(short.periods[2].checks[0].state,'incomplete');
 const gap=reviewDates(d.filter((_,i)=>i!==2),dates,{through:dates[3]});
 assert.deepEqual(gap.schedule,{aligned:1,scheduled:0,held:5,next:null,nextCount:0});
 assert.deepEqual(reviewDates(d,dates).schedule,{aligned:6,scheduled:0,held:0,next:null,nextCount:0});
});

test('23-45 event distribution counts each declared group once per selected condition',()=>{
 const inputs=[reviewInput('NDX'),reviewInput('SPX')],r=createMoveReview(inputs);
 const conditions=r.report().rows.flatMap((x,i)=>x.direction==='down'?[i]:[]);
 const [n1,n2]=r.items.filter(x=>x.ticker==='NDX').map(x=>x.id);
 const [s1,s2]=r.items.filter(x=>x.ticker==='SPX').map(x=>x.id);
 const shared=r.assign([n1,n2,s1],'shared');
 assert.equal(r.summarizeConditions(conditions).distribution,null);
 assert.equal(r.summarizeConditions(conditions).pending,1);
 r.assign([s2],'separate');
 const x=r.summarizeConditions(conditions);
 assert.deepEqual([x.conditionHits,x.hits,x.declaredEvents,x.independentEvents],[8,4,2,null]);
 assert.deepEqual(x.distribution,[0,1,0,1]);
 assert.deepEqual(r.conditionMembers(conditions.slice(0,2)),new Set([n1,n2]));
 const copy=createMoveReview(inputs);
 copy.restore(r.snapshot());
 assert.deepEqual(copy.summarizeConditions([...conditions].reverse()),x);
 r.remove(shared);
 assert.equal(r.summarizeConditions(conditions).declaredEvents,null);
 for(const invalid of [[],[1,1],[-1],[100]])assert.throws(()=>r.summarizeConditions(invalid));
});
test('23-45 unavailable member blocks distribution, a complete zero window does not',()=>{
 const r=createMoveReview([reviewInput('SPX',[100,101],{windows:[1,3],direction:'up'})]);
 assert.deepEqual(r.summarizeConditions([0,1]).distribution,[0,0]);
 assert.equal(r.summarizeConditions([0,1,2]).unavailable,1);
 assert.equal(r.summarizeConditions([0,1,2]).distribution,null);
});

test('23-45 maximum disjoint samples match exhaustive subsets across indices, windows and directions',()=>{
 const inputs=['NDX','SPX'].map(ticker=>reviewInput(ticker,[100,90,80,110,130],{windows:[1,3],thresholds:[3,5],direction:'both'}));
 const review=createMoveReview(inputs),indices=review.report().rows.map((_,i)=>i);
 const result=review.sampleWindows(indices);
 const items=review.items;
 assert.ok(items.length>=8&&items.length<=14);
 assert.equal(result.intervals,items.length);
 for(const strict of [false,true]){
  const valid=rows=>rows.every(a=>rows.every(b=>a===b||(strict?a.date<b.baseDate||b.date<a.baseDate:a.date<=b.baseDate||b.date<=a.baseDate)));
  let best=0;
  for(let mask=0;mask<2**items.length;mask++){
   const set=items.filter((_,i)=>mask&(1<<i));
   if(set.length>best&&valid(set))best=set.length;
  }
  const ids=strict?result.disjointPrices:result.disjointReturns;
  assert.equal(ids.length,best);
  assert.ok(valid(ids.map(id=>items.find(x=>x.id===id))));
 }
 review.assign(items.map(x=>x.id),'one group');
 assert.deepEqual(review.sampleWindows(indices.reverse()),result);
 assert.equal(review.report().independentEvents,null);
});
test('23-45 missing windows hold selection, observed zero stays zero',()=>{
 const r=createMoveReview([reviewInput('SPX',[100,101],{windows:[1,3],direction:'up'})]);
 assert.deepEqual(r.sampleWindows([0]),{intervals:0,disjointPrices:[],disjointReturns:[]});
 assert.equal(r.sampleWindows([0,2]),null);
 assert.equal(r.sampleWindows([]),null);
});

test('23-177 same target day keeps different horizons, pending and held are separate',()=>{
 const d=rows(Array.from({length:61},(_,i)=>100+i));
 const dates=d.map(x=>x.date);
 const events=[0,2].map(i=>({ticker:'NDX',date:dates[i],follow:makeFollow(d,i)}));
 const board=followupBoard(events,d,{ticker:'NDX',through:dates.at(-1),scopeEnd:dates[2]});
 const packet={format:SESSION_PACKET_FORMAT,exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2020-01-01T00:00:00Z',from:dates[0],through:dates.at(-1),coverage:'complete-declared',sessions:dates};
 for(const n of [2,3,60]){
  const result=reviewEventSessions(board,d,packet,{consent:true,through:dates[n],asOf:'2026-01-01T00:00:00Z'});
  const group=result.targets.find(t=>t.date===dates[3]);
  assert.deepEqual(group,{date:dates[3],state:n<3?'pending':'aligned',count:2,periods:{1:1,3:1}});
  assert.equal(result.targets.reduce((s,t)=>s+t.count,0),12-result.schedule.held);
  assert.equal(result.schedule.held,1);
  assert.equal(result.targets.find(t=>t.state==='pending')?.date??null,result.schedule.next);
 }
});
test('23-177 missing observation never appears as a later target or scheduled date',()=>{
 const d=rows(Array.from({length:61},(_,i)=>100+i));
 const dates=d.map(r=>r.date);
 const result=reviewDates(d.filter((_,i)=>i!==2),dates,{through:dates[3]});
 assert.deepEqual(result.targets,[{date:dates[1],state:'aligned',count:1,periods:{1:1}}]);
 assert.equal(result.schedule.held,5);
});

test('23-177 기간별 예정 건은 보류 합계에서 제외하고 목표일 미확정은 보류한다',()=>{
 const d=rows(Array.from({length:61},(_,i)=>100+i));
 const dates=d.map(r=>r.date);
 for(const length of [4,61]){
  const review=reviewDates(d,dates.slice(0,length),{through:dates[1]});
  for(const key of ['aligned','scheduled','held']){
   assert.equal(review.periods.reduce((n,p)=>n+p[key],0),review.schedule[key]);
  }
  for(const p of review.periods)assert.equal(p.aligned+p.scheduled+p.held,p.checks.length);
  assert.equal(review.periods[1].scheduled,1);
  assert.equal(review.periods[1].held,0);
  assert.equal(review.periods[5].held,length===4?1:0);
 }
});

test('23-45 two indices, shared close, split and repeated classifications survive restore and undo',()=>{
 const inputs=[reviewInput('NDX'),reviewInput('SPX')],r=createMoveReview(inputs);
 const all=r.report().rows.map((_,i)=>i);
 const initial=r.reviewOverlaps(all);
 assert.deepEqual(initial.blocks.map(b=>b.pending),[2,2]);
 const [a,b]=initial.blocks;
 const n=r.assign([a.ids[0],b.ids[0]],'한 원인 가정');
 r.assign([a.ids[1]],'별도 원인 가정');
 const result=r.reviewOverlaps(all);
 assert.equal(result.multiple,1);
 assert.equal(result.repeated,1);
 assert.deepEqual(result.blocks.map(x=>x.repeated),[[n],[n]]);
 assert.equal(result.blocks[1].pending,1);
 assert.equal(result.independentEvents,null);
 const copy=createMoveReview(inputs);copy.restore(r.snapshot());
 assert.deepEqual(copy.reviewOverlaps([...all].reverse()),result);
 copy.remove(n);
 assert.equal(copy.reviewOverlaps(all).multiple,0);
 assert.equal(copy.reviewOverlaps(all).repeated,0);
 assert.equal(r.reviewOverlaps([1]).blocks[0].ids.length,1);
});
test('23-45 overlapping chain is transitive, missing coverage is distinct from zero',()=>{
 const r=createMoveReview([reviewInput('NDX',[100,90,80,70,60,50,40],{windows:[1,3]})]);
 const all=r.report().rows.map((_,i)=>i);
 const [b,...rest]=r.reviewOverlaps(all).blocks;
 assert.equal(rest.length,0);
 assert.equal(b.ids.length,r.items.length);
 assert.equal(b.end,r.items[0].date);
 assert.equal(r.reviewOverlaps([1]).blocks.length,6);
 const short=createMoveReview([reviewInput('SPX',[100,101],{windows:[1,3],direction:'up'})]);
 assert.equal(short.reviewOverlaps([0]).blocks.length,0);
 assert.equal(short.reviewOverlaps([0,2]),null);
 assert.throws(()=>r.reviewOverlaps([-1]));
});

test('23-177 archived NASDAQ closures apply only inside each observed path',()=>{
 for(const start of ['2012-10-27','2018-12-03']){
  const d=rows([100,101,102,103,104],start);
  const result=reviewDates(d);
  assert.equal(result.periods[0].aligned,1);
  assert.equal(result.periods[1].checks[0].state,'checkpoint');
  assert.equal(result.periods[1].checks[0].date,d[2].date);
  assert.equal(result.targets.length,1);
  assert.equal(reviewDates(d.slice(2)).periods[0].checks[0].state,'checkpoint');
  assert.equal(reviewDates(d,undefined,{through:d[1].date}).periods[1].checks[0].state,'pending');
 }
});

test('23-177 count affected events separately from horizons and keep only dated session blockers',()=>{
 const d=rows(Array.from({length:61},(_,i)=>100+i)),dates=d.map(r=>r.date);
 const periods={3:1,5:1,10:1,20:1,60:1};
 assert.deepEqual(reviewDates(d.filter((_,i)=>i!==2),dates).blockers,
  [{date:dates[2],state:'missing',events:1,count:5,periods}]);
 assert.deepEqual(reviewDates(d,dates.filter((_,i)=>i!==2)).blockers,
  [{date:dates[2],state:'closed',events:1,count:5,periods}]);
 assert.deepEqual(reviewDates(d,dates,{through:dates[1]}).blockers,[]);
 assert.deepEqual(reviewDates(d,dates.slice(0,2)).blockers,[]);
 assert.deepEqual(reviewDates(d).blockers,[]);
});
test('23-45 every excluded signal links to a selected interval under the same rule',()=>{
 const review=createMoveReview(['SPX','NDX'].map(t=>reviewInput(t,[100,90,80,110,130],{windows:[1,3]})));
 const indices=review.report().rows.map((_,i)=>i);
 const detail=review.sampleWindows(indices,{explain:true}),plain=review.sampleWindows(indices);
 const lookup=new Map(review.items.map(x=>[x.id,x]));
 for(const key of ['disjointReturns','disjointPrices']){
  const included=detail[key],excluded=detail[key+'Excluded'];
  assert.deepEqual(included,plain[key]);
  assert.equal(included.length+excluded.length,lookup.size);
  assert.deepEqual(new Set([...included,...excluded.map(x=>x.id)]),new Set(lookup.keys()));
  assert.equal(excluded.some(x=>x.reason==='shared-close'),key==='disjointPrices');
  for(const {id,blockedBy,reason} of excluded){
   assert.ok(included.includes(blockedBy));
   const h=lookup.get(id),prior=lookup.get(blockedBy);
   assert.ok(prior.date<=h.date&&prior.date>=h.baseDate);
   assert.equal(reason,prior.date===h.baseDate?'shared-close':'return-overlap');
  }
 }
 assert.deepEqual(review.sampleWindows(indices.reverse(),{explain:true}),detail);
});

import {alignedEventSamples} from '../src/analysis/phase2-event-session-review.mjs';
function followupSampleFixture(){
 const d=rows(Array.from({length:62},(_,i)=>[100,110,99,99][i]??100));
 const dates=d.map(x=>x.date);
 const events=[0,1,2].map(i=>({id:'evt'+i,ticker:'NDX',date:dates[i],follow:makeFollow(d,i)}));
 const board=followupBoard([...events,events[0]],d,{ticker:'NDX',through:dates.at(-1),scopeEnd:dates[2]});
 const packet={format:SESSION_PACKET_FORMAT,exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2020-01-01T00:00:00Z',from:dates[0],through:dates.at(-1),coverage:'complete-declared',sessions:dates};
 const review=(through=dates.at(-1),sessions=dates)=>reviewEventSessions(board,d,{...packet,sessions},{consent:true,through,asOf:'2026-01-01T00:00:00Z'});
 return {board,review,dates};
}
test('23-177 identical six-period cohort separates recent events and excludes retries',()=>{
 const {board,review}=followupSampleFixture();
 const r=alignedEventSamples(board,review());
 assert.deepEqual([...r.common],[0,1]);
 assert.deepEqual(r.periods.map(p=>p.all.n),[3,3,3,3,3,2]);
 assert.ok(r.periods.every(p=>p.common.n===2));
 const {all,common}=r.periods[0];
 assert.deepEqual([all.up,all.flat,all.down],[1,1,1]);
 assert.equal(all.medianReturn,0);
 assert.ok(Math.abs(common.medianReturn)<1e-9);
 assert.ok(Math.abs(common.medianDrawdown+5)<1e-9);
 assert.equal(r.modelEligible,false);
});
test('23-177 early cutoff or a closed session never substitutes other events',()=>{
 const {board,review,dates}=followupSampleFixture();
 for(const calendar of [review(dates[15]),review(undefined,dates.filter((_,i)=>i!==15))]){
  const r=alignedEventSamples(board,calendar);
  assert.equal(r.common.size,0);
  assert.equal(r.periods[0].all.n,3);
  assert.equal(r.periods[0].common.medianReturn,null);
  assert.equal(r.periods.at(-1).all.medianDrawdown,null);
 }
});

import {followupSince} from '../src/analysis/phase2-event-session-review.mjs';
test('23-177 prior day splits existing and later signals without double counting horizons',()=>{
 const {board,review,dates}=followupSampleFixture();
 const c=review(dates[5]),a=alignedEventSamples(board,c);
 const r=followupSince(board,c,a,dates[1]);
 assert.deepEqual([r.existing,r.recent],[2,1]);
 assert.deepEqual(r.periods.map(p=>[p.existing.size,p.recent.size]),[[1,1],[2,1],[1,0],[0,0],[0,0],[0,0]]);
 assert.deepEqual([...r.periods[0].existing],[1]);
 for(const date of ['',null,'2019-12-31','2020-01-00',dates[5],dates[6]])assert.equal(followupSince(board,c,a,date),null);
});
test('23-177 closed session prevents later target from entering the recent list',()=>{
 const {board,review,dates}=followupSampleFixture();
 const c=review(dates[20],dates.filter((_,i)=>i!==4));
 const r=followupSince(board,c,alignedEventSamples(board,c),dates[3]);
 assert.deepEqual([r.existing,r.recent],[0,0]);
});

test('23-45/177 longest horizon locks the same disjoint rows even when shorter spans do not touch',()=>{
 const d=rows(Array.from({length:122},(_,i)=>100+i));
 const dates=d.map(x=>x.date);
 const events=[60,0,61,0].map((i,j)=>({id:'s'+j,ticker:'NDX',date:dates[i],follow:makeFollow(d,i)}));
 const board=followupBoard(events,d,{ticker:'NDX',through:dates.at(-1),scopeEnd:dates[61]});
 const packet={format:SESSION_PACKET_FORMAT,exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2020-01-01T00:00:00Z',from:dates[0],through:dates.at(-1),coverage:'complete-declared',sessions:dates};
 const c=reviewEventSessions(board,d,packet,{consent:true,through:dates.at(-1),asOf:'2026-01-01T00:00:00Z'});
 const r=alignedEventSamples(board,c),{disjointPrices:a,disjointReturns:b}=r.cohorts;
 assert.deepEqual([...a.included],[1,2]);
 assert.deepEqual([...b.included],[1,0]);
 assert.deepEqual(a.excluded.get(0),{id:0,blockedBy:1,reason:'shared-close'});
 assert.deepEqual(b.excluded.get(3),{id:3,blockedBy:1,reason:'return-overlap'});
 for(const p of r.periods){
  assert.equal(p.common.n,4);
  assert.equal(p.disjointPrices.n,2);
  assert.equal(p.disjointReturns.n,2);
 }
 assert.notEqual(r.periods[0].disjointPrices.medianReturn,r.periods[0].disjointReturns.medianReturn);
});

import {followupPath} from '../src/analysis/phase2-event-discovery.mjs';
test('23-177 first equal drawdown and recovery stay inside the chosen horizon',()=>{
 const d=rows([100,120,90,95,120,90,130]);
 const read=n=>{
  const observation=makeFollow(d,0).find(x=>x.sessions===n);
  return followupPath(d,{event:d[0],state:'completed',observation},{state:'aligned',target:d[n].date});
 };
 assert.equal(read(1).peak,null);
 assert.equal(read(3).recovery,null);
 const full=read(5);
 assert.deepEqual(full.peak,d[1]);
 assert.deepEqual(full.trough,d[2]);
 assert.deepEqual(full.recovery,d[4]);
 assert.equal(full.recoverySteps,2);
 assert.deepEqual(full.end,d[5]);
});
test('23-177 session conflict, intervening missing close and stale path all withhold detail',()=>{
 const d=rows([100,90,110,120]);
 const record={event:d[0],state:'completed',observation:makeFollow(d,0)[1]};
 const check={state:'aligned',target:d[3].date};
 assert.equal(followupPath(d,record,{...check,state:'closed'}),null);
 d[1].close=80;
 assert.equal(followupPath(d,record,check),null);
 d[1].close=null;
 assert.equal(followupPath(d,record,check),null);
});

test('23-177 due holds count each event once across horizons and retain only known targets',()=>{
 const {board,review,dates}=followupSampleFixture();
 const c=review(dates[10],dates.filter((_,i)=>i!==4));
 const samples=alignedEventSamples(board,c);
 const x=followupSince(board,c,samples,dates[0]);
 assert.deepEqual([x.readyOnly,x.mixed,x.heldOnly,x.dueEvents],[0,3,0,3]);
 assert.deepEqual(x.periods.map(p=>p.dueHeld.size),[0,2,3,0,0,0]);
 assert.equal(x.heldWindows,5);
 const later=followupSince(board,c,samples,dates[3]);
 assert.deepEqual([later.readyOnly,later.mixed,later.heldOnly,later.dueEvents],[0,0,3,3]);
 assert.equal(followupSince(board,c,samples,dates[8]).dueEvents,0);
});
test('23-177 target at cutoff included once, prior-day targets excluded, unresolved dates remain outside',()=>{
 const {board,review,dates}=followupSampleFixture();
 const c=review(dates[5],dates.filter((_,i)=>i!==4));
 const x=followupSince(board,c,alignedEventSamples(board,c),dates[3]);
 assert.deepEqual([...x.periods[1].dueHeld],[1]);
 assert.equal(x.heldWindows,1);
 assert.equal(x.heldOnly,1);
 assert.equal(x.dueEvents,1);
 const short=review(dates[10],dates.slice(0,4));
 const empty=followupSince(board,short,alignedEventSamples(board,short),dates[3]);
 assert.equal(empty.dueEvents,0);
});

import {compareEventCalendars} from '../src/analysis/phase2-event-session-review.mjs';
function calendarPair(){
 const d=rows(Array.from({length:70},(_,i)=>100+i)),dates=d.map(x=>x.date);
 const events=[0,1].map(i=>({id:'e'+i,ticker:'NDX',date:dates[i],follow:makeFollow(d,i)}));
 const board=followupBoard(events,d,{ticker:'NDX',through:dates.at(-1),scopeEnd:dates[2]});
 const now={format:SESSION_PACKET_FORMAT,exchange:'NASDAQ',sourceRef:'current',capturedAt:'2024-01-02T00:00:00Z',from:dates[0],through:dates.at(-1),coverage:'complete-declared',sessions:dates};
 const prior={...now,sourceRef:'previous',capturedAt:'2024-01-01T00:00:00Z',sessions:dates.filter((_,i)=>i!==4)};
 function compare(current,previous,through=dates.at(-1),consent=true){
  const opts={consent:true,through,asOf:'2026-01-01T00:00:00Z'};
  return compareEventCalendars(board,d,reviewEventSessions(board,d,current,opts),previous,{...opts,consent});
 }
 return {now,prior,dates,compare};
}
test('23-177 calendar change counts distinct events, restores only matched windows and preserves input',()=>{
 const {now,prior,compare}=calendarPair(),copy=structuredClone([now,prior]);
 const x=compare(now,prior);
 assert.equal(x.events,2);assert.equal(x.total,9);
 assert.deepEqual(x.periods.map(p=>p.counts.gained),[0,1,2,2,2,2]);
 assert.equal(x.periods[1].changes.get(1).old.state,'closed');
 assert.equal(x.periods[1].counts.shifted,1);
 assert.equal(x.calendarVerified,false);assert.equal(x.modelEligible,false);
 assert.deepEqual([now,prior],copy);
 const reverse=compare({...now,sessions:prior.sessions},{...prior,sessions:now.sessions});
 assert.deepEqual(reverse.periods.map(p=>p.counts.lost),[0,1,2,2,2,2]);
});
test('23-177 moving an upcoming date is not a completed result; invalid prior files rejected',()=>{
 const {now,prior,dates,compare}=calendarPair();
 const x=compare(now,prior,dates[2]);
 assert.equal(x.total,9);assert.ok(x.periods.every(p=>p.counts.gained===0&&p.counts.lost===0));
 assert.equal(x.periods.at(-1).counts.shifted,2);
 assert.equal(compare(now,{...prior,sessions:dates}).total,0);
 for(const change of [{exchange:'NYSE'},{capturedAt:now.capturedAt},{capturedAt:'2024-01-03T00:00:00Z'}])
  assert.throws(()=>compare(now,{...prior,...change}));
 assert.throws(()=>compare(now,prior,dates[2],false));
});
test('23-177 common calendar dates distinguish membership changes from a shorter declaration',()=>{
 const {now,prior,dates,compare}=calendarPair();
 const x=compare(now,{...prior,from:dates[1],sessions:prior.sessions.slice(1)},dates[3]);
 assert.deepEqual(x.commonRange,{from:dates[1],through:dates.at(-1)});
 assert.deepEqual(x.dates,[{date:dates[4],side:'current',future:true}]);
 assert.deepEqual(x.periods[1].changes.get(1).firstDifference,x.dates[0]);
 assert.equal(x.periods[0].changes.get(0).firstDifference,null);
 const y=compare({...now,sessions:prior.sessions},{...prior,sessions:dates},dates[4]);
 assert.deepEqual(y.dates,[{date:dates[4],side:'prior',future:false}]);
});
test('23-177 range extension is not misreported as a new trading day',()=>{
 const {now,prior,dates,compare}=calendarPair();
 const x=compare(now,{...prior,through:dates[15],sessions:dates.slice(0,16)});
 assert.ok(x.total>0);assert.deepEqual(x.dates,[]);
 const y=compare(now,{...prior,from:'2019-01-01',through:'2019-01-02',sessions:['2019-01-02']});
 assert.equal(y.commonRange,null);assert.deepEqual(y.dates,[]);
});

test('23-45 a restored earlier event displaces a still-aligned event despite unchanged sample size',()=>{
 const {now,prior,dates,compare}=calendarPair();
 const r=compare(now,{...prior,from:dates[1],sessions:dates.slice(1)});
 assert.equal(r.events,1);assert.equal(r.membership.common.changes.size,1);
 for(const key of ['disjointReturns','disjointPrices']){
  const x=r.membership[key];
  assert.deepEqual([x.before,x.after,x.changes.size],[1,1,2]);
  assert.deepEqual(x.changes.get(1),{joined:false,reason:'return-overlap',blockedByDate:dates[0]});
  assert.equal(x.changes.get(0).joined,true);
  assert.equal(x.changes.get(0).reason,'incomplete');
  assert.ok(r.periods.every(p=>!p.changes.has(1)));
 }
});
test('23-45 calendar order reversal explains entry due to removal of a competing event',()=>{
 const {now,prior,dates,compare}=calendarPair();
 const x=compare({...now,from:dates[1],sessions:dates.slice(1)},{...prior,sessions:dates});
 assert.equal(x.membership.disjointPrices.changes.get(1).joined,true);
 assert.equal(x.membership.disjointPrices.changes.get(1).blockedByDate,dates[0]);
 assert.equal(x.membership.common.changes.get(0).joined,false);
 const short=compare(now,prior,dates[10]);
 assert.ok(Object.values(short.membership).every(x=>x.changes.size===0));
});

test('23-177 elapsed targets past the final input close are held, never scheduled as the next observation',()=>{
 const d=rows([100,101,102,103,104,105,106]);
 const dates=d.map(r=>r.date),opts={through:dates[1],agendaThrough:dates[6],asOf:dates[4]+'T00:00:00Z'};
 const result=reviewDates(d.slice(0,2),dates,opts);
 assert.equal(result.periods[0].aligned,1);
 assert.deepEqual(result.periods[1].checks[0],{state:'missing',date:dates[2],target:dates[3]});
 assert.equal(result.schedule.next,null);
 assert.equal(result.limit,dates[3]);
 assert.equal(result.priceLimit,dates[1]);
 assert.equal(result.schedule.held,5);
 assert.equal(result.periods[2].checks[0].state,'missing');
 // Even when a caller supplies later prices, the price cutoff is binding.
 assert.deepEqual(reviewDates(d,dates,opts).periods,result.periods);
 assert.equal(reviewDates(d,dates,{through:dates[1]}).schedule.next,dates[3]);
});
test('23-177 elapsed checks use declared sessions only and preserve UTC day boundaries',()=>{
 const d=rows([100,101,102,103,104,105,106]),dates=d.map(r=>r.date);
 const opts={through:dates[1],agendaThrough:dates[6]};
 const read=asOf=>reviewDates(d.slice(0,2),dates,{...opts,asOf});
 assert.equal(read(dates[2]+'T23:59:59Z').schedule.next,dates[3]);
 assert.equal(read(dates[3]+'T00:00:00Z').periods[1].checks[0].date,dates[2]);
 const short=reviewDates(d.slice(0,2),dates.slice(0,2),{...opts,agendaThrough:dates[1]});
 assert.equal(short.periods[1].checks[0].state,'incomplete');
 assert.throws(()=>reviewDates(d,dates,{...opts,agendaThrough:'2020-02-30'}));
 assert.throws(()=>reviewDates(d,dates,{...opts,agendaThrough:dates[0]}));
});
