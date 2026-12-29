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
    r?.source!==source||r.estimated||!Number.isFinite(r.value)||unit==='USD 백만'&&r.value<0)))continue;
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
