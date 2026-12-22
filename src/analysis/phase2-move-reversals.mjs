// Retrospective only. Choose by first hit date and freeze the pre-turn
// extreme. Subsequent window overlaps never change the chosen anchor.
import {splitEventRows,initialIndexWindowThreshold,displayEventMovingAverages,discoverMoves,eventPeriodStart} from './phase2-event-discovery.mjs';
export function reviewMoveReversals(rows,move,{ticker,asOf}){
 const threshold=initialIndexWindowThreshold(ticker,1),horizon=20;
 const visible=rows.filter(r=>r.date<=asOf);
 const groups=splitEventRows(visible);
 const checkpoints=[5,10,horizon];
 const sides=['down','up'].map(direction=>{
  const byDate=new Map();
  let hits=0,overlap=0;
  for(const h of move.hits){
   if(h.ticker!==ticker||h.direction!==direction||h.date>asOf)continue;
   hits++;
   const prior=byDate.get(h.date);
   if(!prior||h.window<prior.window)byDate.set(h.date,h);
  }
  const cases=[],sign=direction==='down'?1:-1;
  for(const g of groups){
   let through=-1;
   for(let i=0;i<g.length;i++){
    const h=byDate.get(g[i].date);
    if(!h)continue;
    if(i<=through){overlap++;continue;}
    const base=g[i-h.window];
    if(base?.date!==h.baseDate)throw Error('변동 기준일 연결 오류');
    through=i+horizon;
    let extreme=g[i],turn=null,ended=null;
    const last=Math.min(through,g.length-1);
    const c={date:h.date,window:h.window,baseDate:h.baseDate,returnPct:h.returnPct,
     reservedEnd:g[last].date,completeWindow:last===through,turn:null,end:g[last].date,outcome:last<through?'short':'noTurn'};
    for(let j=i+1;j<=last;j++){
     const r=g[j],change=100*(r.close/g[j-1].close-1);
     if(!turn&&sign*change+1e-9>=threshold){
      turn={date:r.date,change,extremeDate:extreme.date,extremeClose:extreme.close};
      c.turn=turn;c.turnOffset=j-i;
      if(last===through)c.outcome='pending';
     }
     if(sign*(r.close-base.close)>=0){
      c.outcome=turn?'restored':'gradual';c.end=r.date;ended=j;break;
     }
     if(sign*(r.close-extreme.close)<0){
      if(turn){c.outcome='temporary';c.end=r.date;ended=j;break;}
      extreme=r;
     }
    }
    // Keep the 20-session anchor reservation fixed at all shorter horizons.
    // A later resolution or turn cannot give an earlier checkpoint its label.
    const resolved=['temporary','restored','gradual'].includes(c.outcome);
    c.checkpoints=checkpoints.map(n=>{
     const stop=Math.min(i+n,last),end=g[stop].date;
     if(resolved&&c.end<=end)return {n,end:c.end,outcome:c.outcome};
     const outcome=stop<i+n?(end<visible.at(-1).date?'gap':'short'):
      c.turn&&c.turn.date<=end?'pending':'noTurn';
     return {n,end,outcome};
    });
    if(c.turn){
     c.followed=(ended??last)-i-c.turnOffset;
     c.lag=resolved?ended-i-c.turnOffset:null;
    }
    cases.push(c);
   }
  }
  const counts={temporary:0,restored:0,gradual:0,noTurn:0,pending:0,short:0};
  for(const c of cases)counts[c.outcome]++;
  if(cases.length+overlap!==byDate.size)throw Error('변동 관측일 연결 오류');
  const periods=checkpoints.map((n,index)=>{
   const totals={temporary:0,restored:0,gradual:0,noTurn:0,pending:0,short:0,gap:0};
   for(const c of cases)totals[c.checkpoints[index].outcome]++;
   return {n,counts:totals};
  });
  return {direction,hits,dates:byDate.size,overlap,cases,counts,periods,timing:turnTiming(cases,horizon)};
 });
 return {threshold,horizon,sides,causality:null,modelEligible:false};
}

