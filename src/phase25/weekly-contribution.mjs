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
