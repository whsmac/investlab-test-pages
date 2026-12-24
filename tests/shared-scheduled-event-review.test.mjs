import test from 'node:test';import assert from 'node:assert/strict';
import {reviewScheduledEvents,SCHEDULED_EVENTS_FORMAT} from '../src/analysis/shared-scheduled-event-review.mjs';
const asOf='2024-01-09T03:00:00Z',opt={asOf,consent:true},row={id:'fixture-a',version:1,title:'합성 금리 일정',category:'monetary-policy',scheduledDate:'2024-01-10',scheduledAt:'2024-01-10T03:00:00Z',recordedAt:'2024-01-01T00:00:00Z',status:'scheduled',sourceUrl:'https://example.com/calendar'};
const packet=(records=[row])=>({format:SCHEDULED_EVENTS_FORMAT,records});
test('point in time rescheduling and cancellation, no future knowledge',()=>{const v2={...row,version:2,recordedAt:'2024-01-08T00:00:00Z',scheduledDate:'2024-01-12',scheduledAt:null};const v3={...v2,version:3,recordedAt:'2024-01-10T00:00:00Z',status:'cancelled'};const r=reviewScheduledEvents(packet([row,v2,v3]),opt);assert.equal(r.rows[0].scheduledDate,'2024-01-12');assert.equal(r.rows[0].scheduledAt,null);assert.equal(r.snapshot.records.length,2);assert.equal(r.futureVersionCount,1);assert.equal(r.actualAlertsEnabled,false);assert.deepEqual(r.notices,[]);assert.equal(reviewScheduledEvents(packet([row,v2,v3]),{...opt,asOf:'2024-01-11T00:00:00Z'}).rows.length,0);});
test('KST date, passed timed event and date-only uncertainty',()=>{const p=packet([{...row,scheduledDate:'2024-01-09',scheduledAt:'2024-01-08T23:00:00Z'},{...row,id:'b',scheduledDate:'2024-01-09',scheduledAt:null}]);const r=reviewScheduledEvents(p,opt);assert.deepEqual(r.rows.map(x=>x.id),['b']);assert.equal(r.end,'2024-01-15');assert.equal(r.coverageVerified,false);});
test('invalid identity, source, date, history and consent fail closed',()=>{for(const patch of [{version:2},{scheduledDate:'2024-01-11'},{sourceUrl:'https://example.com/?secret=1'},{sourceUrl:'http://example.com'},{privateData:1}])assert.throws(()=>reviewScheduledEvents(packet([{...row,...patch}]),opt));assert.throws(()=>reviewScheduledEvents(packet([row,row]),opt));assert.throws(()=>reviewScheduledEvents(packet(),{...opt,consent:false}));});
test('25-50 compare KST instants across offsets, leave untimed schedules last and elapsed outside snapshot',()=>{
 const timed=(id,scheduledAt)=>({...row,id,scheduledDate:'2024-01-09',scheduledAt});
 const r=reviewScheduledEvents(packet([timed('later','2024-01-09T04:00:00Z'),timed('elapsed','2024-01-09T11:59:59+09:00'),timed('unknown',null),timed('exact','2024-01-09T12:00:00+09:00')]),opt);
 assert.deepEqual(r.rows.map(x=>x.id),['exact','later','unknown']);
 assert.deepEqual(r.elapsed.map(x=>x.id),['elapsed']);
 assert.equal(r.snapshot.records.some(x=>x.id==='elapsed'),false);
 assert.deepEqual(r.notices,[]);
});
test('25-50 movements across the window, cancellation and restoration retain only known versions',()=>{
 const v2={...row,version:2,recordedAt:'2024-01-02T00:00:00Z',scheduledDate:'2024-01-30',scheduledAt:null};
 const v3={...row,version:3,recordedAt:'2024-01-03T00:00:00Z',status:'cancelled'};
 const v4={...row,version:4,recordedAt:'2024-01-04T00:00:00Z'};
 const v5={...row,version:5,scheduledAt:'2024-01-10T12:00:00+09:00',recordedAt:'2024-01-05T00:00:00Z'};
 const v6={...v5,version:6,title:'future version',recordedAt:'2024-01-09T03:00:01Z'};
 const input=packet([v5,v4,v6,v3,v2,row]),r=reviewScheduledEvents(input,opt);
 assert.deepEqual(r.changes.map(x=>x.kind),['metadata','restored','cancelled','rescheduled']);
 assert.equal(r.rows.length,1);assert.equal(r.rows[0].version,5);
 assert.ok(!JSON.stringify(r).includes('future version'));
 r.changes[0].after.title='edited';assert.equal(v5.title,row.title);
 const moved=reviewScheduledEvents(input,{...opt,asOf:'2024-01-02T01:00:00Z',days:30});
 assert.equal(moved.changes.length,1);
 const later=reviewScheduledEvents(packet([row,v2]),opt);
 assert.equal(later.rows.length,0);assert.equal(later.changes.length,1);
 assert.equal(later.snapshot.records.length,0);
});

