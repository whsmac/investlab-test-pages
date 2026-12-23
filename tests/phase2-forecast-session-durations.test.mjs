import test from 'node:test';import assert from 'node:assert/strict';
import {reviewDeclaredSessionDurations} from '../src/analysis/phase2-forecast-session-durations.mjs';
import {SESSION_PACKET_FORMAT} from '../src/analysis/phase2-forecast-local-sessions.mjs';
const packet={format:SESSION_PACKET_FORMAT,exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2025-02-01T21:00:00Z',coverage:'complete-declared',from:'2025-01-07',through:'2025-01-24',sessions:['2025-01-07','2025-01-08','2025-01-10','2025-01-13','2025-01-14','2025-01-15','2025-01-16','2025-01-17','2025-01-21','2025-01-23','2025-01-24']};
const opts={ticker:'NDX',base:'2025-01-07',target:'2025-01-15',displayFrom:'2025-01-09',displayTo:'2025-01-10',evaluationFrom:'2025-01-15',evaluationTo:'2025-01-24',asOf:'2026-12-18T00:00:00Z',consent:true,pairs:[{baseDate:'2025-01-07',targetDate:'2025-01-15'},{baseDate:'2025-01-16',targetDate:'2025-01-24'}]};
const run=(p=packet,o={})=>reviewDeclaredSessionDurations(p,{...opts,...o});
test('three independent ranges, endpoint conventions and exact fixed labels',()=>{const r=run();assert.equal(r.horizon.calendarDays,8);assert.equal(r.horizon.declaredSessions,5);assert.equal(r.horizon.periodLabel,'1주');assert.equal(r.display.calendarDays,2);assert.equal(r.display.declaredSessions,1);assert.equal(r.evaluation.calendarDays,10);assert.equal(r.evaluation.declaredSessions,6);assert.equal(r.calendarVerified,false);assert.equal(r.metricSelectionChanged,false);});
test('equal calendar durations are not assumed equal session lengths',()=>{const r=run();assert.deepEqual([r.common.total,r.common.same,r.common.different,r.common.withheld],[2,1,1,0]);assert.deepEqual(r.common.items.map(x=>[x.declaredSessions,x.comparison]),[[5,'same'],[4,'different']]);});
test('no extrapolation of partially covered horizon or sample',()=>{const r=run({...packet,through:'2025-01-21',sessions:packet.sessions.filter(d=>d<='2025-01-21')});assert.equal(r.horizon.declaredSessions,5);assert.equal(r.evaluation.status,'coverage-incomplete');assert.deepEqual([r.common.same,r.common.different,r.common.withheld],[1,0,1]);assert.equal(r.common.items[1].declaredSessions,null);});
test('selected horizon not covered: all comparisons withheld',()=>{const r=run({...packet,from:'2025-01-08',sessions:packet.sessions.slice(1)});assert.equal(r.horizon.status,'coverage-incomplete');assert.equal(r.horizon.declaredSessions,null);assert.equal(r.common.withheld,2);});
test('non-session base or target withholds period label, display can begin on declared closure',()=>{const r=run(packet,{base:'2025-01-09'});assert.equal(r.horizon.status,'endpoint-not-session');assert.equal(r.horizon.periodLabel,null);assert.equal(r.display.declaredSessions,1);});
test('contradiction anywhere in declared calendar gates period classification',()=>{const r=run({...packet,sessions:[...packet.sessions,'2025-01-09'].sort()});assert.equal(r.conflicts.length,1);assert.equal(r.horizon.status,'checkpoint-conflict');assert.equal(r.evaluation.status,'checkpoint-conflict');assert.equal(r.common.withheld,2);});
test('future/local schedule counted separately, not same completed cohort',()=>{const p={...packet,capturedAt:'2025-01-06T10:00:00Z'};const r=run(p,{asOf:'2025-01-15T02:00:00Z'});assert.equal(r.horizon.status,'declared-schedule');assert.equal(r.horizon.declaredSessions,5);assert.equal(r.common.withheld,2);});
test('independent evaluation range and unavailable result',()=>{const r=run(packet,{evaluationFrom:'2025-01-24',evaluationTo:'2025-01-24'});assert.equal(r.evaluation.declaredSessions,1);assert.deepEqual([r.common.same,r.common.different,r.common.withheld],[0,1,1]);assert.equal(run(packet,{pairs:null}).common,null);assert.equal(run(packet,{pairs:[]}).common.total,0);assert.equal(run(packet,{evaluationFrom:'',pairs:null}).evaluation.status,'invalid-range');});
test('nonmatching calendar lengths withheld; not reselected or pooled',()=>{const r=run(packet,{pairs:[{baseDate:'2025-01-07',targetDate:'2025-01-24'}]});assert.equal(r.common.withheld,1);assert.equal(r.common.items[0].comparison,'withheld');});
test('reject duplicate pairs, exchange mismatch and invalid main span',()=>{assert.throws(()=>run(packet,{pairs:[opts.pairs[0],opts.pairs[0]]}));assert.throws(()=>run(packet,{ticker:'SPX'}));assert.throws(()=>run(packet,{base:'2025-02-30'}));});
test('labels only established 18 mapping, no 480/720 assumptions',()=>{const start='2020-01-01',dates=Array.from({length:721},(_,i)=>new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10));const p={...packet,from:start,through:dates.at(-1),sessions:dates};for(const [n,label] of [[5,'1주'],[10,'2주'],[20,'1개월'],[60,'3개월'],[120,'6개월'],[240,'1년'],[480,null],[720,null]]){const r=run(p,{base:start,target:dates[n],pairs:null});assert.equal(r.horizon.declaredSessions,n);assert.equal(r.horizon.periodLabel,label);}});
test('pure review preserves packet and pairs and neither certifies nor changes model',()=>{const before=structuredClone([packet,opts]);const r=run();assert.deepEqual([packet,opts],before);assert.equal(r.modelEligible,false);});
test('24-7 exact targets only, no rounding, conflicts suppress shortcuts',()=>{
 const targets=[...packet.sessions,'2025-01-25','2025-01-24'];
 assert.deepEqual(run(packet,{targets}).choices.map(x=>[x.to,x.periodLabel]),[['2025-01-15','1주'],['2025-01-24','2주']]);
 assert.deepEqual(run({...packet,sessions:[...packet.sessions,'2025-01-09'].sort()},{targets}).choices,[]);
 assert.equal(run(packet,{targets:['2025-01-14','2025-01-16']}).choices.length,0);
});
test('24-7 anniversary uses same calendar date without inventing a session count',()=>{
 const dates=['2018-02-01','2020-01-31','2020-02-01','2021-02-01'];
 const p={...packet,from:dates[0],through:dates.at(-1),sessions:dates};
 const result=run(p,{base:dates[0],target:dates[1],targets:dates,pairs:null});
 assert.deepEqual(result.choices.map(x=>[x.anniversaryYears,x.periodLabel]),[[2,null],[3,null]]);
});

test('archived closure stops NASDAQ duration labels without imposing NASDAQ evidence on NYSE',()=>{
 const sessions=['2018-12-04','2018-12-05','2018-12-06'];
 const p={...packet,from:sessions[0],through:sessions[2],sessions};
 const span={base:p.from,target:p.through,displayFrom:p.from,displayTo:p.through,evaluationFrom:p.from,evaluationTo:p.through};
 assert.equal(run(p,span).conflicts[0].date,sessions[1]);
 assert.equal(run({...p,exchange:'NYSE'},{...span,ticker:'SPX'}).conflicts.length,0);
});
