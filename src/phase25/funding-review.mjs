import {matchesWeeklyAverage,pendingReason,consecutiveEdition} from './observation-status.mjs';
import {validDay} from '../market/phase15-model.mjs';

const ny='Federal Reserve Bank of New York',board='Federal Reserve Board';
const rates=[[ 'sofr','%',ny],['us2y','%','U.S. Department of the Treasury'],
 ['on_rrp','USD 백만',ny],['srf','USD 백만',ny]];
const balance=[['fed_assets','USD 백만',board],['fed_treasuries','USD 백만',board]];

// Retrospective, in-session aggregates only. No filling across missing
// observations and no inference about the time a report became available.
export function fundingReview(held,items,market,weekly=false){
 if(!market?.prices||!items)return null;
 const specs=weekly?balance:rates;
 const maps=[];
 for(const [id,unit,source] of specs){
  const item=items.get(id);
  if(!held.some(r=>r.id===id&&r.classification==='보고'&&r.source===source)||
    item?.estimated!==false||item.unit!==unit||item.archiveCoverage?.complete===false||!item.rows?.length)return null;
  const map=new Map();
  for(const r of item.rows){
   if(!validDay(r.date)||r.date>market.asOf)continue;
   if(map.has(r.date))return null;
   map.set(r.date,r);
  }
  maps.push(map);
 }
 const dates=[...maps[0].keys()].sort().slice(weekly?-53:-61);
 const bucket=()=>({up:0,down:0,other:0});
 const groups=[bucket(),bucket(),bucket()];
 const operations=weekly?null:[bucket(),bucket(),bucket(),bucket()];
 let count=0,first,last;
 for(let i=1;i<dates.length;i++){
  const from=dates[i-1],to=dates[i];
  const a=market.prices.get(from),b=market.prices.get(to);
  if(!a||!b||a.block!==b.block)continue;
  if(weekly?(Date.parse(to)-Date.parse(from)!==604800000||new Date(to).getUTCDay()!==3):b.previous!==from)continue;
  const x=maps.map(m=>m.get(from)),y=maps.map(m=>m.get(to));
  if(specs.some(([,unit,source],j)=>y[j]?.breakBefore||[x[j],y[j]].some(r=>
    r?.source!==source||r.estimated||pendingReason(r)||(r.unit??unit)!==unit||
    (weekly&&matchesWeeklyAverage(specs[j][0],r))||!Number.isFinite(r.value)||unit==='USD 백만'&&r.value<0)))continue;
  if(x.some((r,j)=>!consecutiveEdition(specs[j][0],weekly?'주간':'일간',r,y[j])))continue;
  // Treasury holdings form part of total assets. Compare with the
  // remainder instead of counting the total as a second independent move.
  const pair=rows=>weekly?[rows[0].value-rows[1].value,rows[1].value]:[rows[0].value,rows[1].value];
  const start=pair(x),end=pair(y);
  if(weekly&&(start[0]<0||end[0]<0))continue;
  const outcome=b.ndx>a.ndx&&b.spx>a.spx?'up':b.ndx<a.ndx&&b.spx<a.spx?'down':'other';
  groups[end.every((v,j)=>v>start[j])?0:end.every((v,j)=>v<start[j])?1:2][outcome]++;
  if(operations)operations[Number(y[2].value>0)+2*Number(y[3].value>0)][outcome]++;
  count++;first??=from;last=to;
 }
 return count?{first,last,count,skipped:dates.length-1-count,groups,operations}:null;
}

// Month-to-month M2 purchasing power using the overall PCE index. Aggregate
// directions only. This is a derived comparison, not an official real series.
export function purchasingPower(held,items,market,onMonth){
 const money=items?.get('m2'),price=items?.get('pce_headline');
 if(!market?.months?.size||price?.valueBasis!=='monthly-index-level'||money?.unit!=='USD 십억')return null;
 const months=[...market.months.keys()].filter(m=>m>='2026-07').slice(-13);
 const series=[];
 for(const [id,item,rows,source] of [
  ['m2',money,money.rows,'Federal Reserve Board H.6'],
  ['pce_headline',price,price.seasonallyAdjustedRows,'U.S. Bureau of Economic Analysis']
 ]){
  if(!held.some(r=>r.id===id&&r.classification==='보고'&&r.source===source)||
     item.estimated!==false||item.archiveCoverage?.complete===false||!rows?.length)return null;
  const map=new Map();
  for(const r of rows){
   if(!validDay(r.date)||!months.includes(r.date.slice(0,7)))continue;
   const m=r.date.slice(0,7);
   if(map.has(m))return null;
   if(r.source!==source||r.estimated||pendingReason(r)||!Number.isFinite(r.value)||r.value<=0)return null;
   map.set(m,r);
  }
  series.push(map);
 }
 const groups=Array.from({length:3},()=>({up:0,down:0,mixed:0}));
 let count=0,first,last,reversed=0;
 for(let i=1;i<months.length;i++){
  const x=months[i-1],y=months[i];
  const gap=Date.parse(y+'-01')-Date.parse(x+'-01');
  if(gap<28*86400000||gap>31*86400000)continue;
  const a=market.prices.get(market.months.get(x)),b=market.prices.get(market.months.get(y));
  if(!a||!b||a.block!==b.block||series.some(m=>!m.has(x)||!m.has(y)||m.get(y).breakBefore))continue;
  const [nominal,inflation]=series.map(m=>m.get(y).value/m.get(x).value);
  const change=nominal/inflation-1;
  const sign=Math.abs(change)<1e-10?0:Math.sign(change);
  onMonth?.(y,{nominal:Math.sign(nominal-1),real:sign});
  if(sign*(nominal-1)<0)reversed++;
  groups[1-sign][b.ndx>a.ndx&&b.spx>a.spx?'up':b.ndx<a.ndx&&b.spx<a.spx?'down':'mixed']++;
  first??=x;last=y;count++;
 }
 return count?{first,last,count,reversed,groups}:null;
}
