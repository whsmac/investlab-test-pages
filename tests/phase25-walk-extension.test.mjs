import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyVotes,extensionErrors} from '../src/phase25/walk-extension.mjs';

test('lagged Wednesdays split Treasury holdings from total assets and reject late releases',()=>{
 const maps=new Map(['fed_assets','fed_treasuries','bank_reserves','tga'].map((id,i)=>[id,new Map([
  ['2026-12-02',{value:i?5:20}],['2026-12-09',{value:i?8:21}]
 ])]));
 const result=weeklyVotes(maps,'2026-12-28');
 assert.equal(result.end,'2026-12-09');
 assert.equal(result.remainder,-1);
 assert.equal(result.votes[0][1],1);
 assert.equal(result.votes[3][1],-1);
 maps.get('tga').get(result.end).sourcePublishedOn='2026-12-28';
 assert.equal(weeklyVotes(maps,'2026-12-28'),null);
});
test('neutral observations remain distinct from missing feeds and duplicate votes',()=>{
 const votes=n=>Array.from({length:n},(_,i)=>['id'+i,1]);
 const w={votes:[['btc',1]],extension:{market:votes(8),weekly:{votes:[['fed_assets',1]],remainder:0},mood:0,m2:{sign:0}}};
 const run=()=>extensionErrors(w,list=>Array(10).fill(100+list.length),Array(10).fill(100));
 assert.ok(Math.abs(run().money-12)<1e-8);
 w.extension.m2=null;
 assert.equal(run().money,null);
 assert.ok(run().mood>0);
 w.extension.market.pop();
 assert.equal(run().combined,null);
 assert.ok(run().weekly>0);
 w.extension.market.push(['btc',-1]);
 assert.equal(run(),null);
});

test('rolling windows isolate late weekly data and guard Treasury subtraction',()=>{
 const maps=new Map(['fed_assets','fed_treasuries','bank_reserves','tga'].map((id,i)=>[id,new Map([
  ['2026-12-02',{value:i?5:20}],['2026-12-09',{value:i?8:21}]
 ])]));
 maps.get('tga').get('2026-12-09').sourcePublishedOn='2026-12-28';
 const read=()=>weeklyVotes(maps,'2026-12-28',true);
 assert.equal(read().votes.length,3);
 assert.equal(read().remainder,-1);
 maps.delete('fed_treasuries');
 assert.equal(read().remainder,null);
 assert.equal(weeklyVotes(maps,'2026-12-28'),null);
});