import {compareScheduledDates} from '../src/analysis/shared-scheduled-event-review.mjs';
test('25-50 compare NY observation and confirmation once, never infer release from date',()=>{
 const market={asOf:'2024-01-16T00:00:00Z',rows:[
  {key:'a',observationDate:'2024-01-09',confirmationDate:'2024-01-12'},
  {key:'b',observationDate:'2024-01-09',confirmationDate:'2024-01-09'}]};
 const cancel={...row,version:2,status:'cancelled',recordedAt:'2024-01-18T00:00:00Z'};
 const confirmation={...row,id:'b',scheduledDate:'2024-01-13',scheduledAt:'2024-01-12T20:00:00Z'};
 const records=[cancel,row,confirmation,{...row,id:'c',scheduledAt:null},{...row,id:'d',recordedAt:row.scheduledAt}];
 const run=()=>compareScheduledDates(packet(records),market,{consent:true});
 const r=run();
 assert.deepEqual(r.matches.map(x=>[x.key,x.observed,x.confirmed]),[['a',true,false],['b',true,true],['a',false,true]]);
 assert.deepEqual([r.unknown,r.late,r.modelEligible,r.actualAlertsEnabled],[1,1,false,false]);
 cancel.recordedAt='2024-01-08T00:00:00Z';
 assert.deepEqual(run().matches.map(x=>x.id),['b']);
 assert.throws(()=>compareScheduledDates(packet(records),market));
});

test('25-50 일정·지수별 후보·일치 쌍을 구분하고 뉴욕과 한국 날짜를 함께 보존한다',()=>{
 const market={asOf:'2024-01-16T00:00:00Z',rows:[
  {ticker:'NDX',key:'a',observationDate:'2024-01-09',confirmationDate:'2024-01-10'},
  {ticker:'SPX',key:'a',observationDate:'2024-01-09',confirmationDate:'2024-01-09'},
  {ticker:'NDX',key:'b',observationDate:'2024-01-08',confirmationDate:'2024-01-09'}]};
 const r=compareScheduledDates(packet([row,{...row,id:'second'},{...row,id:'cancelled',status:'cancelled'}]),market,{consent:true});
 assert.equal(r.matches.length,6);
 assert.deepEqual(r.counts,{schedules:2,events:3,observed:2,confirmed:2,both:2});
 assert.ok(r.matches.every(x=>x.date==='2024-01-09'&&x.scheduledDate==='2024-01-10'&&x.recordedAt===row.recordedAt));
 assert.deepEqual(r.notices,[]);
});

