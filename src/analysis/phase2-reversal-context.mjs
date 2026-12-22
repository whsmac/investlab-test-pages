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

// Audit existing historical references against the first-hit sample, not all
// possible hit dates. A reservation beyond a resolved case is not evidence.
export function reversalAnchorReview(input,anchors,from,to){
 const observed=new Set(input.rows.filter(r=>Number.isFinite(r.close)).map(r=>r.date));
 const byHit=new Map(input.review.sides.flatMap(side=>side.cases.map(c=>[side.direction+'|'+c.date,c])));
 const windows=input.first.map(w=>{
  const c=byHit.get(w.direction+'|'+w.date);
  if(!c||c.baseDate!==w.start||c.reservedEnd!==w.end)throw Error('기준 종가 포함 첫 충족 구간 필요');
  return {w,c};
 });
 const links=linkReversalContext(windows.map(x=>x.c),anchors,input.rows);
 return anchors.map(({id,anchor})=>{
  const date=anchor?.date;
  const base={id,date,timing:shockPublicationTiming(anchor),causality:null,modelEligible:false};
  if(!date||date<from||date>to)return {...base,status:'outside'};
  if(!observed.has(date))return {...base,status:'missing-close'};
  const i=windows.findIndex(({w})=>date>=w.start&&date<=w.end);
  if(i<0)return {...base,status:'no-window'};
  const {w,c}=windows[i];
  const result={...base,hit:c.date,direction:w.direction};
  if(date>c.end)return {...result,status:'after-resolution'};
  if(!w.full)return {...result,status:'short-window'};
  const ref=links[i].references.find(r=>r.id===id&&r.date===date);
  if(!ref?.observed)throw Error('사건 관측일 불일치');
  return {...result,status:'matched',phase:ref.phase,outcome:c.outcome,
   hitLagDays:(Date.parse(c.date)-Date.parse(date))/86400000,
   onTurn:c.turn?.date===date,onResolution:c.end===date&&['temporary','restored','gradual'].includes(c.outcome)};
 });
}

export function pairAnchorReviews(left,right){
 const rightById=new Map(right.map(x=>[x.id,x]));
 if(new Set(left.map(x=>x.id)).size!==left.length||rightById.size!==right.length||left.length!==right.length)throw Error('사건 식별자 중복 또는 누락');
 return left.map(a=>{
  const b=rightById.get(a.id);
  if(!b||b.date!==a.date||b.timing!==a.timing)throw Error('사건 기준일 또는 공표 유형 불일치');
  const n=a.status==='matched',s=b.status==='matched';
  return {id:a.id,date:a.date,timing:a.timing,ndx:a,spx:b,
   coverage:n&&s?'both':n?'ndx-only':s?'spx-only':'neither',
   sameDirection:n&&s?a.direction===b.direction:null,
   samePhase:n&&s?a.phase===b.phase:null,causality:null,forecastEligible:false};
 });
}
