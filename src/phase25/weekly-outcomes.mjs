import {closingIntervals} from './held-alignment.mjs';

// Same sample for all horizons and both starts. Do not jump a missing
// benchmark session or assert that the publication was known at close.
export function weeklyOutcomes(matched,indices,onWindow){
 const market=closingIntervals(indices);
 if(!market||!matched?.size)return null;
 const prices=[...market.prices.values()],index=new Map([...market.prices.keys()].map((d,i)=>[d,i]));
 const buckets=new Map(),spaced=new Map();
 let last=-Infinity;
 for(const [day,key] of [...matched].sort(([a],[b])=>a.localeCompare(b))){
  const i=index.get(day);
  if(i===undefined||prices[i+11]?.block!==prices[i].block)continue;
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(i);
  // Select before grouping, independently of the signal direction and returns.
  onWindow?.(day,i>=last+11,prices[i+1],prices[i+6],prices[i+11]);
  if(i>=last+11){
   if(!spaced.has(key))spaced.set(key,[]);
   spaced.get(key).push(i);
   last=i;
  }
 }
 if(!buckets.size)return null;
 return {asOf:market.asOf,...summarize(buckets,prices),spaced:summarize(spaced,prices)};
}

function summarize(buckets,prices){
 const groups=[];
 for(const [key,sample] of buckets){
  const horizons=[1,5,10].map(session=>{
   const stats=(symbol,lag)=>{
    const returns=sample.map(i=>100*(prices[i+lag+session][symbol]/prices[i+lag][symbol]-1));
    return {mean:returns.reduce((a,b)=>a+b,0)/sample.length,up:returns.filter(v=>v>0).length};
   };
   return {session,ndx:[stats('ndx',0),stats('ndx',1)],spx:[stats('spx',0),stats('spx',1)]};
  });
  groups.push({key,n:sample.length,horizons});
 }
 return {n:groups.reduce((sum,g)=>sum+g.n,0),groups};
}
