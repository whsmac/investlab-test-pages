// Offline A-01. Reuse the phase-one public history, print aggregate observations only.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {movingAverageEvents,EVENT_MAS,FOLLOW_WINDOWS} from '../src/analysis/phase2-event-discovery.mjs';
import {reviewMAFollowup} from '../src/analysis/phase2-ma-followup-review.mjs';
const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX']){
 for(const [from,to] of [['2023-12-18','2026-12-17'],['2007-01-01','2023-12-17']]){
  const rows=series[ticker].rows.filter(r=>r.date<=to),opts={ticker,from,to,periods:EVENT_MAS};
  const {events}=movingAverageEvents(rows,opts);
  for(const confirmation of [1,3,5])for(const horizon of FOLLOW_WINDOWS){
   const groups=reviewMAFollowup(rows,events,{...opts,confirmation,horizon});
   for(const g of groups){
    assert.equal(g.candidates,g.failed+g.unconfirmed+g.missing+g.overlap+g.observed);
    assert.equal(g.observed,g.maOnly+g.priceOnly+g.both+g.neither);
    assert.equal(g.observed,g.up+g.flat+g.down);
   }
   console.log(JSON.stringify({ticker,from,to,confirmation,horizon,groups}));
  }
 }
}
