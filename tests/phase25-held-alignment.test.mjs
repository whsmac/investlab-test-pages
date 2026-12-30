import test from 'node:test';
import assert from 'node:assert/strict';
import {closingIntervals,heldAlignment,policyAlignment,valuationDates} from '../src/phase25/held-alignment.mjs';
import {followThrough} from '../src/phase25/rate-events.mjs';

const dates=['2026-09-28','2026-09-29','2026-09-30','2026-10-01'];
const prices=dates.map((date,i)=>({date,close:100+i}));
const market=closingIntervals(new Map([['NDX',prices],['SPX',prices]]));
const item={estimated:false,rows:dates.map((date,i)=>({date,value:4001+i,source:'report'}))};

test('v62 excludes missing index sessions and private values',()=>{
 const result=heldAlignment('sofr',item,market);
 assert.equal(result.up.bothUp,3);
 assert.doesNotMatch(JSON.stringify(result),/4001/);
 const broken=closingIntervals(new Map([['NDX',prices],['SPX',prices.filter((_,i)=>i!==1)]]));
 assert.equal(heldAlignment('sofr',item,broken).count,1);
 assert.equal(heldAlignment('sofr',{...item,archiveCoverage:{complete:false}},market),null);
 assert.equal(heldAlignment('nasdaq100_forward_pe',item,market),null);
});

test('v62 requires a completed month and uses only adjusted inflation levels',()=>{
 const monthly={estimated:false,valueBasis:'monthly-index-level',
  seasonallyAdjustedRows:['2026-08-01','2026-09-01','2026-10-01'].map((date,i)=>({date,source:'SA',value:102-i}))};
 const months=new Map([['2026-08',dates[0]],['2026-09',dates[2]]]);
 const result=heldAlignment('ppi_core',monthly,{...market,months});
 assert.equal(result.down.bothUp,1);
 assert.equal(result.skipped,1);
 assert.equal(heldAlignment('ppi_core',monthly,market),null);
 monthly.seasonallyAdjustedRows[1].footnotes=[{code:'P'}];
 assert.equal(heldAlignment('ppi_core',monthly,{...market,months}),null);
});

test('v63 never borrows another release or a non-adjacent close',()=>{
 const sessions=dates.map(date=>({date,direction:1}));
 const follow=[{previous:dates[0],date:dates[1],direction:1},{previous:dates[3],date:'2026-10-02',direction:1}];
 assert.deepEqual(followThrough(sessions,follow).map(d=>d.follow.confirmed),[false,false,false,true]);
 assert.equal(followThrough(sessions,[...follow,follow[0]]),null);
 assert.equal(followThrough(sessions,[{...follow[1],direction:-1}])[3].follow.confirmed,false);
});

test('v64 rejects unverified windows and v65 counts missing or duplicate dates only',()=>{
 assert.deepEqual(policyAlignment({changes:[],windows:[{date:dates[2]}]},market),[]);
 const rows=[item.rows[0],item.rows[0],item.rows[2]];
 assert.deepEqual(valuationDates({rows},market,'report'),[{from:dates[0],through:dates[2],duplicates:1,missing:1,unique:1}]);
});

test('v68 computes paired return spreads and withholds thin medians',()=>{
 const t=heldAlignment('sofr',item,market);
 assert.deepEqual(t.relative.up,{ndx:0,spx:0,tie:3,median:0});
 const smaller=heldAlignment('sofr',{...item,rows:item.rows.slice(1)},market);
 assert.equal(smaller.relative.up.median,null);
 assert.equal(smaller.relative.up.tie,2);
});

import {jointDrawdown} from '../src/phase25/held-alignment.mjs';
test('v107 measures simultaneous decline from separate running peaks and rejects broken paths',()=>{
 const series=values=>values.map((close,i)=>({date:dates[i],close}));
 const paired=closingIntervals(new Map([['NDX',series([100,80,110,99])],['SPX',series([100,110,90,88])]]));
 assert.ok(Math.abs(jointDrawdown(paired,dates[0],dates[3])-10)<1e-8);
 assert.equal(jointDrawdown(paired,dates[0],dates[2]),0);
 paired.prices.delete(dates[2]);
 assert.equal(jointDrawdown(paired,dates[0],dates[3]),null);
});
