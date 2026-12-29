import {validDay} from '../market/phase15-model.mjs';
import {closingIntervals} from './held-alignment.mjs';

const ny='Federal Reserve Bank of New York',fed='Federal Reserve Board';
const specs=[
 ['on_rrp',ny,'USD 백만'],['srf',ny,'USD 백만'],['sofr',ny,'%'],
 ['fed_treasuries',fed,'USD 백만'],['btc','Coin Metrics','USD/BTC'],['fed_target_range',fed,'%']
];
const week=7*86400000;

// Same-week owner research only. Match the two Wednesdays exactly. No
// as-of availability claim, forward returns, imputation or raw rows in output.
export function weeklyContext(items,indices){
 const market=closingIntervals(indices);
 if(!market)return null;
 const maps=[];
 for(const [id,source,unit] of specs){
  const item=items?.get(id);
  if(item?.unit!==unit||item.estimated!==false||!item.rows?.length||
     id!=='fed_target_range'&&item.archiveCoverage?.complete===false)return null;
  const map=new Map();
  for(const r of item.rows){
   if(!validDay(r.date)||map.has(r.date)||r.source!==source)return null;
   map.set(r.date,r);
  }
  maps.push(map);
 }
 const policy=[...maps.pop().values()].filter(r=>r.source===fed&&r.date<=market.asOf&&
  Number.isFinite(r.value?.lower)&&Number.isFinite(r.value?.upper)&&r.value.lower<=r.value.upper)
  .map(r=>Date.parse(r.date)).sort((a,b)=>a-b);
 if(!policy.length)return null;
 const weeks=[];
 for(const end of [...maps[3].keys()].sort()){
  const t=Date.parse(end);
  if(new Date(t).getUTCDay()!==3||end>market.asOf||t<policy[0])continue;
  const start=new Date(t-week).toISOString().slice(0,10);
  const a=market.prices.get(start),b=market.prices.get(end);
  if(!a||!b||a.block!==b.block)continue;
  const signs=maps.map((map,i)=>{
   const x=map.get(start),y=map.get(end);
   if(![x,y].every(r=>r?.source===specs[i][1]&&Number.isFinite(r.value)))return null;
   for(let day=t;day>t-week;day-=86400000){
    const row=map.get(new Date(day).toISOString().slice(0,10));
    if(row?.breakBefore)return null;
   }
   return Math.sign(y.value-x.value);
  });
  if(signs.includes(null))continue;
  signs.push(Number(policy.some(p=>p<=t&&t-p<4*week)));
  weeks.push({start,end,signs,ndx:100*(b.ndx/a.ndx-1),spx:100*(b.spx/a.spx-1)});
 }
 if(weeks.length<2)return null;
 const latest=weeks.pop();
 const counts=Array.from({length:7},(_,matches)=>({matches,n:0,up:0,down:0,ndx:0,spx:0}));
 for(const w of weeks){
  const row=counts[w.signs.filter((v,i)=>v===latest.signs[i]).length];
  row.n++;
  if(w.ndx>0&&w.spx>0)row.up++;
  if(w.ndx<0&&w.spx<0)row.down++;
  row.ndx+=w.ndx;
  row.spx+=w.spx;
 }
 const groups=counts.filter(r=>r.n).reverse().map(r=>({...r,ndx:r.ndx/r.n,spx:r.spx/r.n}));
 return {first:weeks[0].start,through:weeks.at(-1).end,start:latest.start,end:latest.end,n:weeks.length,groups};
}
