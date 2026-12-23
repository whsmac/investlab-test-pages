// Offline only. Feed research/history.json via stdin. Emit aggregate counts only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {discoverMoves} from "../src/analysis/phase2-event-discovery.mjs";
import {followupBoard} from "../src/analysis/phase2-event-followup-board.mjs";
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
for(const ticker of ['NDX','SPX']){
 const rows=data.series[ticker].rows;
 assert.equal(rows.length,5032);
 const through=rows.at(-1).date;
 const run=(scopeEnd,asOf=through)=>{
  const available=rows.filter(row=>row.date<=asOf);
  const {events}=discoverMoves(available,{ticker,from:'2024-01-01',to:scopeEnd,asOf,windows:[1,3,5,10,20],thresholds:[3,5],direction:'both'});
  const board=followupBoard(events,available,{ticker,through:asOf,scopeEnd});
  assert.ok(board.total>0);
  assert.equal(board.other,0);
  for(const {sessions,counts} of board.periods){
   const {completed,pending,gap,unmatched,afterScope}=counts;
   assert.equal(completed+pending+gap+unmatched,board.total);
   assert.equal(unmatched,0);
   assert.equal(gap,0);
   if(scopeEnd===through)assert.equal(afterScope,0);
   console.log(ticker,asOf,scopeEnd,sessions,board.total,completed,pending,gap,afterScope);
  }
  return board;
 };
 const cutoff='2026-09-30';
 const frozen=run(cutoff,cutoff),early=run(cutoff),full=run(through);
 for(const period of early.periods){
  const before=frozen.periods.find(p=>p.sessions===period.sessions);
  const old=new Map(before.records.map(r=>[r.event.id,r]));
  assert.equal(old.size,early.total);
  for(const record of period.records){
   const prior=old.get(record.event.id);
   assert.ok(prior);
   if(record.observation?.date>cutoff)assert.equal(prior.state,'pending');
   else {
    assert.equal(record.state,prior.state);
    assert.deepEqual(record.observation,prior.observation);
   }
  }
  assert.equal(period.counts.afterScope,before.counts.pending-period.counts.pending);
 }
 assert.ok(early.periods.some(p=>p.counts.afterScope>0));
 assert.ok(full.periods.some(p=>p.counts.pending>0));
}
