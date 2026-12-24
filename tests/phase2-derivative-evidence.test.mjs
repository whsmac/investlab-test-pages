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

test('869 full VX curve retains all eligible same-date maturities, preserves front spread and separate spot ratio',()=>{
 const a=f('2020-01-30','G','2020-02-19',15,{root:'VX'}),b=f('2020-01-30','H','2020-03-18',17,{root:'VX'}),c=f('2020-01-30','J','2020-04-15',16,{root:'VX'}),d=f('2020-01-30','K','2020-05-20',999,{root:'VX',availableAt:'2020-02-01T01:00:00Z'}),other=f('2020-01-29','K','2020-05-20',999,{root:'VX'});
 const r=reviewDerivativeEvidence(raw([c,a,d,b,other],[],[v('2020-01-30','VIX',20),v('2020-01-30','VIX3M',25)]),opts);
 assert.deepEqual(r.curves[0].points.map(x=>[x.contract,x.days,x.settlement,x.previousSpread]),[['G',20,15,null],['H',48,17,2],['J',76,16,-1]]);
 assert.equal(r.curves[0].spread,2);assert.equal(r.spotRatios[0].longRatio,.8);assert.equal(r.exclusions.late,1);
 const ambiguous=reviewDerivativeEvidence(raw([a,b,{...c,expiry:b.expiry}]),opts).curves[0];assert.equal(ambiguous.ambiguous,true);assert.deepEqual(ambiguous.points,[]);assert.equal(ambiguous.spread,null);
});
test('869 futures expiry buckets, complete denominator, same-date roll candidates without splicing',()=>{
 const make=(d,c,e,oi,vol=100,extra={})=>f(d,c,e,100+oi/100,{openInterest:oi,volume:vol,...extra});
 const a=make('2020-01-30','near','2020-01-31',100,30),b=make('2020-01-30','far','2020-02-06',200,60),c=make('2020-01-31','near','2020-01-31',70,20),d=make('2020-01-31','far','2020-02-06',240,90);
 const x=reviewDerivativeEvidence(raw([a,b,c,d]),opts).maturities[0];assert.equal(x.totalOi,310);assert.deepEqual(x.buckets.map(r=>[r.count,r.oi]),[[1,70],[0,null],[1,240],[0,null],[0,null],[0,null]]);assert.ok(Math.abs(x.buckets[0].oiSharePct-70/310*100)<1e-10);
 assert.deepEqual([x.rolls[0].nearOiChange,x.rolls[0].farOiChange,x.rolls[0].nearVolumeChange,x.rolls[0].farVolumeChange,x.rolls[0].opposingOi],[-30,40,-10,30,true]);assert.ok(Math.abs(x.rolls[0].spread-1.7)<1e-10);
 const missing=reviewDerivativeEvidence(raw([a,b,c,{...d,openInterest:null}]),opts).maturities[0];assert.equal(missing.totalOi,null);assert.ok(missing.buckets.every(r=>r.oiSharePct===null));assert.equal(missing.rolls[0].opposingOi,null);
 const isolated=reviewDerivativeEvidence(raw([a,{...b,sourceId:'other'},c,d]),opts).maturities;assert.equal(isolated.length,2);assert.equal(isolated.find(r=>r.sourceId==='fixture').rolls[0].farOiChange,null);
 const duplicate=reviewDerivativeEvidence(raw([a,b,c,d,{...d,contract:'duplicate'}]),opts).maturities[0];assert.equal(duplicate.ambiguous,true);assert.equal(duplicate.totalOi,null);assert.deepEqual(duplicate.rolls,[]);
});