const retrospective={asOf:'2024-01-16T00:00:00Z',rows:['NDX','SPX'].map(ticker=>({ticker,key:'signal',observationDate:'2024-01-09',confirmationDate:'2024-01-11'}))};
const reviewVersions=records=>compareScheduledDates(packet(records),retrospective,{consent:true});
test('25-50 keep only the last pre-event version, cancellation at the instant remains separate',()=>{
 const v2={...row,version:2,recordedAt:'2024-01-09T15:00:00Z',title:'직전 기록'};
 const v3={...row,version:3,recordedAt:'2024-01-10T12:00:00+09:00',status:'cancelled'};
 const v4={...row,version:4,recordedAt:'2024-01-17T00:00:00Z',title:'조회 이후'};
 const r=reviewVersions([v4,row,v3,v2]);
 assert.equal(r.matches.length,0);
 assert.equal(r.priorVersions,1);
 assert.deepEqual(r.priorMatches.map(x=>[x.ticker,x.version,x.change,x.latestVersion]),[['NDX',2,'cancelled',3],['SPX',2,'cancelled',3]]);
 assert.ok(!JSON.stringify(r).includes(v4.title));
 assert.equal(reviewVersions([row,v2,{...v3,recordedAt:'2024-01-10T02:59:59Z'}]).priorVersions,0);
 assert.deepEqual(r.notices,[]);
});
test('25-50 rescheduled twice, multiple elapsed instants never inflate the current count',()=>{
 const v2={...row,version:2,recordedAt:'2024-01-10T04:00:00Z',scheduledDate:'2024-01-12',scheduledAt:'2024-01-12T03:00:00Z'};
 const v3={...v2,version:3,recordedAt:'2024-01-13T00:00:00Z',title:'사후 수정'};
 const r=reviewVersions([row,v2]);
 assert.equal(r.priorVersions,1);
 assert.equal(r.priorMatches[0].change,'rescheduled');
 assert.equal(r.matches.length,2);
 assert.equal(r.counts.confirmed,2);
 const changed=reviewVersions([v2,v3,row]);
 assert.equal(changed.priorVersions,2);
 assert.equal(changed.late,1);
 assert.equal(changed.matches.length,0);
 assert.deepEqual(changed.priorMatches.map(x=>x.change),['rescheduled','rescheduled','metadata','metadata']);
 assert.equal(reviewVersions([row,{...v2,scheduledAt:null}]).priorMatches[0].change,'unknown');
 for(const bad of [{scheduledAt:null},{recordedAt:row.scheduledAt},{status:'cancelled'}]){
  assert.equal(reviewVersions([{...row,...bad},v2]).priorVersions,0);
 }
});

test('25-50 prior KST days exclude cancellations, future revisions, elapsed today and current candidates',()=>{
 const atFirst={...row,scheduledDate:'2024-01-02',scheduledAt:'2024-01-01T15:00:00Z'};
 const exactly={...atFirst,id:'same',recordedAt:atFirst.scheduledAt};
 const untimed={...row,id:'unknown',scheduledDate:'2024-01-08',scheduledAt:null};
 const expired={...untimed,id:'old',scheduledDate:'2024-01-01'};
 const today={...row,id:'today',scheduledDate:'2024-01-09',scheduledAt:'2024-01-09T02:00:00Z'};
 const changed={...atFirst,version:2,recordedAt:'2024-01-09T03:00:01Z',status:'cancelled'};
 const cancelled={...untimed,id:'cancel',status:'cancelled'};
 const p=packet([changed,today,untimed,exactly,atFirst,cancelled,expired,{...row,id:'next'}]);
 const v=reviewScheduledEvents(p,opt);
 assert.equal(v.previousStart,'2024-01-02');
 assert.deepEqual(v.previous.map(x=>[x.id,x.recordTiming]),[['unknown','unknown'],['fixture-a','before'],['same','at-or-after']]);
 assert.deepEqual(v.elapsed.map(x=>x.id),['today']);
 assert.deepEqual(v.snapshot.records.map(x=>x.id),['next']);
 assert.deepEqual(v.notices,[]);
 assert.equal(reviewScheduledEvents(p,{...opt,days:30}).previous.length,4);
 assert.equal(reviewScheduledEvents(p,{...opt,asOf:changed.recordedAt}).previous.length,2);
});
test('25-50 KST midnight moves an untimed schedule out of the active snapshot without assigning a release',()=>{
 const p=packet([{...row,scheduledAt:null}]);
 const before=reviewScheduledEvents(p,{...opt,asOf:'2024-01-10T14:59:59Z'});
 const after=reviewScheduledEvents(p,{...opt,asOf:'2024-01-10T15:00:00Z'});
 assert.equal(before.rows.length,1);
 assert.equal(after.rows.length+after.snapshot.records.length+after.elapsed.length,0);
 assert.equal(after.previous[0].scheduledAt,null);
 assert.equal(after.modelEligible,false);
});

