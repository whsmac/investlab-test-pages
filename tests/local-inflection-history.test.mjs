import test from 'node:test';
import assert from 'node:assert/strict';
import {localInflectionHistory,segmentedEvents,segmentedWeekly} from '../src/ui/local-inflection-history.mjs';
const dates=['2024-01-02','2024-01-03','2024-01-04','2024-01-05','2024-01-08','2024-01-09'];
const packet={format:'INVESTLAB_LOCAL_WAVE_INPUT_V1',ticker:'NDX',asOf:dates.at(-1),calendarSessions:dates,rows:dates.map((date,i)=>({date,close:[100,80,null,50,45,51][i]}))};
test('local event windows do not span missing sessions',()=>{
 const d=localInflectionHistory(packet,{consent:true}),s=d.series.NDX;
 assert.equal(s.missing,1);assert.equal(s.segments.length,2);
 const x=segmentedEvents(s,'decline');assert.equal(x.length,2);
 assert.equal(x[0].event.recovery,null);assert.equal(x[1].event.peak.close,50);
 assert.equal(x[1].event.recovery.date,'2024-01-09');
 assert.equal(segmentedEvents(s,'surge').length,0);
 assert.equal(segmentedWeekly(s).ready,0);
});
test('reject no permission or missing cutoff',()=>{
 assert.throws(()=>localInflectionHistory(packet));
 assert.throws(()=>localInflectionHistory({...packet,rows:packet.rows.map((r,i)=>i===5?{...r,close:null}:r)},{consent:true}));
});

test('903 local cutoff removes earlier prices, counts only in-period missing rows',()=>{
 const ds=['1999-12-30','1999-12-31','2000-01-03','2000-01-04','2000-01-05'];const p={...packet,asOf:ds.at(-1),calendarSessions:ds,rows:ds.map((date,i)=>({date,close:[200,null,100,95,100][i]}))};const before=JSON.stringify(p);const x=localInflectionHistory(p,{consent:true}).series.NDX;assert.equal(x.first,'2000-01-03');assert.equal(x.count,3);assert.equal(x.missing,0);assert.equal(segmentedEvents(x,'decline').length,0);assert.equal(JSON.stringify(p),before);
});
test('904 unmarked long calendar gaps break specialist candidate history',()=>{
 const s={rows:[{date:'2020-01-02',close:100},{date:'2020-02-03',close:70},{date:'2020-02-04',close:75}]};assert.equal(segmentedEvents(s,'decline').length,0);
 const e={rows:[{date:'2020-01-02',close:100},{date:'2020-01-03',close:80},{date:'2020-02-03',close:100}]};assert.equal(segmentedEvents(e,'decline')[0].event.recovery,null);
});
