import test from 'node:test';import assert from 'node:assert/strict';
import {reviewPatternClaims,appendPatternClaims,reviewPeerHypothesis,peerDraft,initialPeerPatternResearch,TOP_PATTERNS,PATTERN_CLAIMS_FORMAT,PEER_HYPOTHESIS_FORMAT} from '../src/analysis/phase2-pattern-claims.mjs';
const date=i=>'2024-01-'+String(i).padStart(2,'0'),url='https://example.org/synthetic',opts={consent:true,asOf:'2024-02-01T12:00:00Z'};
const base={id:'wave4',kind:'wave',pattern:null,stage:'4',origin:'external',sourceUrl:url,publishedAt:'2024-01-06T10:00:00Z',availableAt:'2024-01-06T11:00:00Z',interpretation:'synthetic wave 4',counterargument:'other count possible',pivots:[1,2,3,4].map(i=>({date:date(i),label:String(i)})),targetPct:5,invalidatePct:-5};
const alternative={...base,id:'wave5',stage:'5',origin:'researcher',pivots:[1,2,3,4,5].map(i=>({date:date(i),label:String(i)})),targetPct:-5,invalidatePct:5};
const p={format:PATTERN_CLAIMS_FORMAT,ticker:'NDX',cutoff:'2024-01-06T12:00:00Z',anchorDate:date(5),horizon:5,priceSource:url,observations:[99,97,105,99,100,150,106,93,99,100,101].map((close,i)=>({date:date(i+1),close})),claims:[base,alternative]};
test('alternative counts same baseline, chronological first crossing, cutoff day excluded',()=>{const r=reviewPatternClaims(p,opts);assert.deepEqual(r.claims.map(x=>x.status),['target','invalidated']);assert.equal(r.claims[0].targetDate,date(7));assert.equal(r.claims[0].invalidateDate,date(8));assert.equal(r.claims[1].observed,5);assert.ok(Math.abs(r.claims[0].returnPct-1)<1e-9);assert.equal(r.claims[0].pivots[2].close,105);assert.equal(r.patternDetected,false);assert.equal(r.waveCountVerified,false);assert.equal(r.probability,null);assert.deepEqual(p.claims[0],base);});
test('seven declared top types, missing pivots/gaps and future evidence rejected',()=>{const claims=TOP_PATTERNS.map(([pattern],i)=>({...base,id:'top'+i,kind:'top',pattern,stage:null,pivots:[{date:date(3),label:'peak'}]}));assert.equal(reviewPatternClaims({...p,claims},opts).claims.length,7);const missing={...base,pivots:[{date:'2023-12-01',label:'1'},...base.pivots.slice(1)]};assert.equal(reviewPatternClaims({...p,claims:[missing]},opts).claims[0].status,'missing-points');const q={...p,observations:p.observations.slice(0,6)};assert.equal(reviewPatternClaims(q,opts).claims[0].status,'incomplete');assert.equal(reviewPatternClaims({...p,observations:p.observations.map(x=>x.date===date(5)?{...x,close:null}:x)},opts).claims[0].status,'missing-points');assert.throws(()=>reviewPatternClaims({...p,claims:[{...base,availableAt:'2024-01-07T00:00:00Z'}]},opts));assert.throws(()=>reviewPatternClaims({...p,claims:[{...base,stage:'5'}]},opts));assert.throws(()=>reviewPatternClaims({...p,claims:[{...base,invalidatePct:6}]},opts));});
test('original peer hypothesis and extension are separately preserved, no invented data or publication',()=>{const q={format:PEER_HYPOTHESIS_FORMAT,id:'synthetic-peer',ticker:'both',original:{text:'original synthetic idea',recordedAt:'2024-01-01T00:00:00Z',sourceUrl:null},extension:{text:'extended hypothesis',recordedAt:'2024-01-02T00:00:00Z',testCondition:'same period and sample',counterargument:'alternative explanation'}};const r=reviewPeerHypothesis(q,opts),d=peerDraft(q,opts);assert.equal(r.sharedPublished,false);assert.equal(r.modelEligible,false);assert.match(d,/동료 최초 가설/);assert.match(d,/사용자 발전 가설/);assert.ok(d.includes(q.original.text)&&d.includes(q.extension.text));assert.match(peerDraft({...q,extension:null},opts),/발전 가설 미등록/);assert.throws(()=>peerDraft({...q,original:{...q.original,text:''}},opts));assert.throws(()=>peerDraft({...q,extension:{...q.extension,recordedAt:'2023-12-31T00:00:00Z'}},opts));assert.throws(()=>peerDraft(q,{...opts,consent:false}));});

test('approved user-reported initial hypothesis does not claim direct source or exact times',()=>{const p=initialPeerPatternResearch(),r=reviewPeerHypothesis(p,opts),d=peerDraft(p,opts);assert.equal(r.original.recordedAt,null);assert.equal(r.extension.recordedAt,null);assert.match(d,/동료 직접 원문 미확보/);assert.match(d,/최초 기록 시각 미확인/);assert.match(d,/기관은 경영계획/);assert.equal(r.sourceVerified,false);});