// Count elapsed observations from the first qualifying turn, respecting
// the original reservation. Same-day recoveries have a lag of zero.
function turnTiming(cases,horizon){
 const turned=cases.filter(c=>c.turn);
 const groups=['restored','temporary'].map(outcome=>{
  const lags=turned.filter(c=>c.outcome===outcome).map(c=>c.lag).sort((a,b)=>a-b);
  const n=lags.length;
  return {outcome,n,median:n?(lags[Math.floor((n-1)/2)]+lags[Math.floor(n/2)])/2:null};
 });
 const follow=[3,5,10].map(n=>{
  const counts={restored:0,temporary:0,neither:0,limit:0,gap:0,short:0};
  for(const c of turned){
   if(c.lag!==null&&c.lag<=n)counts[c.outcome]++;
   else if(c.followed>=n)counts.neither++;
   else if(c.turnOffset+c.followed===horizon)counts.limit++;
   else counts[c.checkpoints.at(-1).outcome]++;
  }
  return {n,counts};
 });
 return {n:turned.length,groups,follow};
}


// Inclusive components of the supplied observation windows. A quick resolution
// never frees a reserved window, even for the opposite direction.
export function reviewReversalOverlap(review,includeLookback=true){
 const rows=review.sides.flatMap(s=>s.cases.map(c=>({
  direction:s.direction,window:c.window,start:includeLookback?c.baseDate:c.date,date:c.date,end:c.reservedEnd,
  full:c.completeWindow,outcome:c.checkpoints.at(-1).outcome
 }))).sort((a,b)=>a.start.localeCompare(b.start)||a.date.localeCompare(b.date)||a.direction.localeCompare(b.direction));
 const groups=[];
 for(const row of rows){
  let group=groups.at(-1);
  if(!group||row.start>group.end){
   group={start:row.start,end:row.end,members:[]};groups.push(group);
  }
  if(row.end>group.end)group.end=row.end;
  group.members.push(row);
 }
 // Alternative: reserve only on acceptance. A later conflicting hit cannot
 // cancel an earlier candidate or extend its reservation.
 const first=[],skipped=[];
 let active=null;
 for(const x of [...rows].sort((a,b)=>a.date.localeCompare(b.date)||a.window-b.window)){
  if(active&&x.start<=active.end){skipped.push({...x,blockedBy:active.date});continue;}
  active=x;first.push(x);
 }
 const complete=first.filter(x=>x.full);
 const shared=groups.filter(g=>g.members.length>1);
 const isolated=groups.filter(g=>g.members.length===1).map(g=>g.members[0]);
 const retained=isolated.filter(x=>x.full);
 const sides=review.sides.map(({direction})=>{
  const before=rows.filter(x=>x.direction===direction),after=retained.filter(x=>x.direction===direction);
  const count=xs=>({total:xs.length,temporary:xs.filter(x=>x.outcome==='temporary').length,
   restored:xs.filter(x=>x.outcome==='restored').length,gradual:xs.filter(x=>x.outcome==='gradual').length,
   noTurn:xs.filter(x=>x.outcome==='noTurn').length,pending:xs.filter(x=>x.outcome==='pending').length,
   incomplete:xs.filter(x=>['gap','short'].includes(x.outcome)).length});
  return {direction,before:count(before),after:count(after),first:count(complete.filter(x=>x.direction===direction))};
 });
 return {groups,first,skipped,firstComplete:complete.length,total:rows.length,sharedGroups:shared.length,
  mixedGroups:shared.filter(g=>new Set(g.members.map(x=>x.direction)).size>1).length,
  excludedOverlap:rows.length-isolated.length,excludedShort:isolated.length-retained.length,
  retained:retained.length,sides,independenceVerified:false};
}