test('25-50 comparison freezes versions at both reads and counts each latest schedule once',()=>{
 const market={asOf:'2024-01-16T00:00:00Z',rows:['NDX','SPX'].map(ticker=>({
  ticker,key:'event',observationDate:'2024-01-09',confirmationDate:'2024-01-09'}))};
 const revised={...row,version:2,recordedAt:'2024-01-15T10:00:00Z',status:'cancelled'};
 const records=[row,revised,{...row,id:'date-only',scheduledAt:null},{...row,id:'late',recordedAt:row.scheduledAt},
  {...row,id:'future',scheduledDate:'2024-01-16',scheduledAt:market.asOf},
  {...row,id:'other',scheduledDate:'2024-01-12',scheduledAt:'2024-01-12T02:00:00Z'},
  {...row,id:'cancel',status:'cancelled'},{...row,id:'future-record',recordedAt:'2024-01-17T00:00:00Z'}];
 const run=scheduleAsOf=>compareScheduledDates(packet(records),market,{consent:true,scheduleAsOf});
 const r=run('2024-01-15T18:59:59+09:00');
 assert.equal(r.recordedThrough,'2024-01-15T18:59:59+09:00');
 assert.equal(r.matches.length,2);
 assert.equal(r.priorMatches.length,0);
 assert.deepEqual(r.disposition,{total:6,matched:1,unknown:1,cancelled:1,late:1,notDue:1,unmatched:1});
 assert.equal(r.audit.length,6);
 assert.equal(r.audit.find(x=>x.id===row.id).pairs,2);
 assert.equal(r.audit.find(x=>x.id===row.id).nyDate,'2024-01-09');
 assert.equal(r.audit.find(x=>x.id==='date-only').nyDate,null);
 assert.equal(r.audit.find(x=>x.id==='future-record'),undefined);
 assert.deepEqual(r.audit.map(x=>x.state).sort(),['cancelled','late','matched','notDue','unknown','unmatched']);
 const at=run(revised.recordedAt);
 assert.deepEqual(at.audit.filter(x=>x.id===row.id).map(x=>[x.version,x.state,x.pairs]),[[2,'cancelled',0]]);
 assert.equal(at.matches.length,0);
 assert.equal(at.priorMatches.length,2);
 assert.equal(at.disposition.cancelled,2);
 const later=run('2024-01-18T00:00:00Z');
 assert.equal(later.recordedThrough,market.asOf);
 assert.deepEqual(later.disposition,at.disposition);
 assert.throws(()=>run('invalid'));
});

test('25-50 candidate review separates identical IDs across tickers, prior-only and latest links',()=>{
 const v2={...row,version:2,recordedAt:'2024-01-10T04:00:00Z',scheduledDate:'2024-01-12',scheduledAt:'2024-01-12T03:00:00Z'};
 const market={...retrospective,rows:[...retrospective.rows,
  {...retrospective.rows[0],key:'other',observationDate:'2024-01-08',confirmationDate:'2024-01-08'}]};
 const r=compareScheduledDates(packet([v2,row]),market,{consent:true});
 assert.deepEqual(r.events.map(x=>x.state),['both','both','none']);
 const [a,b]=r.events;
 assert.notEqual(a.ticker,b.ticker);
 assert.deepEqual([a.current,a.prior,a.shared,a.schedules.length],[1,1,1,1]);
 assert.equal(a.schedules[0].current.confirmed,true);
 assert.equal(a.schedules[0].prior[0].observed,true);
 const v3={...v2,version:3,status:'cancelled',recordedAt:'2024-01-13T00:00:00Z'};
 const [c]=reviewVersions([row,v3,v2]).events;
 assert.deepEqual([c.state,c.prior,c.schedules[0].prior.length],['prior',1,2]);
 const [d]=reviewVersions([row,{...v2,status:'cancelled'},{...v2,id:'other',version:1}]).events;
 assert.deepEqual([d.state,d.shared,d.schedules.length],['both',0,2]);
});