test('870 exact synchronized NQ/ES cost of carry and PIT-safe missing inputs',()=>{
 const at='2020-01-30T20:00:00Z',rate=(annualPct)=>({sourceId:'synthetic-rate',evidenceRef:'synthetic',observedAt:'2020-01-30T18:00:00Z',publishedAt:'2020-01-30T19:00:00Z',availableAt:'2020-01-30T19:30:00Z',firstAvailableVerified:true,annualPct});
 const carry={futureObservedAt:at,spotObservedAt:at,spotSourceId:'synthetic-spot',spotEvidenceRef:'synthetic',spotPublishedAt:at,spotFirstAvailableVerified:true,expiryAt:'2020-03-20T20:00:00Z',rate:rate(5),dividend:rate(2)};
 const row=f('2020-01-30','H','2020-03-20',105,{spotClose:100,spotAvailableAt:'2020-01-30T22:00:00Z',carry,openInterest:220});
 const prior=f('2020-01-28','H','2020-03-20',100,{carry:null});
 const run=(r)=>reviewDerivativeEvidence({...raw([prior,r]),format:'INVESTLAB_DERIVATIVES_LOCAL_V2'},opts).futures[0];
 const x=run(row),expected=100*Math.exp(.03*50/365);assert.equal(x.priceOi,'up-up');assert.equal(x.theory.days,50);assert.ok(Math.abs(x.theory.theoretical-expected)<1e-10);assert.ok(Math.abs(x.theory.deviation-(105-expected))<1e-10);assert.equal(x.basis,5);
 const stale=run({...row,carry:{...carry,rate:{...rate(99),availableAt:'2020-01-30T21:00:00Z'}}});assert.equal(stale.theory.status,'late');assert.equal(stale.carry,null);assert.equal(stale.theory.theoretical,null);
 const mismatch=run({...row,carry:{...carry,spotObservedAt:'2020-01-30T19:59:00Z'}});assert.equal(mismatch.theory.status,'not-synchronous');assert.equal(mismatch.carry,null);
 const unverified=run({...row,carry:{...carry,spotFirstAvailableVerified:false}});assert.equal(unverified.theory.status,'unverified');assert.equal(unverified.basis,null);assert.equal(unverified.spotClose,null);
 const lateSpot=run({...row,spotAvailableAt:'2020-02-01T01:00:00Z'});assert.equal(lateSpot.theory.status,'late');assert.equal(lateSpot.spotClose,null);assert.equal(lateSpot.basis,null);
 assert.throws(()=>run({...row,carry:{...carry,expiryAt:'2020-03-21T20:00:00Z'}}));assert.throws(()=>run({...row,carry:{...carry,rate:{...rate(5),account:'private'}}}));
 assert.equal(run({...row,carry:null}).theory.status,'missing');assert.equal(reviewDerivativeEvidence(raw([f('2020-01-30','H','2020-03-20',105)]),opts).futures[0].theory.status,'missing');
});

const leg=(root,day,long,short,extra={})=>p('2020-01-'+day,'asset-manager',long,short,{root,...extra});
const posReview=positions=>reviewDerivativeEvidence(raw([],positions),opts);
const indexPair=[leg('ES',21,100,70),leg('ES',28,110,60),leg('NQ',21,60,100),leg('NQ',28,80,130)];
test('16 matched asset-manager futures use two common observations and expose both components',()=>{
 const [pair]=posReview(indexPair.slice().reverse()).indexPositions;
 assert.equal(pair.state,'opposite');
 assert.deepEqual([pair.ES.longChange,pair.ES.shortChange,pair.ES.priorNet,pair.ES.netChange],[10,-10,30,20]);
 assert.deepEqual([pair.NQ.longChange,pair.NQ.shortChange,pair.NQ.priorNet,pair.NQ.netChange],[20,30,-40,-10]);
 for(const [long,short,state] of [[80,120,'flat'],[70,90,'both-up'],[null,110,'incomplete']]){
  const r=posReview([...indexPair.slice(0,-1),leg('NQ',28,long,short)]);
  assert.equal(r.indexPositions[0].state,state);
 }
 assert.equal(posReview(indexPair.map(x=>x.root==='ES'?{...x,long:x.short,short:x.long}:x)).indexPositions[0].state,'both-down');
});
test('16 no cross-source, mixed scope, unverified, delayed or stale fallback pairing',()=>{
 const r=posReview([...indexPair,leg('NQ',29,1,1,{sourceId:'other'}),
  leg('NQ',29,8,5,{firstAvailableVerified:false}),leg('ES',29,9,8,{availableAt:'2020-02-02T00:00:00Z'}),
  leg('NQ',30,4,7,{category:'dealer'}),leg('ES',30,6,0,{scope:'futures-options-combined'})]);
 assert.deepEqual(r.indexPositions.map(x=>x.state),['opposite','missing-root']);
 assert.deepEqual(r.exclusions,{late:1,unverified:1});
 assert.equal(posReview([...indexPair,leg('ES',31,100,10)]).indexPositions[0].state,'different-end');
 assert.equal(posReview([...indexPair,leg('ES',25,100,10)]).indexPositions[0].state,'different-start');
 assert.equal(posReview(indexPair.slice(1)).indexPositions[0].state,'missing-prior');
 const g=posReview([...indexPair,leg('ES',25,null,10),leg('NQ',25,1,10)]).indexPositions[0];
 assert.equal(g.state,'incomplete');assert.equal(g.ES.netChange,null);assert.equal(g.ES.shortChange,50);
 assert.equal(r.modelEligible,false);assert.equal(r.operationalAlert,false);
});

