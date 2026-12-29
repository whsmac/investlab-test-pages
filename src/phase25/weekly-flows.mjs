import {liquidityControls} from './weekly-liquidity.mjs';
import {contributions} from './weekly-contribution.mjs';
import {closingIntervals} from './held-alignment.mjs';
import {weeklyMeans} from './weekly-bridge.mjs';
import {weeklyOutcomes} from './weekly-outcomes.mjs';

// Owner only. Use the same complete, undisputed CoinBoss sessions used by
// the weekly vote. No second vote for either the ETF or the BTC price.
export function flowStudy(weekly,paths,rows,indices){
 const id='btc_etf';
 if(paths.some(p=>p.ids.includes(id)||p.ids.includes('btc')))return null;
 const selected=rows.filter(r=>r.extra.includes(id));
 if(!selected.length)return null;
 return study(weekly,paths,selected,indices,id,{inflow:0,outflow:0,price:0,split:0,flat:0},flowChoice);
}

function flowChoice({profile,breadth}){
  const net=profile.btc_etf,price=profile.btc;
  if(![net,price,breadth].every(v=>[-1,0,1].includes(v)))return null;
  const broad=net!==0&&net===breadth,confirmed=broad&&price===net;
  const key=confirmed?(net>0?'inflow':'outflow'):broad?'price':net&&breadth?'split':'flat';
  return {key,keep:[true,broad,confirmed]};
}

// Cash and futures are distinct instruments. Agreement only filters the NQ
// direction; the index change never receives an additional vote.
export function futuresStudy(weekly,paths,rows,indices){
 const id='nasdaq100_futures',market=closingIntervals(indices);
 if(!market||paths.some(p=>p.ids.includes(id)||p.date!==market.asOf))return null;
 const selected=rows.filter(r=>r.extra.includes(id));
 if(!selected.length)return null;
 return study(weekly,paths,selected,indices,id,{up:0,down:0,split:0,flat:0},({start,end,profile})=>{
  const a=market.prices.get(start),b=market.prices.get(end),nq=profile[id];
  if(!a||!b||a.block!==b.block||start>=end||![-1,0,1].includes(nq))return null;
  const cash=Math.sign(b.ndx-a.ndx),same=nq!==0&&cash===nq;
  const key=same?(cash>0?'up':'down'):cash&&nq?'split':'flat';
  return {key,keep:[true,same,false]};
 });
}

function study(weekly,paths,selected,indices,id,counts,classify){
 const matched=new Map();
 const arms=[[],[],[]];
 for(const row of selected){
  const {extra,profile,end}=row;
  const choice=classify(row);
  if(!choice||matched.has(end))return null;
  const {key}=choice;
  matched.set(end,key);
  counts[key]++;
  for(const [i,keep] of choice.keep.entries())
   arms[i].push({extra:keep?extra:extra.filter(k=>k!==id),profiles:[profile]});
 }
 const pools=arms.map(groups=>weeklyMeans(weekly,paths,groups));
 if(pools.some(p=>p?.n!==selected.length))return null;
 return {n:selected.length,first:selected[0].start,last:selected.at(-1).end,counts,
  horizons:pools[0].horizons.map((h,i)=>({session:h.session,means:pools.map(p=>p.horizons[i].means)})),
  outcomes:weeklyOutcomes(matched,indices)};
}

// Apply the three controls to exactly the same weeks. Compare additive
// contributions against an independent recomputation of the pooled means.
export function combinedStudy(weekly,paths,rows,credit,months){
 const ids=['btc_etf','hy_spread','nasdaq100_futures'];
 if(!credit?.matched?.size||paths.some(p=>ids.some(id=>p.ids.includes(id))||
    !['cdx_ig','cdx_hy'].every(id=>p.ids.includes(id))))return null;
 const sample=rows.filter(r=>credit.matched.has(r.end)&&ids.every(id=>r.extra.includes(id)));
 if(!sample.length||new Set(sample.map(r=>r.end)).size!==sample.length)return null;
 const adjusted=[];
 for(const row of sample){
  const profile={...row.profile},key=credit.matched.get(row.end),flow=flowChoice(row);
  if(!flow)return null;
  if(!flow.keep[2])delete profile.btc_etf;
  if(!(key==='tighter'&&profile.hy_spread===1||key==='wider'&&profile.hy_spread===-1))delete profile.hy_spread;
  delete profile.nasdaq100_futures;
  adjusted.push({profile,extra:row.extra.filter(id=>Object.hasOwn(profile,id))});
 }
 const calculate=group=>{
  const pool=weeklyMeans(weekly,paths,group.map(r=>({extra:r.extra,profiles:[r.profile]})));
  return pool&&contributions(paths,group,pool);
 };
 const before=calculate(sample),after=calculate(adjusted);
 if(!before||!after)return null;
 const effects=ids.map(id=>{
  const a=before.entries.find(e=>e.id===id),b=after.entries.find(e=>e.id===id);
  return {label:a.label,removed:b.unknown-a.unknown,
   changes:b.effects.map((values,i)=>values.map((v,j)=>v-a.effects[i][j]))};
 });
 const totals=paths.map(({symbol},i)=>({symbol,delta:after.totals[i].values.map((v,j)=>v.check-before.totals[i].values[j].check)}));
 if(totals.some((t,i)=>t.delta.some((v,j)=>Math.abs(v-effects.reduce((n,e)=>n+e.changes[i][j],0))>1e-6)))return null;
 const liquidity=liquidityControls(weekly,paths,sample,adjusted,months);
 return {n:sample.length,first:sample[0].start,last:sample.at(-1).end,effects,totals,liquidity};
}

// Reuse only the endpoints admitted by availableVotes. No extra cash vote.
export function relativeStudy(weekly,paths,rows,indices,nq){
 const id='nasdaq100_futures',market=closingIntervals(indices);
 if(!market||!nq||paths.some(p=>p.ids.includes(id)||p.date!==market.asOf))return null;
 const selected=rows.filter(r=>r.extra.includes(id));
 if(!selected.length)return null;
 return study(weekly,paths,selected,indices,id,{up:0,down:0,weaker:0,split:0},({start,end,profile})=>{
  const a=market.prices.get(start),b=market.prices.get(end);
  const x=nq.get(start)?.value,y=nq.get(end)?.value;
  if(!a||!b||a.block!==b.block||start>=end||![x,y].every(v=>Number.isFinite(v)&&v>0))return null;
  const sign=Math.sign(y-x);
  if(sign!==profile[id])return null;
  const same=sign!==0&&sign===Math.sign(b.ndx-a.ndx);
  const stronger=same&&Math.abs(y/x-1)>Math.abs(b.ndx/a.ndx-1)+1e-12;
  const key=stronger?(sign>0?'up':'down'):same?'weaker':'split';
  return {key,keep:[true,stronger,false]};
 });
}
