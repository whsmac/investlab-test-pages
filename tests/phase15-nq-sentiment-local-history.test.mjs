import test from 'node:test';
import assert from 'node:assert/strict';
import {parseNqPublicClose,parseSentimentArchive,compareSentimentEditions,createNqSentimentReader,FEARGREEDFLOW_POSTCLOSE,FEARGREEDFLOW_POSTCLOSE_COMPARE} from '../src/market/phase15-nq-sentiment-local-history.mjs';
import {renderNqSentimentHistory} from '../src/ui/phase15-nq-sentiment-local-history-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const now=()=>new Date('2026-12-28T15:03:20Z'),day='2026-12-29';
const fixture='date,value,rating\n2026-08-12,50,Neutral\n2026-08-13,55,Greed\n2026-08-14,75,Extreme Greed\n';
const nq=()=>({format:'INVESTLAB_NQ_PUBLIC_CLOSE_EXTRACT_V1',source:'Trading-Commodity Guide',sourceUrl:'https://trading-commodity.com/download/nq/',termsUrl:'https://trading-commodity.com/terms/',retrieval:'public search-indexed HTML table; direct CSV blocked',sourcePublishedAt:null,instrument:'CME E-mini Nasdaq-100 NQ',basis:'provider displayed front-month Close; roll date, settlement and adjustment not independently established',unit:'index points',rows:[{date:'2026-12-23',close:100.25},{date:'2026-12-24',close:102.25}],retrievedOn:'2026-12-28',retrievalTime:null});
const file=s=>{const b=new TextEncoder().encode(s);return {size:b.length,arrayBuffer:async()=>b.buffer};};
test('B151 sentiment archive exact decimal score, derived rating, dates and gap; no interpolated missing facts',()=>{
 const rows=parseSentimentArchive(fixture,day);assert.deepEqual(rows.map(r=>r.value),[50,55,75]);assert.equal(rows[1].rating,'Greed');
 const gap=parseSentimentArchive(fixture.replace('2026-08-12','2026-08-03'),day);assert.equal(gap[1].breakBefore,true);
 for(const bad of [fixture.replace('55,Greed','55,Neutral'),fixture.replace('50,Neutral','101,Neutral'),fixture.replace('2026-08-13','2026-08-12'),fixture.replace('2026-08-14','2026-08-15'),fixture.replace('2026-08-14','2027-01-01'),fixture.replace('50,Neutral','50.01,Neutral'),fixture.replace('date,value,rating','date,close,rating')])assert.throws(()=>parseSentimentArchive(bad,day));
});
test('B151 source table NQ remains raw point-only and rejects exact-contract, settlement or altered route',()=>{
 assert.deepEqual(parseNqPublicClose(JSON.stringify(nq()),day).map(x=>x.value),[100.25,102.25]);
 for(const mutate of [r=>r.instrument='NDX',r=>r.rows[1].close=0,r=>r.rows[1].close=102.26,r=>r.rows[1].date='2026-12-23',r=>r.sourcePublishedAt='2026-12-24',r=>r.basis='CME settlement',r=>r.sourceUrl='https://example.com/']){const j=nq();mutate(j);assert.throws(()=>parseNqPublicClose(JSON.stringify(j),day));}
});
test('B151 private reader separates stale archive, unverified source, NQ point-only and cancelled read',async()=>{
 const cnn=createNqSentimentReader('cnn_fear_greed',{now}),n=createNqSentimentReader('nasdaq100_futures',{now});
 await cnn.open(file(fixture));let c=cnn.view('1d');assert.equal(c.summary.verified,false);assert.equal(c.summary.olderEdition,true);assert.equal(c.view.change.value,5);assert.equal(c.summary.partial.value,75);assert.equal(c.view.latest.sourceUrl,null);
 await n.open(file(JSON.stringify(nq())));assert.equal(n.view('3y').view.change,null);assert.equal(n.view('3y').view.points.length,2);
 const original=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const ui=renderNqSentimentHistory('cnn_fear_greed',cnn,'1d');assert.match(ui.textContent,/오래된 판본/);assert.match(ui.textContent,/과거 판본 종료 기준 변화/);
  const nu=renderNqSentimentHistory('nasdaq100_futures',n,'3y');assert.match(nu.textContent,/기간 등락 미산출/);assert.ok(!descendants(nu).some(x=>x.tag==='polyline'));
  assert.ok(descendants(nu).some(x=>x.tag==='circle'));n.clear();assert.ok(!descendants(renderNqSentimentHistory('nasdaq100_futures',n,'3y')).some(x=>x.tag==='svg'));
 }finally{globalThis.document=original;}
 let done;const pending=cnn.open({size:1,arrayBuffer:()=>new Promise(r=>done=r)});cnn.clear();done(new ArrayBuffer(1));await pending;assert.equal(cnn.view('1d').status,'idle');
});


test('B152 overlapping secondary-edition comparison does not splice mismatches or treat final row as historical close',()=>{
 const old=parseSentimentArchive(fixture,day),fresh=parseSentimentArchive(fixture.replace('75,Extreme Greed','73,Greed'),day);
 const r=compareSentimentEditions(old,fresh);
 assert.deepEqual(r,{shared:3,matched:2,different:1,ratingMatched:2,newDatesAfterArchive:0,missingOldWithinOverlap:0,maxAbsDifference:2,merged:false});
});

test('B188 post-close receipt establishes provider snapshot, not final close; no new historical date',()=>{
 const r=FEARGREEDFLOW_POSTCLOSE.receipt,c=FEARGREEDFLOW_POSTCLOSE_COMPARE;
 assert.equal(r.jsonCsvMatched,752);assert.equal(c.shared,752);assert.equal(c.matched,751);assert.equal(c.different,1);assert.equal(c.newDatesAfterArchive,0);
 assert.equal(r.historyCount,751);assert.equal(r.historyLast,'2026-12-24');assert.equal(r.partialDay,'2026-12-28');assert.equal(r.finalCloseConfirmed,false);
 assert.ok(Date.parse(r.providerAsOf)<Date.parse(r.retrievedAt));assert.equal(c.merged,false);
});
