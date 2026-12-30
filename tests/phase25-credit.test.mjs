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

test('the later 1.5 session is a dated briefing and local alert only, with rounded HY separated from price',()=>{
 const end='2026-12-29',at=new Date('2026-12-31T05:05:55+09:00');
 const market={indices:new Map(['NDX','SPX'].map(s=>[s,[{date:end}]]))};
 const check=(threshold,when=at,kind='cdx_hy')=>decide({kind,threshold},market,[],when);
 assert.match(creditBrief(end).text,/56\.4bp 보고.*105\.94pt 보고.*347bp 환산 추정.*정수 반올림/);
 assert.equal(creditBrief('2026-12-30'),null);
 assert.equal(creditSignals(end,'2026-12-31',at),null);
 assert.equal(check(346,new Date(+at-1)).hit,false);
 assert.equal(check(346).hit,true);
 assert.equal(check(347).hit,false);
 assert.match(check(347).reason,/반올림 전 값 미확인/);
 assert.equal(check(348).hit,false);
 assert.equal(check(56.4,at,'cdx_ig').hit,true);
 assert.equal(check(346,new Date('2027-01-01T00:00:00+09:00')).hit,false);
 market.indices.get('NDX')[0].date='2026-12-30';
 assert.equal(check(346).hit,false);
});
