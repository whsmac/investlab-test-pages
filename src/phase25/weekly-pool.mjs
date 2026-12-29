import {weeklyBridge} from './weekly-bridge.mjs';
import {trackerDefinitions} from './tracker-model.mjs';

// Each week has unit mass regardless of how many binary choices remain.
// Powers of two keep the mixture exact. Keep no individual weekly outputs.
export function weeklyPool(weekly,paths,groups){
 if(!weekly||!groups.length)return null;
 const rows=[[],[],[]],counts=new Map(),coverage=new Map();
 let n=0;
 for(const {extra,profiles} of groups){
  const sample={...weekly,profiles,n:profiles.length};
  if(profiles.some(p=>p.n!==1))return null;
  const study=weeklyBridge(sample,paths,extra,(i,points,variants)=>{
   for(const p of points)rows[i].push({...p,count:p.count/variants});
  });
  if(!study||study.n!==sample.n)return null;
  counts.set(study.observed,(counts.get(study.observed)??0)+study.n);
  for(const id of extra)coverage.set(id,(coverage.get(id)??0)+study.n);
  n+=study.n;
 }
 if(n>weekly.n||rows.some(points=>points.reduce((s,p)=>s+p.count,0)!==n))return null;
 const horizons=rows.map((points,i)=>{
  const quantiles=key=>{
   points.sort((a,b)=>a[key]-b[key]);
   let sum=0,j=0;
   return [0.1,0.5,0.9].map(q=>{
    while(sum<n*q)sum+=points[j++].count;
    return points[j-1][key];
   });
  };
  return {session:[1,5,10][i],ndx:quantiles('ndx'),spx:quantiles('spx'),gap:quantiles('gap')};
 });
 return {n,horizons,counts:[...counts].sort((a,b)=>a[0]-b[0]),
  coverage:trackerDefinitions.filter(d=>coverage.has(d.id)).map(d=>({id:d.id,label:d.label,n:coverage.get(d.id)}))};
}
