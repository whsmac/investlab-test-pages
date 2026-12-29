import test from 'node:test';
import assert from 'node:assert/strict';
import {creditWeeks,creditComparison,creditOutcomes} from '../src/phase25/weekly-credit.mjs';
import {IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER} from '../src/market/phase15-irates-cdx-policy.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const days=[2,3,4,7,8,9,10,11,14,15,16,17,18,21,22,23,24,28].map(d=>'2026-12-'+String(d).padStart(2,'0'));
const weeks=[0,5].map(i=>({start:days[i],end:days[i+5],sessions:days.slice(i+1,i+6)}));
const archive=()=>new Map(['cdx_ig','cdx_hy'].map((id,j)=>[id,{
 private:true,unit:'bp',modelEligible:false,rows:days.map((date,i)=>({
  date,value:100+Math.abs(5-i),expiration:'2031-12-20',quoteModel:j?'price':'field',printCount:5,
  source:IRATES_CDX_PROVIDER,sourceUrl:IRATES_CDX_SOURCE,breakBefore:i===3
 }))
}]));
test('require complete paired common sessions, reject temporary rolls, low prints and duplicates',()=>{
 const items=archive(),rows=items.get('cdx_ig').rows;
 assert.deepEqual([...creditWeeks(items,weeks).matched.values()],['tighter','wider']);
 rows[2].expiration='2031-09-20';
 rows[6].printCount=4;
 assert.deepEqual(creditWeeks(items,weeks).exclusions,{missing:1,roll:1,break:0});
 rows.push(rows[1]);
 assert.equal(creditWeeks(items,weeks),null);
});
test('future returns use identical dates for both lags, with no crossing a market break',()=>{
 const indices=new Map(['NDX','SPX'].map(id=>[id,days.map((date,i)=>({date,close:100+i}))]));
 const history=creditWeeks(archive(),weeks);
 const result=creditOutcomes(history,indices);
 assert.equal(result.n,1);
 const [a,b]=result.groups[0].horizons[0].ndx;
 assert.ok(Math.abs(a.mean-100/105)<1e-8&&Math.abs(b.mean-100/106)<1e-8);
 indices.get('SPX')[16].breakBefore=true;
 assert.equal(creditOutcomes(history,indices),null);
});
test('credit membership never adds a second vote, opposite OAS becomes unresolved',()=>{
 const held=['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc','hy_spread'];
 const ids=trackerDefinitions.map(r=>r.id).filter(id=>!held.includes(id));
 const paths=['NDX','SPX'].map(symbol=>({symbol,model:'yearReview',date:days.at(-1),base:100,ids,path:Array(10).fill(110)}));
 const sample={n:2,first:days[0],through:days[10],start:days[10],end:days[15]};
 const rows=weeks.map(w=>({...w,extra:['hy_spread'],profile:{n:1,policy:0,up:1,down:1,btc:1,us2y:0,fed_assets:1,hy_spread:1}}));
 const history=creditWeeks(archive(),weeks);
 const result=creditComparison(sample,paths,rows,history);
 assert.equal(result.oas.confirmed,1);
 assert.equal(result.oas.opposed,1);
 assert.ok(result.oas.horizons[0].before.ndx>result.oas.horizons[0].after.ndx);
 assert.ok(!JSON.stringify(result).includes('2031-12-20'));
 rows[0].extra.push('cdx_ig');
 assert.equal(creditComparison(sample,paths,rows,history),null);
});

test('spaced outcomes choose dates before grouping with the same delayed horizon',()=>{
 const series=Array.from({length:25},(_,i)=>({date:new Date(Date.UTC(2026,10,i+1)).toISOString().slice(0,10),close:100+i}));
 const indices=new Map([['NDX',series],['SPX',series]]);
 const matched=new Map([[series[5].date,'wider'],[series[0].date,'tighter'],[series[11].date,'mixed']]);
 const result=creditOutcomes({matched},indices);
 assert.equal(result.n,3);
 assert.equal(result.spaced.n,2);
 assert.deepEqual(result.spaced.groups.map(g=>g.key),['tighter','mixed']);
});