test('866 append alternatives only on identical baseline, preserve originals and reject duplicate IDs or changed observations atomically',()=>{const old={...p,claims:[base]},add={...p,claims:[alternative]},before=structuredClone(old),merged=appendPatternClaims(old,add,opts);assert.deepEqual(merged,p);assert.deepEqual(old,before);assert.deepEqual(reviewPatternClaims(merged,opts).claims.map(c=>c.status),['target','invalidated']);assert.throws(()=>appendPatternClaims(old,{...add,claims:[{...alternative,id:base.id}]},opts));for(const changed of [{ticker:'SPX'},{horizon:10},{cutoff:'2024-01-06T13:00:00Z'},{priceSource:'https://example.org/other'},{observations:p.observations.map((v,i)=>i===0?{...v,close:98}:v)}])assert.throws(()=>appendPatternClaims(old,{...add,...changed},opts));assert.throws(()=>appendPatternClaims(old,{...add,claims:[{...alternative,availableAt:'2024-01-07T00:00:00Z'}]},opts));const twenty={...p,claims:Array.from({length:20},(_,i)=>({...alternative,id:'a'+i}))};assert.throws(()=>appendPatternClaims(old,twenty,opts));assert.throws(()=>appendPatternClaims(old,add,{...opts,consent:false}));assert.deepEqual(old,before);assert.deepEqual(appendPatternClaims(old,{...add,observations:add.observations.map(v=>({close:v.close,date:v.date}))},opts),p);});

import {waveAlternatives} from '../src/analysis/phase2-pattern-claims.mjs';
test('common prefix ends at the first different date even when later labels agree',()=>{
 const b={...base,id:'b',pivots:[1,2,4,5].map(i=>({date:date(i),label:String(i>3?i-1:i)}))};
 const [ab,ac,bc]=waveAlternatives(reviewPatternClaims({...p,claims:[base,alternative,b]},opts));
 assert.deepEqual([ab.shared,ab.relation,ab.firstDifference,ab.opposite,ab.complete],[4,'extension','5',true,true]);
 assert.deepEqual([ac.shared,ac.dateA,ac.dateB,bc.firstDifference],[2,date(3),date(4),'3']);
 const [ba]=waveAlternatives(reviewPatternClaims({...p,claims:[alternative,base]},opts));
 assert.deepEqual([ba.dateA,ba.dateB,ba.shared],[ab.dateB,ab.dateA,ab.shared]);
});
test('first crossing and full horizon are independent, absent pivots are never scored',()=>{
 const r=reviewPatternClaims(p,{...opts,asOf:'2024-01-08T20:00:00Z'});
 assert.deepEqual(r.claims.map(c=>[c.status,c.invalidateDate]),[['target',null],['invalidated',date(7)]]);
 assert.equal(waveAlternatives(r)[0].complete,false);
 const missing=reviewPatternClaims({...p,observations:p.observations.slice(1)},opts);
 assert.equal(waveAlternatives(missing)[0].ready,false);
});

import {extendPatternObservations} from '../src/analysis/phase2-pattern-claims.mjs';
test('longer observations preserve the first decision, even when the opposite threshold follows',()=>{
 const initial={...p,observations:p.observations.slice(0,7)};
 const next=extendPatternObservations(initial,{...p,claims:[alternative,base]},opts);
 assert.equal(next.oldCount,1);assert.equal(next.newCount,5);
 assert.deepEqual(next.packet,p);assert.equal(initial.observations.length,7);
 const [claim]=reviewPatternClaims(next.packet,opts).claims;
 assert.equal(claim.status,'target');assert.equal(claim.targetDate,date(7));
 assert.equal(claim.invalidateDate,date(8));
});
test('no post-hoc change, backfill, same day, missing price, extra date or source change',()=>{
 const initial={...p,observations:p.observations.slice(0,7)};
 for(const alter of [
  q=>q.claims[0].targetPct=10,q=>q.claims[0].pivots[0].date=date(2),
  q=>q.claims[0].counterargument='edited',q=>q.claims.pop(),
  q=>q.observations[1].close=108,q=>q.observations[8].close=null,
  q=>q.priceSource=url+'/new',q=>q.observations.push({date:date(12),close:100})
 ]){
  const q=structuredClone(p);alter(q);
  assert.throws(()=>extendPatternObservations(initial,q,opts));
 }
 assert.throws(()=>extendPatternObservations(initial,p,{...opts,asOf:'2024-01-12T02:00:00Z'}));
 assert.throws(()=>extendPatternObservations(initial,initial,opts));
 assert.throws(()=>extendPatternObservations(initial,p,{...opts,consent:false}));
});
