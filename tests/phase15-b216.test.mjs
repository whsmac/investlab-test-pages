import test from 'node:test';
import assert from 'node:assert/strict';
import {seenEnvelope,seenQuery} from '../scripts/phase15-account-collect.mjs';
import {execFileSync} from 'node:child_process';
const key='p15obs_yvix_20261229_'+'a'.repeat(24);
const empty={schemaVersion:1,ownerCount:1,candidateCount:0,keyCount:0,keys:[]};
const good={...empty,candidateCount:1,keyCount:1,keys:[key]};
test('read-only checkpoint aggregates keys and counts inside the same guarded query',()=>{
 const sql=seenQuery(true);
 assert.match(sql,/select count\(\*\) from owner_row/);
 assert.match(sql,/select count\(\*\) from candidate_rows/);
 assert.match(sql,/jsonb_agg\(document_key order by document_key\)/);
 assert.match(sql,/revision=1 and /);
 assert.match(sql,/phase15_history_b197_/);
 assert.doesNotMatch(sql,/insert into|delete from|update public/i);
 assert.match(seenQuery(false),/select document_key from valid_rows order by document_key/);
 const p=new URL('../scripts/phase15-account-collect.mjs',import.meta.url);
 assert.equal(execFileSync(process.execPath,[p.pathname,'--seen-envelope-query'],{encoding:'utf8'}).trim(),sql);
});
test('an explicitly verified empty result is not an absent or failed checkpoint',()=>{
 assert.deepEqual(seenEnvelope(empty),[]);
 assert.deepEqual(seenEnvelope(good),[key]);
 for(const bad of [[],null,{}, {...empty,ownerCount:0},{...empty,ownerCount:2},{...empty,ownerCount:'1'}]){
  assert.throws(()=>seenEnvelope(bad),/invalid-seen-envelope/);
 }
});
test('partial, malformed, wrong revision/format count and duplicate keys fail closed',()=>{
 for(const bad of [
   {...good,candidateCount:2},{...good,keyCount:2},{...good,keys:[]},
   {...good,keys:[{document_key:key}]},{...good,keys:[key,key],keyCount:2,candidateCount:2}
 ])assert.throws(()=>seenEnvelope(bad),/invalid-seen-envelope/);
 assert.throws(()=>seenEnvelope({...good,keys:['wrong-key']}),/invalid-checkpoint/);
});
