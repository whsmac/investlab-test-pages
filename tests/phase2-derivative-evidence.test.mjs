import test from 'node:test';import assert from 'node:assert/strict';
import {readDerivativePacket,reviewDerivativeEvidence} from '../src/analysis/phase2-derivative-evidence.mjs';
const base=(d,release=d)=>({sourceId:'fixture',evidenceRef:'synthetic',observationDate:d,publishedAt:release+'T22:00:00Z',availableAt:release+'T22:00:00Z',firstAvailableVerified:true});
const f=(d,contract,expiry,settlement,extra={})=>({...base(d),root:'NQ',contract,expiry,settlement,volume:100,openInterest:200,spotClose:null,spotAvailableAt:null,...extra});
const p=(d,category,long,short,extra={})=>({...base(d),root:'NQ',scope:'futures-only',category,long,short,...extra});
const v=(d,indicator,value,extra={})=>({...base(d),indicator,value,...extra});
const raw=(futures=[],positions=[],volatility=[])=>({format:'INVESTLAB_DERIVATIVES_LOCAL_V1',futures,positions,volatility});
const opts={consent:true,queryEnd:'2020-02-01'};
test('same-contract futures changes, separately supplied spot availability, roll not spliced',()=>{
 const a=f('2020-01-28','H','2020-03-20',100),b=f('2020-01-30','H','2020-03-20',105,{volume:120,openInterest:230,spotClose:103,spotAvailableAt:'2020-01-30T22:30:00Z'}),c=f('2020-01-31','M','2020-06-19',110);
 const r=reviewDerivativeEvidence(raw([a,b,c]),opts);const x=r.futures.find(x=>x.contract==='H');assert.deepEqual([x.priceChange,x.volumeChange,x.oiChange,x.basis],[5,20,30,2]);assert.equal(r.futures.find(x=>x.contract==='M').priceChange,null);assert.equal(r.modelEligible,false);assert.equal(reviewDerivativeEvidence(raw([{...b,spotAvailableAt:'2020-02-01T01:00:00Z'}]),opts).futures[0].basis,null);
});
test('CFTC scope and source remain separate; later weekly release not available',()=>{
 const a=p('2020-01-21','asset-manager',100,50),b=p('2020-01-28','asset-manager',110,40),c=p('2020-01-28','asset-manager',120,30,{scope:'futures-options-combined'}),late={...p('2020-01-29','asset-manager',999,0),...base('2020-01-29','2020-02-01')};
 const r=reviewDerivativeEvidence(raw([],[a,b,c,late]),opts);assert.equal(r.positions.length,2);assert.equal(r.positions.find(x=>x.scope==='futures-only').netChange,20);assert.equal(r.positions.find(x=>x.scope==='futures-options-combined').netChange,null);assert.equal(r.exclusions.late,1);
});
test('VX futures curve same source/date only, spot volatility ratios separate',()=>{
 const a=f('2020-01-30','G','2020-02-19',15,{root:'VX'}),b=f('2020-01-30','H','2020-03-18',17,{root:'VX'}),c=f('2020-01-29','J','2020-04-15',20,{root:'VX'});
 const r=reviewDerivativeEvidence(raw([a,b,c],[],[v('2020-01-30','VIX9D',12),v('2020-01-30','VIX',15),v('2020-01-29','VIX3M',18)]),opts);assert.equal(r.curves[0].structure,'contango');assert.equal(r.curves[0].spread,2);assert.equal(r.spotRatios[0].shortRatio,.8);assert.equal(r.spotRatios[0].longRatio,null);assert.equal(reviewDerivativeEvidence(raw([a,c]),opts).curves[0].structure,'unavailable');
 assert.equal(reviewDerivativeEvidence(raw([a,{...b,settlement:12}]),opts).curves[0].structure,'backwardation');
});
test('invalid/duplicate records rejected, missing values and unverified data not imputed',()=>{
 const a=f('2020-01-30','H','2020-03-20',105);assert.throws(()=>readDerivativePacket(raw([a,a]),opts));assert.throws(()=>readDerivativePacket(raw([{...a,account:'private'}]),opts));assert.throws(()=>readDerivativePacket(raw([a])));assert.throws(()=>readDerivativePacket(raw([{...a,expiry:'2020-01-01'}]),opts));const r=reviewDerivativeEvidence(raw([{...a,firstAvailableVerified:false}], [p('2020-01-30','dealer',null,0)]),opts);assert.equal(r.futures.length,0);assert.equal(r.positions[0].net,null);assert.equal(r.exclusions.unverified,1);
});

import {reviewOptionEvidence} from '../src/analysis/phase2-option-evidence.mjs';
test('residual 57 derivative and option reviews exclude data unavailable at same cutoff and never activate model',()=>{
 const d=f('2020-01-30','H','2020-03-20',100);
 const late={...f('2020-01-31','H','2020-03-20',999),...base('2020-01-31','2020-02-01')};
 const futures=reviewDerivativeEvidence(raw([d,late]),opts);
 assert.equal(futures.exclusions.late,1);
 assert.equal(futures.futures.length,1);
 assert.equal(futures.futures[0].priceChange,null);
 const chain=(id,at,underlying)=>({...base('2020-01-31'),id,ticker:'NDX',product:'fixture NDX',expiry:'2020-02-07',settlementType:'PM',multiplier:100,underlying,completeChain:true,availableAt:at,contracts:[{strike:100,side:'call',oi:10,volume:5,gamma:.01,ivPct:20}]});
 const options=reviewOptionEvidence({format:'INVESTLAB_OPTIONS_LOCAL_V1',chains:[chain('late','2020-02-01T22:00:00Z',999)],metrics:[]},{...opts,ticker:'NDX'});
 assert.equal(options.excluded.late,1);
 assert.equal(options.groups.length,0);
 assert.equal(futures.modelEligible,false);
 assert.equal(options.modelEligible,false);
});
