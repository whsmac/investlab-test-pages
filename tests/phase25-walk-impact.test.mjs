import test from 'node:test';
import assert from 'node:assert/strict';
import {attribute,balanceAdditions} from '../src/phase25/walk-impact.mjs';
import {archiveAudit} from '../src/phase25/archive-audit.mjs';
import {readPage} from '../src/market/phase15-account-read.mjs';

test('contributions reconcile across a crossing and a flat session',()=>{
 const apply=list=>[100+list.reduce((s,[,v])=>s+v,0),101];
 const r=attribute([],[['dow',1],['sox',1],['vix',0]],apply,[100.5,100]);
 assert.ok(Math.abs(r.delta-r.effects.reduce((s,x)=>s+x.share,0))<1e-10);
 assert.ok(r.delta>0);
 assert.equal(r.effects[2].days,0);
 assert.equal(attribute([['dow',1]],[['dow',1]],apply,[100]),null);
});
test('only cancel votes within a group and leave original array unchanged',()=>{
 const votes=[['dow',1],['nasdaq',-1],['vix',1],['sox',0]];
 assert.deepEqual(balanceAdditions(votes),[['vix',1]]);
 assert.equal(votes.length,4);
});
test('stale identity accompanying HTTP denial cannot start owner reads',async()=>{
 let calls=0;
 const client={auth:{getUser:async()=>{calls++;return {status:403,data:{user:{id:'stale'}}};}}};
 await assert.rejects(archiveAudit(client,()=>true),/본인/);
 assert.equal(calls,1);
});
test('bare transient status cannot return stale rows even on retry',async()=>{
 let calls=0;
 const r=await readPage(async()=>{calls++;return {status:503,data:[1],count:1};},()=>true);
 assert.equal(calls,2);assert.equal(r.error.status,503);assert.equal(r.data,null);
});
