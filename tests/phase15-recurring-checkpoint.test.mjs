import test from 'node:test';
import assert from 'node:assert/strict';
import {recurringCheckpoint,planConfirmedReleases} from '../src/market/phase15-recurring-checkpoint.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS as LIVE_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {RECURRING_EVENTS as LIVE_EVENTS} from '../src/market/phase15-recurring-events.mjs';
const first='2026-12-27T22:30:00Z',later='2026-12-29T00:00:00Z';
// Freeze the pre-daily baseline for synthetic release scenarios. The append-only
// daily receipt and event ledgers must not pre-answer the simulated scenarios.
const RECURRING_RECEIPTS=LIVE_RECEIPTS.filter(r=>r.collectedAt<=first);
const RECURRING_EVENTS=LIVE_EVENTS.filter(e=>e.at<=first);
const checkpoint=(opts={})=>recurringCheckpoint({knownAt:first,receipts:RECURRING_RECEIPTS,events:RECURRING_EVENTS,...opts});
const h41=cycle=>({group:'h41',cycle,observation:cycle==='2026-12-17'?'2026-12-16':'2026-12-23',basis:'publication',confirmed:true,confirmedAt:later,sourceUrl:'https://www.federalreserve.gov/releases/h41/'+cycle.replaceAll('-','')+'/'});
const laterReceipt=(id='fed_assets')=>{
 const seed=OFFICIAL_GAP_KEYS.find(r=>r.id===id&&r.publishedOn==='2026-12-17');
 return {...seed,recurring:true,key:'phase15_rec_'+id+'_primary_20261229_'+seed.rowsSha.slice(0,16),releaseId:'2026-12-28',publishedOn:'2026-12-28',first:'2026-12-23',last:'2026-12-23',url:h41('2026-12-28').sourceUrl,collectedAt:'2026-12-28T22:00:00Z',retrievedOn:'2026-12-29'};
};
test('committed baseline: 24 items/28 lanes, 13 groups, no fabricated BLS publication',()=>{
 const c=checkpoint();
 assert.equal(c.itemCount,24);assert.equal(c.laneCount,28);assert.equal(Object.keys(c.groups).length,13);
 assert.deepEqual(c.lastSeen,{h41:'2026-12-17',fomc:'2026-12-10',treasury:'2026-12-24',cpi:null,ppi:null,pce:'2026-12-23','crypto-fng':'2026-12-27','nyfed-overnight-ops':'2026-12-24','coinmetrics-btc':'2026-12-26','dollarliquidity-ndx-pe':'2026-12-27','bok-memory-ppi':'2026-12-22','z1-margin':'2026-12-10','nyfed-sofr':'2026-12-23'});
 assert.ok(c.groups.cpi.lanes.every(x=>x.lastObservation==='2026-11'&&x.latestCycle===null));
 assert.ok(c.groups.h41.lanes.every(x=>!x.unresolved.length));
 assert.ok(!JSON.stringify(c).includes('phase15_gap_'));
});
test('one lane written does not advance shared release checkpoint',()=>{
 const c=checkpoint({knownAt:later,receipts:[...RECURRING_RECEIPTS,laterReceipt()]});
 assert.equal(c.lastSeen.h41,'2026-12-17');
 const p=planConfirmedReleases(c,[h41('2026-12-28')])[0];
 assert.equal(p.compareOnce,true);
 assert.equal(p.lanes.filter(l=>l.action==='already-evidenced').length,1);
 assert.equal(p.lanes.filter(l=>l.action==='compare-new-cycle').length,3);
});
test('all lanes exact evidence avoids repeated new-cycle collection',()=>{
 const c=checkpoint({knownAt:later,receipts:[...RECURRING_RECEIPTS,...['fed_assets','fed_treasuries','bank_reserves','tga'].map(laterReceipt)]});
 assert.equal(c.lastSeen.h41,'2026-12-28');
 const p=planConfirmedReleases(c,[h41('2026-12-28')])[0];
 assert.equal(p.compareOnce,false);assert.ok(p.lanes.every(l=>l.action==='already-evidenced'));
});
test('missing one-time lane remains unknown; no inference from peers or future receipt',()=>{
 const c=checkpoint({oneTimeReceipts:OFFICIAL_GAP_KEYS.filter(r=>r.id!=='tga'),receipts:[...RECURRING_RECEIPTS,laterReceipt('tga')]});
 assert.equal(c.lastSeen.h41,null);assert.equal(c.groups.h41.lanes.find(l=>l.id==='tga').latestCycle,null);
});
test('CPI legacy baseline requires review; next actual publication compares each variant',()=>{
 const c=checkpoint({knownAt:'2027-01-15T00:00:00Z'});
 const past={group:'cpi',cycle:'2026-12-10',observation:'2026-11',basis:'publication',confirmed:true,confirmedAt:first,sourceUrl:'https://api.bls.gov/publicAPI/v1/timeseries/data/'};
 assert.ok(planConfirmedReleases(c,[past])[0].lanes.every(l=>l.action==='baseline-review'));
 const next={...past,cycle:'2027-01-14',observation:'2026-12',confirmedAt:c.knownAt};
 assert.ok(planConfirmedReleases(c,[next])[0].lanes.every(l=>l.action==='compare-new-cycle'));
});
test('calendar-only, future, mismatched source cycle and duplicate candidates refused',()=>{
 const c=checkpoint({knownAt:later}),good=h41('2026-12-28');
 for(const bad of [{...good,confirmed:false},{...good,confirmedAt:'2026-12-30T00:00:00Z'},{...good,sourceUrl:h41('2026-12-17').sourceUrl},{...good,observation:'2027-01-01'},{...good,basis:'observation'}])assert.throws(()=>planConfirmedReleases(c,[bad]));
 assert.throws(()=>planConfirmedReleases(c,[good,good]));
 assert.deepEqual(planConfirmedReleases(c),[]);
});
test('only lane-scoped unchanged event, after prior evidence, counts; observation stays separate',()=>{
 const e={group:'h41',itemId:'fed_assets',variant:'primary',checkedOn:'2026-12-29',at:'2026-12-28T22:00:00Z',status:'duplicate',reason:'official-release-unchanged',releaseId:'2026-12-28',sourceUrl:h41('2026-12-28').sourceUrl};
 const c=checkpoint({knownAt:later,events:[...RECURRING_EVENTS,e,{...e,itemId:'tga',variant:undefined},{...e,itemId:'bank_reserves',reason:'missing-data'}]});
 const lane=c.groups.h41.lanes.find(l=>l.id==='fed_assets');
 assert.equal(lane.latestCycle,e.releaseId);assert.equal(lane.lastObservation,'2026-12-16');
 assert.equal(c.lastSeen.h41,'2026-12-17');
 assert.equal(planConfirmedReleases(c,[h41('2026-12-28')])[0].lanes[0].action,'coverage-review');
});
test('later failure or definition change blocks prior exact evidence; older unproven cycles require gap review',()=>{
 const receipt=laterReceipt();
 const e={group:'h41',itemId:'fed_assets',variant:'primary',checkedOn:'2026-12-29',at:'2026-12-28T22:30:00Z',status:'definition-changed',reason:'definition-changed',releaseId:'2026-12-28',sourceUrl:receipt.url};
 const c=checkpoint({knownAt:later,receipts:[...RECURRING_RECEIPTS,receipt],events:[...RECURRING_EVENTS,e]});
 assert.equal(planConfirmedReleases(c,[h41('2026-12-28')])[0].lanes[0].action,'inspect-unresolved');
 const d=checkpoint({knownAt:later,receipts:[...RECURRING_RECEIPTS,receipt]});
 const old={...h41('2026-12-28'),cycle:'2026-12-21',observation:'2026-12-16',sourceUrl:h41('2026-12-21').sourceUrl};
 assert.equal(planConfirmedReleases(d,[old])[0].lanes[0].action,'historical-gap-review');
});

