// Existing history.json on stdin. Counts by default, derived research notebook with --notebook.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {reviewNotebook,compareNotebookAlternatives} from '../src/analysis/phase2-event-notebook.mjs';
import {splitEventRows} from '../src/analysis/phase2-event-discovery.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../docs/phase2/'+name,import.meta.url)));
const announcements=read('fomc-source-samples-20261215.json').records;
const original=read('research/policy-alternatives-notebook-20261223.json');
const {records}=reviewNotebook(original,{consent:true,asOf:new Date().toISOString()});
assert.equal(records.length,6);
for(const ticker of ['NDX','SPX']){
 const segments=splitEventRows(data.series[ticker].rows);
 for(const item of announcements){
  const date=item.publishedAt.slice(0,10);
  const rows=segments.find(g=>g.some(x=>x.date===date));
  const i=rows.findIndex(x=>x.date===date);
  assert.ok(i>=21&&i+20<rows.length);
  const prior=Math.sign(rows[i-1].close-rows[i-21].close);
  const moves=[5,20].map(n=>Math.sign(rows[i+n].close-rows[i].close));
  if(item.action==='hike'){
   const record=records.find(r=>r.event.ticker===ticker&&r.event.date===date);
   for(const [index,actual] of moves.entries()){
    const left=2*index;
    const {pair}=compareNotebookAlternatives(records,record.event,{consent:true,left,right:left+1});
    assert.equal(pair.left.verification[0].stance,actual<0?'supports':actual>0?'contradicts':'context');
    assert.equal(pair.right.verification[0].stance,!prior||!actual?'context':prior===actual?'supports':'contradicts');
    assert.equal(pair.shared,1);
   }
  }
  console.log(ticker,date,item.action,prior,...moves);
 }
}
