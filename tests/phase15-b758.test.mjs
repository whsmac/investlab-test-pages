import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublicPolicyRead} from '../src/market/phase15-account-restore.mjs';

const anchor={rows:[{effectiveDate:'2023-07-27',value:{lower:5.25,upper:5.5},source:'Federal Reserve FOMC'}],version:'sample-v1'};
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}

test('private restoration waits for existing public anchor and uses one stable retry identity',async()=>{
 const gate=createPublicPolicyRead(),job=deferred();
 let finished=false;
 gate.track(job.promise.then(()=>gate.replace(anchor)));
 const read=gate.ready().then(item=>{finished=true;return item;});
 await Promise.resolve();assert.equal(finished,false);
 job.resolve();assert.equal(await read,anchor);
 assert.equal(gate.replace(structuredClone(anchor)),anchor);
 const changed=structuredClone(anchor);changed.version='sample-v2';
 assert.equal(gate.replace(changed),changed);
 assert.notEqual(await gate.ready(),anchor);
});

test('cancelled waiting restore and superseding public refresh cannot use the old anchor',async()=>{
 const gate=createPublicPolicyRead(),old=deferred(),next=deferred();
 gate.track(old.promise);
 let cancelled=false;
 const read=gate.ready(()=>!cancelled);
 gate.track(next.promise.then(()=>gate.replace(anchor)));
 old.resolve();cancelled=true;
 assert.equal(await read,null);
 next.resolve();
 assert.equal(await gate.ready(),anchor);
});

test('waiting restore follows newer pending refresh before reading the anchor',async()=>{
 const gate=createPublicPolicyRead(),old=deferred(),next=deferred();
 gate.track(old.promise);
 let finished=false;
 const read=gate.ready().then(item=>{finished=true;return item;});
 gate.track(next.promise.then(()=>gate.replace(anchor)));
 old.resolve();await old.promise;await Promise.resolve();
 assert.equal(finished,false);
 next.resolve();assert.equal(await read,anchor);
});
