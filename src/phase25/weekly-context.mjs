import {sessionAverages,meanDirections} from './weekly-daily.mjs';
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
export function weeklyContext(items,indices,onWeek){
 const market=closingIntervals(indices);
 if(!market)return null;
 const maps=[];
 for(const [id,source,unit] of specs){
  const item=items?.get(id);
  if(item?.unit!==unit||item.estimated!==false||!item.rows?.length||
     id!=='fed_target_range'&&item.archiveCoverage?.complete===false)return null;
  const map=new Map();
  for(const r of item.rows){
   // The pinned opening level validates the first change. It is not an
   // additional private Board change observation in this weekly sample.
   if(id==='fed_target_range'&&r===item.rows[0]&&r.source==='Federal Reserve FOMC'&&
      item.effectiveCoverage?.complete&&item.effectiveCoverage.start==='2023-07-27'&&
      r.date===item.effectiveCoverage.start&&r.effectiveDate===r.date)continue;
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
 // Keep only the joint frequency of hypothetical directions, not dated
 // account observations. Four liquidity slots share one denominator.
 const buckets=new Map();
 const optional=(id,source,unit)=>{
  const item=items.get(id);
  if(!item?.rows?.length||item.estimated!==false||item.unit!==unit||item.archiveCoverage?.complete===false)return null;
  const map=new Map();
  for(const r of item.rows){
   if(!validDay(r.date)||map.has(r.date)||r.source!==source)return null;
   map.set(r.date,r);
  }
  return map;
 };
 const assets=optional('fed_assets',fed,'USD 백만');
 const twoYear=optional('us2y','U.S. Department of the Treasury','%');
 const direction=(map,start,end,flip=1)=>{
  const a=map?.get(start),b=map?.get(end);
  if(!Number.isFinite(a?.value)||!Number.isFinite(b?.value)||b.breakBefore)return null;
  return flip*Math.sign(b.value-a.value);
 };
 const money=optional('m2','Federal Reserve Board H.6','USD 십억');
 const month=[...money?.keys()??[]].sort().at(-1);
 let m2=null;
 if(month?.endsWith('-01')&&month.slice(0,7)<latest.end.slice(0,7)){
  const prior=new Date(month);
  prior.setUTCMonth(prior.getUTCMonth()-1);
  const start=prior.toISOString().slice(0,10);
  const sign=direction(money,start,month);
  if(start>='2026-07-01'&&sign!==null)m2={from:start.slice(0,7),to:month.slice(0,7),sign};
 }

 const lastMoneyMonth=month;
 let previousSessions;
 for(const week of weeks){
  const [reverse,repo,sofr,treasuries,btc,policy]=week.signs;
  const votes=[-reverse,-repo,-sofr,treasuries];
  const up=votes.filter(v=>v>0).length,down=votes.filter(v=>v<0).length;
  const fed_assets=direction(assets,week.start,week.end);
  let us2y=direction(twoYear,week.start,week.end,-1);
  if(us2y!==null)for(let t=Date.parse(week.start)+86400000;t<Date.parse(week.end);t+=86400000){
   if(twoYear.get(new Date(t).toISOString().slice(0,10))?.breakBefore)us2y=null;
  }
  if(onWeek&&fed_assets!==null&&us2y!==null){
   const month=week.end.slice(0,7)+'-01';
   const prior=new Date(month);
   prior.setUTCMonth(prior.getUTCMonth()-1);
   const from=prior.toISOString().slice(0,10);
   const sessions=[];
   for(let day=week.end;day>week.start;day=market.prices.get(day).previous)sessions.unshift(day);
   const other=[week.start,week.end].map(day=>{
    const total=assets.get(day),bonds=maps[3].get(day);
    if(total.estimated||bonds.estimated||bonds.value<0||total.value<bonds.value)return null;
    return total.value-bonds.value;
   });
   const remainder=other.includes(null)?null:Math.sign(other[1]-other[0]);
   const values=sessionAverages([maps[0],maps[1],maps[2],twoYear,maps[4]],sessions);
   const average=previousSessions?.end===week.start?meanDirections(previousSessions.values,values):null;
   previousSessions={end:week.end,values};
   onWeek({average,start:week.start,end:week.end,sessions,remainder,m2:from>='2026-07-01'&&month<=lastMoneyMonth?
    direction(money,from,month):null,profile:{policy,up,down,btc,fed_assets,us2y,n:1,
     on_rrp:votes[0],srf:votes[1],sofr:votes[2],fed_treasuries:votes[3]}});
  }
  const key=[policy,up,down,btc,fed_assets,us2y].join('/');
  if(!buckets.has(key))buckets.set(key,{policy,up,down,btc,fed_assets,us2y,n:0});
  buckets.get(key).n++;
 }
 const profiles=[...buckets.values()].sort((a,b)=>a.policy-b.policy||a.up-b.up||a.down-b.down||a.btc-b.btc);
 const groups=counts.filter(r=>r.n).reverse().map(r=>({...r,ndx:r.ndx/r.n,spx:r.spx/r.n}));
 return {first:weeks[0].start,through:weeks.at(-1).end,start:latest.start,end:latest.end,n:weeks.length,groups,profiles,m2};
}
