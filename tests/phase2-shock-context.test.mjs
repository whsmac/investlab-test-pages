import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewLongHistoryCases} from '../src/analysis/phase2-long-history.mjs';
const baseDate='2024-01-01',day=n=>new Date(Date.UTC(2022,0,1+n)).toISOString().slice(0,10);
const rows=Array.from({length:731},(_,i)=>({date:day(i),close:100+i/50}));
const sourceId='test-source';
const observation=(d,value,when=d)=>({seriesId:'I13',sourceId,observationDate:d,value,publishedAt:when+'T10:00:00Z',availableAt:when+'T11:00:00Z',versionId:when,evidenceRef:'manual',firstAvailableVerified:true});
const records=[observation('2022-09-30',2),observation('2022-12-31',5),observation('2023-09-30',8),observation('2023-12-31',6)];
function run(raw=records,prices=rows){
 const packet={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:baseDate,horizon:5,thresholdPct:5,
  anchors:[{id:'a',date:'2023-01-01'},{id:'b',date:'2023-12-28'}],
  rules:[{indicatorId:'I13',direction:'increasing'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId,unit:'bp',maxAgeDays:10}],records:raw}};
 return reviewLongHistoryCases(packet,{ticker:'NDX',baseDate,rows:prices,asOf:baseDate+'T00:00:00Z',consent:true}).shockContext;
}
test('common vintage intervals, opposite directions and no case-day price leakage',()=>{
 const [a,b]=run();
 assert.equal(a.paired.length,1);
 assert.equal(a.paired[0].sameDirection,false);
 assert.equal(a.paired[0].past.speed,90/92);
 assert.equal(a.paired[0].current.speed,-60/92);
 assert.ok(a.prices.every(x=>x.gap!==null));
 assert.deepEqual(run(records,rows.map(x=>['2023-01-01',baseDate].includes(x.date)?{...x,close:1}:x))[0],a);
 assert.ok(b.prices.every(x=>x.status==='overlap'&&x.gap===null));
});
test('unverified, missing and alternate source do not become matches',()=>{
 for(const fields of [{sourceId:'another'},{firstAvailableVerified:false},{value:null}]){
  assert.equal(run([{...records[0],...fields},...records.slice(1)])[0].paired.length,0);
 }
});
test('later revisions cannot change a past endpoint, gaps cannot be bridged',()=>{
 assert.deepEqual(run([...records,observation('2022-12-31',90,'2023-01-01')]),run());
 const x=run(records,rows.map(r=>r.date==='2022-12-28'?{...r,close:null}:r))[0];
 assert.ok(x.prices.every(p=>p.gap===null));
});
