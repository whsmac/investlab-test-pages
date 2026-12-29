import {weeklyMeans} from './weekly-bridge.mjs';
import {weeklyOutcomes} from './weekly-outcomes.mjs';

const ids=['bank_reserves','tga'];
// Condition on historical agreement. The alternative paths remove a current
// correction only; never feed historical Wednesday balances into it.
export function basisStudy(weekly,paths,rows,references,basis,indices){
 if(!basis||ids.some(id=>!basis.has(id)||references.filter(r=>r.id===id&&r.weeklyComparison&&!r.held).length!==1))return null;
 const alternatives=[];
 for(const id of ids){
  const pair=[];
  for(const path of paths){
   const matches=path.sensitivity?.filter(r=>r.key===id);
   if(!path.ids.includes(id)||matches?.length!==1)return null;
   const {ids:removed,closes}=matches[0];
   if(removed?.length!==1||removed[0]!==id||closes?.length!==10)return null;
   pair.push({...path,path:closes});
  }
  alternatives.push(pair);
 }
 const matched=new Map(),sample=[];
 const counts={both:0,reserves:0,tga:0,neither:0,flat:0};
 for(const {start,end,extra,profile} of rows){
  if(matched.has(end))return null;
  const values=ids.map(id=>basis.get(id).get(end));
  if(values.some(v=>v?.start!==start||![-1,0,1].includes(v.sign)))continue;
  const [r,t]=values.map(v=>v.sign);
  const key=!r||!t?'flat':r>0?(t>0?'both':'reserves'):t>0?'tga':'neither';
  counts[key]++;
  matched.set(end,key);
  sample.push({start,end,extra,profiles:[profile],r,t});
 }
 if(!sample.length)return null;
 const baseline=weeklyMeans(weekly,paths,sample);
 if(!baseline)return null;
 const changes=[];
 for(const [i,pair] of alternatives.entries()){
  const affected=sample.filter(r=>(i?r.t:r.r)<0);
  if(!affected.length)continue;
  const before=weeklyMeans(weekly,paths,affected),after=weeklyMeans(weekly,pair,affected);
  if(!before||!after)return null;
  const horizons=before.horizons.map((h,j)=>{
   const delta=k=>(after.horizons[j].means[k]-h.means[k])*affected.length/sample.length;
   return {session:h.session,ndx:delta('ndx'),spx:delta('spx')};
  });
  changes.push({id:ids[i],n:affected.length,horizons});
 }
 return {n:sample.length,first:sample[0].start,last:sample.at(-1).end,counts,changes,
  outcomes:weeklyOutcomes(matched,indices)};
}
