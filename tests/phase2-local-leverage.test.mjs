import test from 'node:test';
import assert from 'node:assert/strict';
import {readLocalLeverage,reviewLocalLeverage} from '../src/analysis/phase2-local-leverage.mjs';
const day=i=>new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);
const leg=(d,close,basis)=>({close,basis,publishedAt:d+'T20:00:00Z',availableAt:d+'T21:00:00Z',firstAvailableVerified:true,evidenceRef:'synthetic'});
const pack=(ndx,tqqq)=>({format:'INVESTLAB_NDX_TQQQ_LOCAL_V1',ndxSource:'fixture NDX',tqqqSource:'fixture TQQQ',records:ndx.map((n,i)=>({date:day(i),ndx:leg(day(i),n,'index-close'),tqqq:leg(day(i),tqqq[i],'adjusted-close')}))});
const review=(raw,i,settings={})=>reviewLocalLeverage(raw,{ticker:'NDX',date:day(i)},{consent:true,settings});
test('daily reset compounding differs from simple multiple; residual is unattributed',()=>{
 const raw=pack([100,110,100,110,100,110],[100,130,103,130,103,130]),r=review(raw,6),w=r.windows[1];
 assert.equal(w.status,'observed');assert.ok(Math.abs(w.ndxPct-10)<1e-9);assert.ok(Math.abs(w.dailyResetPct-100*((1.3**3)*(1-3/11)**2-1))<1e-8);assert.ok(Math.abs(w.compoundingDifferencePctPoints-(w.dailyResetPct-30))<1e-8);assert.ok(Math.abs(w.unattributedDifferencePctPoints-(30-w.dailyResetPct))<1e-8);assert.equal(w.flow,'same');assert.equal(r.modelEligible,false);
});
test('selected day and later rows never enter comparison; opposite flow distinct',()=>{
 const raw=pack([100,110,111,999],[100,95,94,999]);const r=review(raw,2);
 assert.deepEqual(r,review({...raw,records:raw.records.slice(0,2)},2));assert.equal(r.windows[0].flow,'different');assert.equal(r.through,day(1));
});
test('unavailable, declared unknown or unmatched rows break common suffix',()=>{
 const raw=pack([100,101,102,103,104,105],[100,101,102,103,104,105]);
 raw.records[2].tqqq.availableAt=day(6)+'T00:00:00Z';raw.records[3].ndx.firstAvailableVerified=false;raw.records[4].tqqq=null;
 const r=review(raw,6);assert.equal(r.excludedRows,3);assert.equal(r.pairedSuffix,1);assert.equal(r.windows[0].status,'insufficient');
});
test('consent, basis, listing, duplicated date and source metadata fail closed',()=>{
 const raw=pack([100,101],[100,101]);assert.throws(()=>readLocalLeverage(raw));
 for(const mutate of [r=>r.records[0].tqqq.basis='raw',r=>r.records[0].date='2009-01-02',r=>r.records[1].date=r.records[0].date,r=>r.records[0].ndx.availableAt='2020-01-01T01:00:00Z',r=>r.ndxSource='']){const a=structuredClone(raw);mutate(a);assert.throws(()=>readLocalLeverage(a,{consent:true}));}
});
test('matched candidate dates and different candidate types remain independent',()=>{
 const n=[...Array(21).fill(100),90,85,90,94,96,97,93,92,84],t=n.map(x=>x*2),settings={lookback:20,momentumDays:2};
 const a=review(pack(n,t),n.length,settings);assert.ok(a.candidates.some(x=>x.match==='same'&&x.kind==='first-decline'));assert.ok(a.candidates.every(x=>x.match==='same'));
 const b=review(pack(n,n.map(()=>100)),n.length,settings);assert.ok(b.candidates.some(x=>x.match==='different'&&x.ndx&&!x.tqqq));assert.equal(b.operationalAlert,false);
});
test('nonpositive hypothetical daily factor cannot be extrapolated',()=>{
 const r=review(pack([100,60],[100,50]),2);assert.equal(r.windows[0].dailyResetPct,null);assert.equal(r.windows[0].unattributedDifferencePctPoints,null);
});
