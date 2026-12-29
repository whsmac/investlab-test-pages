import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readRetryResponses,writeRetryResponses} from '../scripts/phase15-retry-response.mjs';
import {guardedLoader,scheduledSourceGate} from '../scripts/phase15-source-gate.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
const retrievedAt='2026-12-29T23:00:00.000Z',now=new Date('2026-12-29T23:05:00.000Z');
const url=dailyUrl('yvix','2026-12-29','2026-12-28');
const report={feed:'yvix',start:'2026-12-28',end:'2026-12-29',latest:'2026-12-29',sourceUrl:url,retrievedAt,status:'checked',pending:null,conflicts:0};
const res={url,retrievedAt,body:Buffer.from('public-response-fixture')};
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-retry-test-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
test('validated window carries unchanged retrieval and bytes through retry; gate still applied',async t=>{
 const p=await dir(t),gate=scheduledSourceGate(undefined,{now,mode:'tracker'});
 let loads=0;
 const first=guardedLoader(gate,async()=>{loads++;return res;});
 await first(url,1000);
 assert.equal((await writeRetryResponses(p,[report],first.peek,{now})).count,1);
 const handoff=await readRetryResponses(p,{now});
 assert.equal(handoff.status,'ready');
 const shared=sharedResponseLoader(handoff.input,()=>{throw Error('unexpected-fetch');},now);
 const second=guardedLoader(gate,shared.load);
 assert.deepEqual(await second(url,1000),res);assert.equal(loads,1);
 assert.deepEqual(shared.report().reused,{tracker:1});
 const blocked=guardedLoader(scheduledSourceGate(undefined,{now,mode:'reviewed'}),shared.load);
 await assert.rejects(blocked(url,1000),/unreviewed-source/);
});
test('does not retain incomplete, conflict, stale or missing responses',async t=>{
 const p=await dir(t);
 const audit=[report,{...report,status:'peer-review'}];
 assert.equal((await writeRetryResponses(p,audit,async()=>res,{now})).count,0);
 assert.equal((await writeRetryResponses(p,[{...report,pending:'2026-12-29'}],async()=>res,{now})).count,0);
 assert.equal((await writeRetryResponses(p,[{...report,conflicts:1}],async()=>res,{now})).count,0);
 assert.equal((await writeRetryResponses(p,[report],async()=>null,{now})).count,0);
 assert.equal((await readRetryResponses(p,{now})).status,'not-retained');
});
test('scope, age, explicit phase-one intake, and tampering fail closed',async t=>{
 const p=await dir(t);
 await writeRetryResponses(p,[report],async()=>res,{now});
 assert.equal((await readRetryResponses(p,{now:new Date('2026-12-29T23:16:00.000Z')})).status,'expired-or-out-of-scope');
 assert.equal((await readRetryResponses(p,{now,explicit:true})).status,'explicit-shared-priority');
 const file=join(p,'retry-responses.json');const input=JSON.parse(await readFile(file,'utf8'));
 input.responses[0].bodyBase64=Buffer.from('changed').toString('base64');
 await writeFile(file,JSON.stringify(input));
 assert.equal((await readRetryResponses(p,{now})).status,'invalid-or-unreadable');
});
test('snapshot never triggers a download or changes the cached response',async()=>{
 let loads=0;const g=guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),async()=>{loads++;return res;});
 assert.equal(await g.peek(url),null);assert.equal(loads,0);
 await g(url,1000);const p=await g.peek(url);p.body.fill(0);
 assert.deepEqual(await g(url,1000),res);assert.equal(loads,1);
});
