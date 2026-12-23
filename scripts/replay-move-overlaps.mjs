// Pipe the previously recovered research/history.json to stdin. Output aggregates only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {discoverMoves} from '../src/analysis/phase2-event-discovery.mjs';
import {createMoveReview} from '../src/analysis/phase2-move-review-groups.mjs';

const raw=readFileSync(0);
const local=name=>JSON.parse(readFileSync(new URL('../docs/phase2/'+name,import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),local('recovered-index-evidence-20261215.json').archive.historySha256);
const data=JSON.parse(raw);
const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
const dates=new Set(local('fomc-source-samples-20261215.json').records.map(x=>ny.format(new Date(x.publishedAt))));
const inputs=['NDX','SPX'].map(ticker=>{
 const opts={ticker,windows:[1,3,5],thresholds:[1,3],direction:'both'};
 return {...opts,move:discoverMoves(data.series[ticker].rows,{...opts,from:'2021-01-01',to:'2023-12-31',asOf:'2023-12-31'})};
});
const r=createMoveReview(inputs),conditions=r.report().rows;
const byDate=new Map(),endById=new Map();
for(const x of r.items){
 if(!byDate.has(x.date))byDate.set(x.date,[]);
 byDate.get(x.date).push(x.id);endById.set(x.id,x.date);
}
// Deliberately use unique end dates as test labels, never a claim of causality.
for(const [date,ids] of byDate)r.assign(ids,'종료일 기준 시험 분류 '+date);
const copy=createMoveReview(inputs);copy.restore(r.snapshot());
function verify(indices){
 const result=r.reviewOverlaps(indices);
 assert.deepEqual(result,copy.reviewOverlaps(indices));
 const ids=r.conditionMembers(indices);
 const rows=r.items.filter(x=>ids.has(x.id));
 // Check connected components by testing every intersecting pair.
 const component=new Map();
 let count=0;
 for(const x of rows){
  if(component.has(x.id))continue;
  const stack=[x];
  component.set(x.id,++count);
  while(stack.length){
   const a=stack.pop();
   for(const b of rows){
    if(component.has(b.id)||a.baseDate>=b.date||b.baseDate>=a.date)continue;
    component.set(b.id,count);
    stack.push(b);
   }
  }
 }
 assert.equal(result.blocks.length,count);
 const seen=new Set();
 for(const b of result.blocks){
  assert.equal(new Set(b.ids.map(id=>component.get(id))).size,1);
  for(const id of b.ids){assert.ok(ids.has(id)&&!seen.has(id));seen.add(id);}
 }
 assert.equal(seen.size,ids.size);
 assert.equal(result.repeated,0);
 assert.equal(result.independentEvents,null);
 return {signals:ids.size,blocks:count,multipleEndDates:result.multiple,
  withAnnouncementEnd:result.blocks.filter(b=>b.ids.some(id=>dates.has(endById.get(id)))).length};
}
const all=conditions.map((_,i)=>i);
for(const i of all)verify([i]);
for(const threshold of [1,3])console.log(threshold,verify(all.filter(i=>conditions[i].threshold===threshold)));
console.log('all',verify(all));
