import {study} from '../analysis/forecast-study.mjs';

// Same published points as the overall ranking. No new weights or model selection.
export function periodRanks(symbol,horizon,source=study){
 const rows=source.ranking.map(({id,stats})=>{
  const s=stats[symbol].find(v=>v.h===horizon);
  return {id,...s,eligible:!!s?.ready&&s.n>0};
 }).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||b.points-a.points);
 return rows.map(r=>({...r,rank:r.eligible?1+rows.filter(v=>v.eligible&&v.points>r.points).length:null}));
}

export function freezeRank(symbol,horizon,id,date,source=study){
 if(date<source.asOf||!['NDX','SPX'].includes(symbol))return;
 const row=periodRanks(symbol,horizon,source).find(v=>v.id===id);
 if(!row?.rank)return;
 const {rank,n,hits,points,error,hold,up}=row;
 return {symbol,horizon,asOf:source.asOf,rank,n,hits,points,error,hold,up};
}

export function issuedRank(r){
 const s=r.periodRank;
 if(!s||s.symbol!==r.symbol||s.horizon!==r.horizon||!/^\d{4}-\d{2}-\d{2}$/.test(s.asOf)||
    !Number.isFinite(Date.parse(s.asOf))||new Date(s.asOf).toISOString().slice(0,10)!==s.asOf||s.asOf>r.date||
    !Number.isInteger(s.rank)||s.rank<1||s.rank>10||!Number.isInteger(s.n)||s.n<1||s.n>720/r.horizon||
    !Number.isInteger(s.hits)||s.hits<0||s.hits>s.n||!Number.isFinite(s.points)||s.points<0||s.points>100)return;
 return s;
}

// No reconstruction from newer studies for issues without the original figures.
export function rankBaseline(s){
 if(!s||![s.error,s.hold].every(v=>Number.isFinite(v)&&v>=0)||
    !Number.isInteger(s.up)||s.up<0||s.up>s.n)return;
 return {advantage:s.hold-s.error,up:s.up};
}

export function rankLabel(s){
 return '발행 당시 기간별 모의 '+s.rank+'위 · '+s.asOf+' 기준 · '+s.points.toFixed(3)+'점 · 방향 적중 '+s.hits+'/'+s.n+'건'+
  (rankBaseline(s)?' · 항상 상승 '+s.up+'/'+s.n+'건 · 모의 평균 절대 오차율 '+s.error.toFixed(3)+'% / 종가 유지 '+s.hold.toFixed(3)+'%':'');
}

// Do not infer a leader for legacy, mixed-vintage or tied batches.
export function leaderResult({peers,close}){
 const sorted=peers.map(r=>({r,s:issuedRank(r)}));
 if(sorted.length!==3||sorted.some(v=>!v.s||v.s.asOf!==sorted[0].s.asOf))return;
 sorted.sort((a,b)=>a.s.rank-b.s.rank);
 const [{r,s},second,third]=sorted;
 if(s.rank===second.s.rank||s.points<=second.s.points||second.s.points<third.s.points||
    (second.s.rank===third.s.rank)!==(second.s.points===third.s.points))return;
 const gap=Math.abs(r.values.at(-1)-close)-Math.abs(r.values[0]-close);
 return {r,s,lost:gap>0,excess:100*gap/close};
}

// Evaluate only the two benchmarks frozen with this issue, never today's standings.
export function behindBoth(r){
 const s=issuedRank(r);
 return s?.rank===1&&!!rankBaseline(s)&&s.hits<s.up&&s.error>s.hold;
}
export function benchmarkText(r){
 if(!behindBoth(r))return '';
 const s=r.periodRank;
 return s.asOf+' 기준 1위 모의 · 방향 '+s.hits+'/'+s.n+'건 / 항상 상승 '+s.up+'건 · 오차 '+s.error+'% / 종가 유지 '+s.hold+'%';
}
