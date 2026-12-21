// Offline phase-one history. Only derived groups are printed, no source rows.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {discoverMAStructure,reviewMAOutcomes} from '../src/analysis/phase2-ma-structure-events.mjs';
import {FOLLOW_WINDOWS} from '../src/analysis/phase2-event-discovery.mjs';
const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const kinds=['ma-slope','ma-order','ma-gap'];
for(const ticker of ['NDX','SPX']){
 for(const [from,to] of [['2023-12-18','2026-12-17'],['2020-12-18','2023-12-17']]){
  const rows=series[ticker].rows.filter(r=>r.date<=to);
  const options={ticker,from,to,kinds};
  const study=discoverMAStructure(rows,options);
  const all=[...study.events,...study.priceCrossings];
  const sensitivity=[0,0.05,0.1].map(flat=>{
   const result=flat===0.05?study:discoverMAStructure(rows,{...options,kinds:['ma-slope'],slopeFlatPct:flat});
   return {flat,turns:result.events.filter(e=>e.kind==='ma-slope').length,
    downCross200:['up','flat','down','unknown'].map(d=>result.priceCrossings.filter(e=>e.period===200&&e.direction==='down'&&e.slopeDirection===d).length)};
  });
  for(const sessions of FOLLOW_WINDOWS){
   const groups=reviewMAOutcomes(study,sessions);
   for(const kind of [...kinds,'price-cross']){
    const subset=groups.filter(g=>g.kind===kind);
    const events=all.filter(e=>e.kind===kind);
    assert.equal(subset.reduce((n,g)=>n+g.total,0),events.length);
    assert.equal(subset.reduce((n,g)=>n+g.observed,0),events.filter(e=>e.follow.some(f=>f.sessions===sessions&&f.date&&f.date<=to)).length);
   }
   console.log(JSON.stringify({ticker,from,to,sessions,sensitivity,gapCoverage:study.gapCoverage,groups}));
  }
 }
}
