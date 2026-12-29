import test from 'node:test';
import assert from 'node:assert/strict';
import {creditSignals,creditAvailableAt,creditBrief} from '../src/phase25/credit.mjs';
import {decide} from '../src/phase25/alerts.mjs';
const day='2026-12-28',review='2026-12-29',now=new Date(creditAvailableAt);
test('B258 uses spread units, only after review and only for this close',()=>{
 const rows=creditSignals(day,review,now);
 assert.deepEqual(rows.map(r=>[r.fields.at(-1),r.sign,r.estimated]),[[56.1,0,false],[346.7,-1,true]]);
 assert.equal(creditSignals(day,review,new Date(+now-1)),null);
 assert.equal(creditSignals(review,review,now),null);
 assert.equal(creditBrief('2026-12-24'),null);
 assert.match(creditBrief(day).text,/105.96pt 보고 .*346.7bp 환산 추정/);
});
test('HY alert compares bp, rejects paused, stale and mismatched sessions',()=>{
 const market={indices:new Map(['NDX','SPX'].map(s=>[s,[{date:day}]]))};
 const condition={kind:'cdx_hy',threshold:346.7};
 assert.equal(decide(condition,market,[],now).hit,true);
 assert.equal(decide({...condition,threshold:347},market,[],now).hit,false);
 assert.equal(decide({...condition,paused:true},market,[],now).hit,false);
 assert.equal(decide(condition,market,[],new Date(+now+86400000)).hit,false);
 market.indices.get('SPX')[0].date=review;
 assert.equal(decide(condition,market,[],now).hit,false);
});
