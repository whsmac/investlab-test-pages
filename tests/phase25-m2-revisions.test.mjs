import test from 'node:test';
import assert from 'node:assert/strict';
import {m2Revisions} from '../src/phase25/m2-revisions.mjs';
import {h6Calendar,receiptCalendar} from '../src/phase25/receipt-calendar.mjs';

test('v72 compares overlapping months only, refuses partial archives and never returns amounts',()=>{
 const editions=['2026-11-24','2026-12-22'].map((releaseDate,k)=>({
  releaseDate,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+releaseDate.replaceAll('-','')+'/',
  rows:Array.from({length:17},(_,i)=>({month:new Date(Date.UTC(2025,5+k+i,1)).toISOString().slice(0,7),value:String(90000+i+k)}))
 }));
 const item={binding:{route:'private-board-h6-existing'},archiveCoverage:{complete:true},estimated:false,modelEligible:false,
  editionHistory:{editions},sourcePublishedOn:'2026-12-22'};
 editions[1].rows[15].value='80000';
 const [r]=m2Revisions(item);
 assert.deepEqual([r.raised,r.lowered,r.unchanged,r.compared,r.changed],[0,1,15,3,1]);
 assert.doesNotMatch(JSON.stringify(r),/80000|90000/);
 item.archiveCoverage.complete=false;
 assert.equal(m2Revisions(item),null);
 item.archiveCoverage.complete=true;
 editions[1].rows[0].month='2024-01';
 assert.equal(m2Revisions(item),null);
});

test('v73 adds only confirmed public H.6 dates, without duplicating the December event',()=>{
 const events=calendar=>calendar.filter(r=>r[0].includes('m2'));
 assert.equal(events(receiptCalendar('2026-12-28')).length,1);
 const all=events(h6Calendar('2026-12-28'));
 assert.equal(all.length,2);
 const prior=all.find(e=>e[2]==='2026-11-24');
 assert.equal(prior[1],null);
 assert.equal(prior[4],'https://www.federalreserve.gov/releases/h6/20261124/');
 assert.ok(!events(h6Calendar('2026-11-23')).some(e=>e[2]==='2026-11-24'));
});
