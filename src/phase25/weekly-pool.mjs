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
  const mean=key=>points.reduce((sum,p)=>sum+p[key]*p.count,0)/n;
  return {session:[1,5,10][i],means:{ndx:mean('ndx'),spx:mean('spx')},ndx:quantiles('ndx'),spx:quantiles('spx'),gap:quantiles('gap')};
 });
 return {n,horizons,counts:[...counts].sort((a,b)=>a[0]-b[0]),
  coverage:trackerDefinitions.filter(d=>coverage.has(d.id)).map(d=>({id:d.id,label:d.label,n:coverage.get(d.id)}))};
}

// Keep the exact same weeks, indicator slots and unresolved vote counts.
// Two calendar months is a stress assumption, not an actual release calendar.
const monthlyIds=['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core',
 'm2','gpu_price','sp500_forward_pe'];
export function monthlyPairs(rows){
 const byMonth=new Map(),groups=new Map(),matched=new Map();
 for(const {period,extra,profile} of rows){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))return null;
  const monthly=new Map(extra.filter(id=>monthlyIds.includes(id)).map(id=>[id,profile[id]]));
  const prior=byMonth.get(period);
  if(prior&&(prior.size!==monthly.size||[...monthly].some(([id,v])=>prior.get(id)!==v)))return null;
  byMonth.set(period,monthly);
 }
 let weeks=0;
 for(const {period,extra,profile} of rows){
  const date=new Date(period+'-01');
  date.setUTCMonth(date.getUTCMonth()-2);
  const before=byMonth.get(date.toISOString().slice(0,7));
  if(!before)continue;
  const ids=extra.filter(id=>monthlyIds.includes(id)&&before.has(id));
  if(!ids.length)continue;
  // Exclude one-off valuation references in both arms.
  const fixed=extra.filter(id=>!monthlyIds.includes(id)&&!['sox_forward_pe','nasdaq100_forward_pe'].includes(id));
  const paired=[...fixed,...ids].sort(),key=paired.join('/');
  if(!groups.has(key))groups.set(key,{extra:paired,current:[],lagged:[]});
  const group=groups.get(key),lagged={...profile};
  for(const id of ids){
   lagged[id]=before.get(id);
   const count=matched.get(id)??{weeks:0,changed:0};
   count.weeks++;
   if(profile[id]!==lagged[id])count.changed++;
   matched.set(id,count);
  }
  group.current.push(profile);
  group.lagged.push(lagged);
  weeks++;
 }
 if(!weeks)return null;
 const side=k=>[...groups.values()].map(g=>({extra:g.extra,profiles:g[k]}));
 return {weeks,current:side('current'),lagged:side('lagged'),
  coverage:trackerDefinitions.filter(d=>matched.has(d.id)).map(d=>({label:d.label,...matched.get(d.id)}))};
}

export function timingStudy(weekly,paths,rows){
 const pairs=monthlyPairs(rows);
 if(!pairs)return null;
 const current=weeklyPool(weekly,paths,pairs.current),lagged=weeklyPool(weekly,paths,pairs.lagged);
 if(!current||!lagged||current.n!==lagged.n)return null;
 return {n:current.n,coverage:pairs.coverage,current:current.horizons,lagged:lagged.horizons};
}

// Restore uncertain archive multiples to binary assumptions without changing
// public inputs, the original group denominators or the matched weeks.
export function withoutMultiples(weekly,paths,groups){
 const ids=new Set(['sp500_forward_pe','nasdaq100_forward_pe','sox_forward_pe']);
 let affected=0;
 const alternative=groups.map(({extra,profiles})=>{
  const kept=extra.filter(id=>!ids.has(id));
  if(kept.length!==extra.length)affected+=profiles.length;
  return {extra:kept,profiles};
 });
 if(!affected)return null;
 const study=weeklyPool(weekly,paths,alternative);
 return study?{affected,horizons:study.horizons}:null;
}

// Change only the public correction factors already recomputed by forecast().
// Retain the original public slots to avoid recycling them as archive votes.
export function sourceStudy(weekly,paths,groups,review){
 if(!review||paths.length!==2||paths.some(p=>p.model!=='yearReview'))return [];
 const gaps=new Set(review.items.map(r=>r.id));
 const labels=ids=>trackerDefinitions.filter(d=>ids.has(d.id)).map(d=>d.label);
 const publicGaps=paths[0].ids.filter(id=>gaps.has(id));
 return ['hbm_price','sourceGaps'].flatMap(key=>{
  const expected=key==='hbm_price'?['hbm_price']:publicGaps;
  if(!expected.length||!expected.every(id=>publicGaps.includes(id)))return [];
  const pair=[];
  for(const p of paths){
   const matches=p.sensitivity?.filter(r=>r.key===key);
   if(matches?.length!==1)return [];
   const {ids,closes}=matches[0];
   if(!Array.isArray(ids)||!Array.isArray(closes)||ids.length!==expected.length||
    !expected.every(id=>ids.includes(id)&&p.ids.includes(id)))return [];
   pair.push({...p,path:closes});
  }
  const omitted=new Set();
  const alternative=key==='hbm_price'?groups:groups.map(({extra,profiles})=>{
   for(const id of extra)if(gaps.has(id))omitted.add(id);
   return {profiles,extra:extra.filter(id=>!gaps.has(id))};
  });
  const result=weeklyPool(weekly,pair,alternative);
  if(!result)return [];
  const removed=new Set(expected);
  const unresolved=new Set(trackerDefinitions.map(d=>d.id).filter(id=>gaps.has(id)&&!removed.has(id)&&!omitted.has(id)));
  return [{key,n:result.n,removed:labels(removed),archive:labels(omitted),
   unresolved:key==='sourceGaps'?labels(unresolved):[],horizons:result.horizons}];
 });
}
