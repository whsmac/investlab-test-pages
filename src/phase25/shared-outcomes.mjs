import {sharedAssumptions} from './shared-assumptions.mjs';
import {publicPair} from './held-scenario.mjs';
import {evaluate} from './records.mjs';
import {issueRoles} from './issue-comparison.mjs';

// Reconstruct the proposed stress band from frozen public paths only.
// No latest indicators, private choices or subsequent prices enter the band.
export function sharedOutcomes(archive,indices,model,date){
 const pair=archive.filter(r=>r.model===model&&r.date===date);
 if(pair.length!==2)return null;
 const projections=[],scores=[],dates=[];
 for(const symbol of ['NDX','SPX']){
  const r=pair.find(v=>v.symbol===symbol),history=indices.get(symbol);
  if(!r||!history||r.values.length!==11||!issueRoles(r)||!r.events?.other||
     r.reviewed!==pair[0].reviewed||r.publicationDay!==pair[0].publicationDay||
     r.rolling!==pair[0].rolling||history.find(v=>v.date===date)?.close!==r.values[0])return null;
  const snapshot=publicPair(symbol,date,r.values[0],{model,coverage:{used:r.evidence,events:r.events},
   estimates:r.values.slice(1).map(close=>({close}))});
  if(!snapshot)return null;
  const start=history.findIndex(v=>v.date===date);
  dates.push(history.slice(start,start+11).map(v=>v.date));
  projections.push(snapshot);
  scores.push(new Map(evaluate(r,history).map(v=>[v.i,v])));
 }
 const shared=sharedAssumptions(projections);
 if(!shared)return null;
 const checked=[];
 for(const h of shared.studies[0].horizons){
  const x=scores[0].get(h.session),y=scores[1].get(h.session);
  if(!x||!y||x.date!==y.date||dates[0].slice(0,h.session+1).some((day,i)=>day!==dates[1][i]))continue;
  const actual=100*(x.close/projections[0].base-y.close/projections[1].base);
  checked.push({...h,date:x.date,actual,state:actual<h.low-1e-9?'하단 미만':actual>h.high+1e-9?'상단 초과':'범위 안'});
 }
 return {date,checked,combinations:shared.combinations};
}