test('16-3 ES and NQ history uses adjacent union dates without jumping across a missing leg',()=>{
 const xs=[...indexPair,leg('ES',25,105,55),leg('ES',30,100,55),leg('NQ',30,70,120)];
 const get=rows=>posReview(rows).indexPositions[0].history;
 const history=get(xs);
 assert.deepEqual(history,get([...xs].reverse()));
 assert.deepEqual(history.map(x=>x.state),['missing-prior','missing-root','missing-prior','flat']);
 assert.equal(history[2].NQ.netChange,null);
 assert.equal(history[2].ES.netChange,0);
 assert.equal(history[2].knownAt,null);
 assert.equal(history[3].from,'2020-01-28');
});
test('16-3 all four observations must be available and verified within one source',()=>{
 const xs=structuredClone(indexPair);
 xs[0].availableAt='2020-01-31T20:00:00-03:00';
 xs.push(leg('ES',29,4,2,{sourceId:'different'}),leg('ES',29,1,1,{firstAvailableVerified:false}),
  leg('NQ',30,9,1,{availableAt:'2020-02-01T00:00:00Z'}));
 const [a,b]=posReview(xs).indexPositions;
 assert.equal(a.history.length,2);assert.equal(a.history[1].knownAt,'2020-01-31T23:00:00.000Z');
 assert.equal(b.history.length,1);assert.equal(b.history[0].knownAt,null);
});
test('participant comparison separates scope, source, root and unavailable legs',()=>{
 const dates=['2020-01-23','2020-01-30'];
 const rows=dates.flatMap((d,i)=>[p(d,'dealer',40,5+i),p(d,'asset-manager',60+i,25),
  p(d,'leveraged-funds',11,null),p(d,'dealer',40,1,{sourceId:'other'}),
  p(d,'dealer',40,2,{root:'ES'}),p(d,'dealer',40,3,{scope:'futures-options-combined'}),
  p(d,'other-reportables',10,3,{firstAvailableVerified:false})]);
 const periods=reviewDerivativeEvidence(raw([],rows.reverse()),opts).participantPeriods;
 assert.equal(periods.length,8);
 const [x]=periods.filter(x=>x.knownAt);
 assert.equal(periods.filter(x=>x.knownAt).length,1);
 assert.equal(x.knownAt,'2020-01-30T22:00:00.000Z');
 assert.equal(x.comparable,2);
 assert.deepEqual(x.members.map(m=>m.state),['ready','ready','incomplete','missing','missing']);
 assert.deepEqual(x.members.slice(0,2).map(m=>m.netChange),[-1,1]);
});
test('participant does not bridge another participant’s intervening date',()=>{
 const rows=[p('2020-01-20','dealer',1,2),p('2020-01-23','asset-manager',10,5),p('2020-01-30','dealer',2,3),p('2020-01-30','asset-manager',12,4)];
 const [x]=reviewDerivativeEvidence(raw([],rows),opts).participantPeriods;
 assert.equal(x.knownAt,null);
 assert.equal(x.from,'2020-01-23');
 assert.equal(x.members[0].state,'no-prior');
 assert.equal(x.members[0].netChange,null);
 assert.equal(x.members[1].netChange,3);
});
