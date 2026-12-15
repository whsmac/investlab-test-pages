import test from 'node:test';import assert from 'node:assert/strict';
import {discoverStructuralRisk} from '../src/analysis/phase2-structural-risk-discovery.mjs';
import {structuralResearchIdentity} from '../src/analysis/phase2-structural-research-identity.mjs';
const rows=Array.from({length:300},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:i<250?100:80-(i-250)*0.1}));
const c=discoverStructuralRisk(rows,{ticker:'NDX',from:rows[0].date,to:rows.at(-1).date}).candidates[0];
const context={sourceMode:'local-input',source:'synthetic only',calendar:'synthetic',priceBasis:'declared-index-close'};
test('identity uses exact prefix, never later outcomes or future extension',async()=>{
 const first=await structuralResearchIdentity(rows,c,context);
 const prefix=rows.filter(x=>x.date<=c.qualificationDate);
 assert.deepEqual(first,await structuralResearchIdentity(prefix,{...c,follow:[]},context));
 assert.equal(first.observationCount,prefix.length);assert.match(first.id,/^SRV1-NDX-\d{4}-\d{2}-\d{2}-[0-9a-f]{64}$/);
 assert.equal(first.sourceVerified,false);assert.equal(first.modelEligible,false);
 const future=rows.map(x=>x.date>c.qualificationDate?{...x,close:101}:x);
 assert.deepEqual(first,await structuralResearchIdentity(future,c,context));
});
test('prior revised price, source declaration and exact member set distinguish identities',async()=>{
 const a=await structuralResearchIdentity(rows,c,context);
 const revised=rows.map((x,i)=>i===1?{...x,close:99}:x);
 assert.notEqual(a.id,(await structuralResearchIdentity(revised,c,context)).id);
 assert.notEqual(a.id,(await structuralResearchIdentity(rows,c,{...context,source:'other declaration'})).id);
 assert.notEqual(a.id,(await structuralResearchIdentity(rows,{...c,memberIds:c.memberIds.map((x,i)=>i===0?x+'-revision':x)},context)).id);
 assert.deepEqual(a,await structuralResearchIdentity(rows,{...c,memberIds:[...c.memberIds].reverse()},context));
});
test('mismatch and unauthorized status rejected',async()=>{
 await assert.rejects(structuralResearchIdentity(rows,{...c,qualificationClose:999},context));
 await assert.rejects(structuralResearchIdentity(rows,{...c,modelEligible:true},context));
 await assert.rejects(structuralResearchIdentity(rows,c,{...context,source:''}));
});