test('25-50 schedule audit reports simultaneous changes and uses the superseded instant',()=>{
 const b={...row,version:2,recordedAt:'2024-01-10T12:00:00+09:00',scheduledAt:'2024-01-10T05:00:00Z',title:'changed',sourceUrl:'https://example.com/next'};
 const c={...b,version:3,recordedAt:'2024-01-10T04:00:00Z',scheduledAt:'2024-01-10T14:00:00+09:00'};
 const d={...c,version:4,recordedAt:'2024-01-11T00:00:00Z',status:'cancelled',scheduledAt:null};
 const e={...d,version:5,status:'scheduled',recordedAt:'2024-01-12T00:00:00Z'};
 const f={...e,version:6,recordedAt:'2024-01-17T00:00:00Z',title:'hidden'};
 const r=reviewVersions([f,e,d,b,c,row]);
 const v=r.audit[0].versions;
 assert.deepEqual(v.map(x=>x.timing),[null,'equal','before','after',null]);
 assert.deepEqual(v.map(x=>x.shiftMs),[null,7200000,0,null,null]);
 assert.deepEqual(v[1].changed,['instant','title','source']);
 assert.deepEqual(v[2].changed,[]);
 assert.deepEqual(v[3].changed,['cancelled','instant']);
 assert.deepEqual(v[4].changed,['restored']);
 assert.ok(!JSON.stringify(r).includes('hidden'));
});
test('25-50 date-only revisions cannot imply elapsed time or timing of change',()=>{
 const a={...row,scheduledAt:null};
 const b={...row,version:2,scheduledDate:'2024-01-11',scheduledAt:'2024-01-11T03:00:00Z',recordedAt:'2024-01-10T10:00:00Z'};
 const v=reviewVersions([a,b]).audit[0].versions[1];
 assert.equal(v.timing,'unknown');
 assert.equal(v.shiftMs,null);
 assert.deepEqual(v.changed,['date','instant']);
});

import {scheduledAgenda} from '../src/analysis/shared-scheduled-event-review.mjs';
test('25-50 agenda uses exact instants and never groups missing times as simultaneous',()=>{
 const a={...row,id:'a',category:'earnings',scheduledAt:'2024-01-10T12:00:00+09:00'};
 const b={...row,id:'b',scheduledAt:'2024-01-10T03:00:01Z'};
 const unknown={...row,id:'x',scheduledAt:null};
 const c={...row,id:'cancel'};
 const expired={...row,id:'expired',scheduledDate:'2024-01-09',scheduledAt:'2024-01-09T01:00:00Z'};
 const v=reviewScheduledEvents(packet([b,unknown,a,row,c,{...unknown,id:'y'},expired,
  {...c,version:2,status:'cancelled',recordedAt:'2024-01-08T00:00:00Z'},
  {...a,version:2,status:'cancelled',recordedAt:'2024-01-10T00:00:00Z'}]),opt);
 const [all]=scheduledAgenda(v);
 assert.equal(all.total,5);
 assert.equal(all.simultaneous,1);
 assert.deepEqual(all.slots.map(s=>[s.kst,s.items.length]),[['12:00:00',2],['12:00:01',1]]);
 assert.equal(all.untimed.length,2);
 assert.equal(scheduledAgenda(v,'monetary-policy')[0].simultaneous,0);
 assert.equal(scheduledAgenda(v,'earnings')[0].total,1);
 assert.equal(v.rows.length,5);
 assert.equal(v.actualAlertsEnabled,false);
});
