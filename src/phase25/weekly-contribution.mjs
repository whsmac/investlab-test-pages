import {trackerDefinitions} from './tracker-model.mjs';

// The pooled mean is additive. For unresolved slots the two directions
// have equal weight, while a measured flat vote never opposes a move.
export function contributions(paths,rows,pool){
 if(!rows.length||rows.length!==pool.n)return null;
 const used=new Set(paths[0].ids);
 const remaining=trackerDefinitions.filter(d=>!used.has(d.id));
 const sizes=new Map();
 for(const d of remaining)sizes.set(d.group,(sizes.get(d.group)??0)+1);
 const entries=[];
 for(const {id,label,group} of trackerDefinitions){
  if(used.has(id)){
   entries.push({id,label,public:true});
   continue;
  }
  let up=0,down=0,flat=0,unknown=0;
  for(const {profile} of rows){
   const vote=profile[id];
   if(vote===1)up++;
   else if(vote===-1)down++;
   else if(vote===0)flat++;
   else if(vote===undefined)unknown++;
   else return null;
  }
  const weight=1/(4*sizes.size*sizes.get(group));
  const effects=paths.map(p=>p.path.map((value,i)=>{
   const move=value-p.base;
   const opposition=(move>0?down:up)+unknown/2;
   return -move*weight*opposition/rows.length;
  }).filter((_,i)=>[0,4,9].includes(i)));
  entries.push({id,label,up,down,flat,unknown,effects});
 }
 const totals=paths.map((p,j)=>({
  symbol:p.symbol,values:pool.horizons.map((h,i)=>{
   const start=p.path[h.session-1];
   const mean=start+entries.reduce((sum,e)=>sum+(e.effects?.[j][i]??0),0);
   return {start,mean,check:h.means[p.symbol.toLowerCase()]};
  })
 }));
 if(totals.some(t=>t.values.some(r=>!(Math.abs(r.mean-r.check)<1e-6))))return null;
 return {entries,totals};
}

// Compare with equal up/down mass for all unused slots, keeping the
// existing axis sizes. A flat observation counts as known, never as missing.
export function roleEffects(paths,details,n){
 if(!details||!paths.every(p=>Array.isArray(p.scheduled))||n<=0)return null;
 const pending=details.entries.filter(e=>!e.public);
 const groups=new Map();
 for(const d of trackerDefinitions)if(pending.some(e=>e.id===d.id))
  groups.set(d.group,(groups.get(d.group)??0)+1);
 const rows=[];
 for(const e of pending){
  const scheduled=paths.map(p=>p.scheduled.includes(e.id));
  if(scheduled[0]!==scheduled[1]||e.up+e.down+e.flat+e.unknown!==n)return null;
  const group=trackerDefinitions.find(d=>d.id===e.id).group;
  const weight=1/(4*groups.size*groups.get(group));
  const effects=paths.map((p,i)=>[0,4,9].map((j,k)=>e.effects[i][k]+(p.path[j]-p.base)*weight/2));
  rows.push({label:e.label,id:e.id,scheduled:scheduled[0],known:n-e.unknown,effects});
 }
 const sets=[false,true].map(scheduled=>{
  const entries=rows.filter(e=>e.scheduled===scheduled);
  const totals=paths.map((p,i)=>({symbol:p.symbol,changes:[0,1,2].map(k=>entries.reduce((v,e)=>v+e.effects[i][k],0))}));
  return {scheduled,entries,totals};
 });
 for(const [i,p] of paths.entries())for(const [k,j] of [0,4,9].entries()){
  const neutral=p.base+(p.path[j]-p.base)*0.875;
  const sum=neutral+sets.reduce((v,s)=>v+s.totals[i].changes[k],0);
  if(!(Math.abs(sum-details.totals[i].values[k].check)<1e-6))return null;
 }
 return sets;
}