test('valid older-only correction receipt tracks compared cycle, not a new latest observation',()=>{
 const r=RECURRING_RECEIPTS.find(x=>x.id==='sofr');
 const correction={...r,first:'2026-12-22',last:'2026-12-22',releaseId:'2026-12-24',
  collectedAt:'2026-12-27T22:15:00Z',retrievedOn:'2026-12-28',key:'phase15_rec_sofr_primary_20261228_'+r.rowsSha.slice(0,16)};
 const c=checkpoint({receipts:[...RECURRING_RECEIPTS,correction]});
 const lane=c.groups['nyfed-sofr'].lanes[0];
 assert.equal(lane.latestCycle,'2026-12-24');assert.equal(lane.lastObservation,'2026-12-23');
 const e={group:'nyfed-sofr',cycle:'2026-12-24',observation:'2026-12-24',basis:'observation',confirmed:true,confirmedAt:first,sourceUrl:r.url};
 assert.equal(planConfirmedReleases(c,[e])[0].lanes[0].action,'coverage-review');
 const malformed={...correction,releaseId:'2026-12-29'};
 assert.equal(checkpoint({receipts:[...RECURRING_RECEIPTS,malformed]}).groups['nyfed-sofr'].lanes[0].latestCycle,'2026-12-23');
});


test('2026-12-29 real daily receipts advance H.4.1 and SOFR independently',()=>{
 const c=recurringCheckpoint({knownAt:later});
 assert.equal(c.lastSeen.h41,'2026-12-28');
 assert.ok(c.groups.h41.lanes.every(l=>l.lastObservation==='2026-12-23'));
 assert.equal(c.lastSeen['nyfed-sofr'],'2026-12-24');
 assert.ok(planConfirmedReleases(c,[h41('2026-12-28')])[0].lanes.every(l=>l.action==='already-evidenced'));
});
