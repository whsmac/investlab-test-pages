// Existing phase-one observations only. The 5-day ±3% profile is fixed before replay.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {discoverMoves,movingAverageEvents} from '../src/analysis/phase2-event-discovery.mjs';
import {discoverMAStructure} from '../src/analysis/phase2-ma-structure-events.mjs';
import {groupCompoundEvents,reviewCompoundIntersection} from '../src/analysis/phase2-compound-events.mjs';
const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX']){
 for(const [from,to] of [['2023-12-18','2026-12-17'],['2007-01-01','2023-12-17']]){
  const rows=series[ticker].rows.filter(r=>r.date<=to),opts={ticker,from,to,periods:[20,50,120,200]};
  const moveHits=discoverMoves(rows,{...opts,windows:[5],thresholds:[3]}).hits;
  const daily=movingAverageEvents(rows,opts).events;
  const gaps=discoverMAStructure(rows,{...opts,kinds:['ma-gap']}).events;
  for(const withGap of [false,true]){
   const required=withGap?['move','daily-ma','ma-gap']:['move','daily-ma'];
   const compound=groupCompoundEvents(rows,{...opts,events:withGap?[...daily,...gaps]:daily,moveHits,windowSessions:5});
   for(const prior of [null,...required]){
    const result=reviewCompoundIntersection(rows,compound,{required,prior,to});
    assert.equal(result.incomplete+result.wrongOrder+result.cases.length,compound.clusters.length);
    const completed=result.cases.map(c=>c.follow.find(f=>f.sessions===20)).filter(f=>f.status==='observed');
    console.log([ticker,from,required.length,prior??'any',result.cases.length,completed.length,completed.filter(f=>f.returnPct>0).length,completed.filter(f=>f.maxDrawdownPct<=-5+1e-9).length].join('|'));
   }
  }
 }
}
