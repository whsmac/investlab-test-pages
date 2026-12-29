import {trackerDefinitions} from './tracker-model.mjs';
import {contributions} from './weekly-contribution.mjs';
import {compare} from './weekly-liquidity.mjs';

// Chronological, non-overlapping windows supplied by weeklyOutcomes.
// A vote can change only for strictly opposed signs. Ties and short
// histories retain the original. Never export an owner's dated choices.
export function sequentialStudy(weekly,paths,windows,keys,replace){
 if(!windows.length||new Set(keys).size!==keys.length)return null;
 const stats=keys.map(id=>({id,history:0,lead:0,shortLead:0,eligible:0,switched:0,confirmed:0,
  scores:[5,10].map(session=>({session,ndx:[0,0,0],spx:[0,0,0]}))}));
 const remaining=trackerDefinitions.filter(d=>!paths[0].ids.includes(d.id));
 const weights=new Map(remaining.map(d=>[d.id,1/remaining.filter(r=>r.group===d.group).length]));
 if(keys.some(k=>!weights.has(k)))return null;
 const combined=[5,10].map(session=>({session,ndx:[0,0,0,0],spx:[0,0,0,0]}));
 const neutral=[0,0,0,0];
 const sample=[];
 let changed=0,confirmedWeeks=0;
 for(const {row,start,five,ten} of windows){
  const values={},confirmed={};
  let eligible=false;
  for(const s of stats){
   const sign=row.profile[s.id];
   if(sign*row.average[s.id]!==-1)continue;
   const ready=s.history>=3;
   const switchVote=ready&&s.lead>0;
   if(ready){
    eligible=true;
    s.eligible++;
    if(switchVote){
     values[s.id]=-sign;
     s.switched++;
     if(s.shortLead>0){
      confirmed[s.id]=-sign;
      s.confirmed++;
     }
    }
   }
   // Update both leads only after this window’s choices have been fixed.
   let resolved=false;
   for(const h of s.scores)for(const symbol of ['ndx','spx']){
    const end=h.session===5?five:ten;
    const direction=Math.sign(end[symbol]-start[symbol]);
    if(!direction)continue;
    if(h.session===10){
     resolved=true;
     s.lead-=direction*sign;
    }else s.shortLead-=direction*sign;
    if(ready){
     const result=h[symbol];
     result[0]+=Number(sign===direction);
     result[1]+=Number(-sign===direction);
     result[2]+=Number((switchVote?-sign:sign)===direction);
    }
   }
   if(resolved)s.history++;
  }
  if(eligible){
   if(Object.keys(values).length)changed++;
   // Score once per week, using the same relative group weights as
   // weeklyBridge. These eight signals exclude the current public path.
   if(Object.keys(confirmed).length)confirmedWeeks++;
   const alternatives=[row.profile,row.average,{...row.profile,...values},{...row.profile,...confirmed}];
   for(const [i,source] of alternatives.entries()){
    const net=keys.reduce((sum,k)=>sum+weights.get(k)*source[k],0);
    if(Math.abs(net)<1e-12){neutral[i]++;continue;}
    for(const h of combined)for(const k of ['ndx','spx']){
     const end=h.session===5?five:ten;
     if(Math.sign(net)===Math.sign(end[k]-start[k]))h[k][i]++;
    }
   }
   sample.push({...row,values,confirmed});
  }
 }
 const result=compare(weekly,paths,sample,[r=>r,r=>replace(r,r.values),r=>replace(r,r.confirmed)]);
 if(!result)return null;
 const effects=[sample,...['values','confirmed'].map(key=>sample.map(r=>replace(r,r[key])))].map((rows,i)=>
  contributions(paths,rows,{n:result.n,horizons:result.horizons.map(h=>({...h,means:h.means[i]}))}));
 if(effects.some(r=>!r))return null;
 const deltas=keys.map(id=>{
  const [a,b]=effects.map(e=>e.entries.find(r=>r.id===id));
  return {id,values:paths.map(({symbol},i)=>({symbol,changes:b.effects[i].map((v,j)=>v-a.effects[i][j])}))};
 });
 for(const [i,p] of paths.entries())for(const [j,h] of result.horizons.entries()){
  const k=p.symbol.toLowerCase(),total=deltas.reduce((sum,d)=>sum+d.values[i].changes[j],0);
  if(Math.abs(total-(h.means[1][k]-h.means[0][k]))>1e-6)return null;
 }
 return {...result,combined,neutral,deltas,changed,confirmedWeeks,total:windows.length,stats:stats.map(({id,eligible,switched,confirmed,scores})=>({id,eligible,switched,confirmed,scores}))};
}
