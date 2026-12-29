import {closingIntervals} from './held-alignment.mjs';
import {IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER,validIratesCdxRow} from '../market/phase15-irates-cdx-policy.mjs';
import {weeklyPool} from './weekly-pool.mjs';

const ids=['cdx_ig','cdx_hy'];
// Only authenticated owner archive projections. The mixed daily report at
// the end has different provenance and cannot fill missing history dates.
function series(items,id){
 const item=items?.get(id);
 if(!item?.private||item.modelEligible!==false||item.unit!=='bp'||!item.rows?.length)return null;
 const map=new Map();
 for(const r of item.rows){
  if(map.has(r.date))return null;
  const valid=r.sourceUrl===IRATES_CDX_SOURCE&&r.source===IRATES_CDX_PROVIDER&&Number.isFinite(r.value)&&
   validIratesCdxRow(id,[r.date,String(r.value),r.expiration,r.printCount,r.quoteModel]);
  map.set(r.date,valid?r:null);
 }
 return map;
}

// Treat weekends as calendar gaps, never as observations. Require every
// common exchange session, and reject even a temporary expiry switch.
export function creditWeeks(items,weeks){
 const maps=ids.map(id=>series(items,id));
 if(maps.some(m=>!m))return null;
 const exclusions={missing:0,roll:0,break:0};
 const matched=new Map(),seen=new Set();
 for(const {start,end,sessions} of weeks){
  if(!sessions?.length||sessions.at(-1)!==end||seen.has(end)||
     Date.parse(end)-Date.parse(start)!==7*86400000)return null;
  seen.add(end);
  const dates=[start,...sessions];
  if(dates.some((d,i)=>i&&d<=dates[i-1]))return null;
  const rows=maps.map(map=>dates.map(d=>map.get(d)));
  if(rows.some(a=>a.some(r=>!r))){exclusions.missing++;continue;}
  if(rows.some(a=>a.some(r=>r.expiration!==a[0].expiration))){exclusions.roll++;continue;}
  if(rows.some(a=>a.some((r,i)=>i&&r.breakBefore&&Date.parse(r.date)-Date.parse(a[i-1].date)===86400000))){
   exclusions.break++;continue;
  }
  const [ig,hy]=rows.map(a=>Math.sign(a.at(-1).value-a[0].value));
  matched.set(end,ig===0||hy===0?'flat':ig!==hy?'mixed':ig>0?'wider':'tighter');
 }
 return {matched,exclusions};
}

// Condition the sample only. Never convert private observations into
// public model inputs, additional votes or persistent forecast records.
export function creditComparison(weekly,paths,rows,history){
 if(!history?.matched.size||!rows.length||paths.some(p=>!ids.every(id=>p.ids.includes(id))))return null;
 const sets=new Map(),seen=new Set();
 for(const row of rows){
  if(seen.has(row.end)||row.extra.some(id=>ids.includes(id)))return null;
  seen.add(row.end);
  const key=history.matched.get(row.end);
  if(!key)continue;
  if(!sets.has(key))sets.set(key,[]);
  sets.get(key).push(row);
 }
 const groups=[];
 for(const [key,sample] of sets){
  const pool=weeklyPool(weekly,paths,sample.map(r=>({extra:r.extra,profiles:[r.profile]})));
  if(!pool||pool.n!==sample.length)return null;
  groups.push({key,n:pool.n,horizons:pool.horizons.map(h=>({session:h.session,...h.means}))});
 }
 const n=groups.reduce((total,g)=>total+g.n,0);
 if(n!==history.matched.size||n+Object.values(history.exclusions).reduce((a,b)=>a+b,0)!==rows.length)return null;
 const matched=rows.filter(r=>history.matched.has(r.end));
 const oas=oasComparison(weekly,paths,matched,history);
 return {groups,n,oas,exclusions:history.exclusions,first:matched[0].start,last:matched.at(-1).end,
  source:IRATES_CDX_PROVIDER,url:IRATES_CDX_SOURCE};
}

// Same sample for all horizons and both starts. Do not jump a missing
// benchmark session or assert that the CDX publication was known at close.
export function creditOutcomes(history,indices){
 const market=closingIntervals(indices);
 if(!market||!history?.matched.size)return null;
 const prices=[...market.prices.values()],index=new Map([...market.prices.keys()].map((d,i)=>[d,i]));
 const buckets=new Map(),spaced=new Map();
 let last=-Infinity;
 for(const [day,key] of [...history.matched].sort(([a],[b])=>a.localeCompare(b))){
  const i=index.get(day);
  if(i===undefined||prices[i+11]?.block!==prices[i].block)continue;
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(i);
  // Select before grouping, independently of the CDX direction and returns.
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

// Use only previously validated B194 OAS endpoint directions. A disagreement
// restores the original two-sided assumption; it is never a reverse signal.
function oasComparison(weekly,paths,rows,history){
 const id='hy_spread';
 if(paths.some(p=>p.ids.includes(id)))return null;
 const sample=rows.filter(r=>r.extra.includes(id));
 if(!sample.length)return null;
 let confirmed=0,opposed=0;
 const baseline=[],filtered=[];
 for(const {end,extra,profile} of sample){
  const sign=profile[id],key=history.matched.get(end);
  const joint=key==='tighter'?1:key==='wider'?-1:0;
  const keep=joint!==0&&joint===sign;
  if(keep)confirmed++;
  else if(joint!==0&&joint===-sign)opposed++;
  baseline.push({extra,profiles:[profile]});
  filtered.push({extra:keep?extra:extra.filter(k=>k!==id),profiles:[profile]});
 }
 const before=weeklyPool(weekly,paths,baseline),after=weeklyPool(weekly,paths,filtered);
 if(!before||!after||before.n!==sample.length||after.n!==sample.length)return null;
 return {n:sample.length,confirmed,opposed,other:sample.length-confirmed-opposed,
  horizons:before.horizons.map((h,i)=>({session:h.session,before:h.means,after:after.horizons[i].means}))};
}