// Pair retained windows by actual shared price dates. Never fill a missing
// session, pick an arbitrary nearest case or count pairs as distinct events.
export function compareIndexReversals(ndx,spx,includeLookback=true){
 function index(input){
  const selected=reviewReversalOverlap(input.review,includeLookback).first;
  const dates=input.rows.filter(r=>Number.isFinite(r.close)).map(r=>r.date);
  const position=new Map(dates.map((d,i)=>[d,i]));
  const full=selected.filter(x=>x.full).map(x=>{
   const a=position.get(x.start),b=position.get(x.end);
   if(a===undefined||b===undefined||b-a!==20+(includeLookback?x.window:0))throw Error('반전 구간 관측일 불일치');
   return {...x,dates:dates.slice(a,b+1),links:0};
  });
  return {full,short:selected.length-full.length};
 }
 const left=index(ndx),right=index(spx),pairs=[];
 let j=0,calendarOnly=0;
 for(const a of left.full){
  while(j<right.full.length&&right.full[j].end<a.start)j++;
  const days=new Set(a.dates);
  for(let k=j;k<right.full.length&&right.full[k].start<=a.end;k++){
   const b=right.full[k],shared=b.dates.filter(d=>days.has(d));
   if(!shared.length){calendarOnly++;continue;}
   a.links++;b.links++;
   pairs.push({ndx:a.date,spx:b.date,first:shared[0],last:shared.at(-1),count:shared.length,
    ndxDirection:a.direction,spxDirection:b.direction,same:a.direction===b.direction,
    lag:(Date.parse(b.date)-Date.parse(a.date))/86400000});
  }
 }
 const summary=x=>({complete:x.full.length,short:x.short,linked:x.full.filter(v=>v.links).length,
  multiple:x.full.filter(v=>v.links>1).length});
 return {ndx:summary(left),spx:summary(right),pairs,calendarOnly,independenceVerified:false};
}

// Recent reference is a raw hit, never chosen by its subsequent outcome.
// Historical cases use the existing full-history reservation before filtering.
export function compareRecentMoveHistory(rows,{ticker,asOf}){
 const from=eventPeriodStart(asOf,36);
 const visible=rows.filter(r=>r.date<=asOf);
 const moves=discoverMoves(visible,{ticker,from:'2000-01-01',to:asOf,thresholdProfile:'initial-index-window'});
 const recent=moves.hits.filter(h=>h.date>=from).sort((a,b)=>b.date.localeCompare(a.date)||a.window-b.window)[0];
 const result={ticker,asOf,from,recent:null,cases:[],calendarVerified:false,independenceVerified:false,modelEligible:false};
 if(!recent)return result;
 const prefix=visible.filter(r=>r.date<=recent.date);
 const periods=[20,60,240];
 const averages=new Map(displayEventMovingAverages(prefix,periods).map(r=>[r.date,r]));
 function position(date){
  const row=averages.get(date);
  return periods.map(n=>{
   const ma=row['ma'+n];
   if(ma===null)return null;
   const difference=row.close/ma-1;
   return Math.abs(difference)<1e-10?0:Math.sign(difference);
  });
 }
 const focus=position(recent.date);
 const review=reviewMoveReversals(prefix,moves,{ticker,asOf:recent.date});
 const {first}=reviewReversalOverlap(review);
 const returns=new Map(review.sides.find(s=>s.direction===recent.direction).cases.map(c=>[c.date,c.returnPct]));
 const same=first.filter(c=>c.direction===recent.direction&&c.window===recent.window&&c.date<recent.date);
 const cases=[];
 for(const c of same){
  if(!c.full||c.end>=recent.baseDate)continue;
  const prior=position(c.date);
  const equal=[],different=[],unknown=[];
  for(const [i,n] of periods.entries()){
   if(prior[i]===null||focus[i]===null)unknown.push(n);
   else (prior[i]===focus[i]?equal:different).push(n);
  }
  const returnPct=returns.get(c.date);
  cases.push({...c,returnPct,changeGapPctPoints:recent.returnPct-returnPct,position:prior,equal,different,unknown});
 }
 return {...result,recent:{...recent,position:focus},periods,cases,
  excludedIncomplete:same.filter(c=>!c.full).length,
  excludedOverlap:same.filter(c=>c.full&&c.end>=recent.baseDate).length,
  samePosition:cases.filter(c=>c.equal.length===periods.length).length,
  incompletePosition:cases.filter(c=>c.unknown.length).length};
}
