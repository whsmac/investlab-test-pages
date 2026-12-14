import test from 'node:test';import assert from 'node:assert/strict';
import {readOptionPacket,reviewOptionEvidence,OPTION_DTE_BUCKETS} from '../src/analysis/phase2-option-evidence.mjs';
const meta={sourceId:'fixture',evidenceRef:'synthetic',observationDate:'2020-01-01',publishedAt:'2020-01-01T22:00:00Z',availableAt:'2020-01-01T22:00:00Z',firstAvailableVerified:true,ticker:'NDX',product:'fixture NDX'};
const c=(strike,side,oi,gamma=.01,volume=10)=>({strike,side,oi,volume,gamma,ivPct:20});
const chain=(id,expiry,contracts,extra={})=>({...meta,id,expiry,settlementType:'PM',multiplier:100,underlying:100,completeChain:true,contracts,...extra});
const packet=(chains=[],metrics=[])=>({format:'INVESTLAB_OPTIONS_LOCAL_V1',chains,metrics});
const opts={consent:true,queryEnd:'2020-01-03',ticker:'NDX'};
const review=(chains,metrics=[])=>reviewOptionEvidence(packet(chains,metrics),opts);
const rows=[c(90,'put',20),c(100,'put',100),c(100,'call',80),c(110,'call',30)];
test('exclusive DTE boundaries and 0DTE retained as snapshot observation, not current date',()=>{
 const dates=['2020-01-01','2020-01-03','2020-01-04','2020-01-07','2020-01-08','2020-01-21','2020-01-22','2020-02-14','2020-02-15'];
 const g=review(dates.map((d,i)=>chain('x'+i,d,rows))).groups[0];assert.deepEqual(g.buckets.map(x=>x.label),OPTION_DTE_BUCKETS);assert.deepEqual(g.buckets.map(x=>x.expiries),[1,1,2,2,2,1]);assert.equal(g.buckets[0].oi,230);assert.equal(g.completeExpiryUniverse,false);
});
test('OI concentration, PCR and convex intrinsic payoff with tie interval',()=>{
 const r=review([chain('a','2020-01-03',rows)]).groups[0].chains[0];assert.deepEqual(r.callWalls,[100]);assert.deepEqual(r.putWalls,[100]);assert.equal(r.oiPcr,120/110);assert.equal(r.volumePcr,1);assert.deepEqual(r.maxPain,{lowStrike:100,highStrike:100,minimumPayout:0});
 const tied=review([chain('b','2020-01-03',[c(90,'call',10),c(110,'put',10)])]).groups[0].chains[0];assert.deepEqual(tied.maxPain,{lowStrike:90,highStrike:110,minimumPayout:20000});
});
test('gamma scenario magnitude uses underlying, multiplier and 1% move, dealer sign unknown',()=>{
 const r=review([chain('a','2020-01-03',rows)]).groups[0].chains[0];assert.equal(r.callGamma,11000);assert.equal(r.putGamma,12000);assert.equal(r.grossGamma,23000);assert.equal(r.hypotheticalCallLongPutShort,-1000);assert.equal(r.hypotheticalCallShortPutLong,1000);assert.equal(r.actualDealerGamma,null);assert.equal(r.zeroGammaLevel,null);
});
test('partial chain or missing OI/greeks never promoted to full results',()=>{
 const a=review([chain('a','2020-01-03',rows,{completeChain:false})]).groups[0].chains[0];assert.equal(a.maxPain,null);assert.equal(a.oiPcr,null);assert.deepEqual(a.callWalls,[]);assert.equal(a.grossGamma,null);
 const b=review([chain('b','2020-01-03',[...rows.slice(0,3),c(110,'call',null)])]).groups[0].chains[0];assert.equal(b.callOi,null);assert.equal(b.grossGamma,null);
 const g=review([chain('c','2020-01-03',[...rows.slice(0,3),c(110,'call',30,null)])]).groups[0].chains[0];assert.equal(g.grossGamma,null);assert.equal(g.maxPain.lowStrike,100);
});
test('latest same-source date, independent settlement styles and late publication gate',()=>{
 const later={observationDate:'2020-01-02',publishedAt:'2020-01-02T22:00:00Z',availableAt:'2020-01-02T22:00:00Z'};
 const r=review([chain('a','2020-01-03',rows),chain('b','2020-01-10',rows,later),chain('c','2020-01-10',rows,{...later,settlementType:'AM'}),chain('d','2020-01-17',rows,{...later,availableAt:'2020-01-03T01:00:00Z'})]);assert.equal(r.groups.length,2);assert.deepEqual(r.groups.flatMap(g=>g.chains.map(c=>c.id)).sort(),['b','c']);assert.equal(r.excluded.late,1);assert.equal(r.modelEligible,false);
});
test('same declared metric convention only, invalid or duplicate input rejected',()=>{
 const m={...meta,id:'m',vvix:100,skew:130,ivPct:25,rvPct:20,tenorDays:30,convention:'annualized percent fixture',put25IvPct:28,call25IvPct:22};const r=review([],[m]);assert.equal(r.metrics[0].ivMinusRv,5);assert.equal(r.metrics[0].putMinusCall25,6);
 assert.throws(()=>readOptionPacket(packet([chain('a','2020-01-03',[rows[0],rows[0]])]),opts));assert.throws(()=>readOptionPacket(packet([chain('a','2020-01-03',rows,{account:'private'})]),opts));assert.throws(()=>readOptionPacket(packet([chain('a','2019-12-31',rows)]),opts));assert.throws(()=>readOptionPacket(packet([],[m,m]),opts));assert.throws(()=>readOptionPacket(packet()));
});

test('supplied-only OI share, missing strike sides preserved and degenerate payout withheld',()=>{const g=review([chain('a','2020-01-03',rows),chain('b','2020-01-04',rows)]).groups[0];assert.equal(g.buckets.find(x=>x.label==='1–2').oiSharePct,50);assert.equal(g.buckets.find(x=>x.label==='3–6').oiSharePct,50);assert.equal(g.buckets[0].oiSharePct,null);assert.equal(g.chains[0].strikes[0].call,null);assert.equal(g.chains[0].strikes[0].put.oi,20);assert.equal(review([chain('a','2020-01-03',[c(90,'call',0),c(110,'put',10)])]).groups[0].chains[0].maxPain,null);assert.ok(review([chain('a','2020-01-03',rows),chain('b','2020-01-04',rows,{completeChain:false})]).groups[0].buckets.every(b=>b.oiSharePct===null));});
