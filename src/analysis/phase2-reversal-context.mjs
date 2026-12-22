// Calendar coincidences only. No substitution with nearby sessions or inferred releases.
import {shockPublicationTiming} from './phase2-shock-timing.mjs';
export function linkReversalContext(cases,anchors,rows){
 const observed=new Set(rows.filter(r=>Number.isFinite(r.close)).map(r=>r.date));
 return cases.map(c=>{
  const references=[];
  for(const {id,anchor} of anchors){
   const date=anchor?.date;
   if(!date||date<c.baseDate||date>c.end)continue;
   const phase=date===c.baseDate?'base':date<c.date?'before-hit':date===c.date?'hit':
    c.turn&&date===c.turn.date?'turn':date===c.end?'end':c.turn&&date<c.turn.date?'before-turn':c.turn?'after-turn':'tracking';
   references.push({id,date,phase,observed:observed.has(date),timing:shockPublicationTiming(anchor)});
  }
  return {date:c.date,end:c.end,outcome:c.outcome,references,causality:null,modelEligible:false};
 });
}
