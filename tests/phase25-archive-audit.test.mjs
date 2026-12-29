import {test} from 'node:test';
import assert from 'node:assert/strict';
import {archiveAudit} from '../src/phase25/archive-audit.mjs';

test('cancelled and anonymous reads cannot start archive queries',async()=>{
 await assert.rejects(archiveAudit(null,()=>false),/중단/);
 const client={auth:{getUser:async()=>({data:{user:{id:'a',is_anonymous:true}}})}};
 await assert.rejects(archiveAudit(client,()=>true),/본인/);
});
test('reject session changes across archive readers',async()=>{
 let calls=0,queries=0;
 const client={auth:{getUser:async()=>({data:{user:{id:calls++?'b':'a'}}})},from(){queries++;}};
 await assert.rejects(archiveAudit(client,()=>true),/계정 변경/);
 assert.equal(queries,0);
});
test('denied reads do not expose rows or errors',async()=>{
 const client={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(table){
  assert.equal(table,'investlab_phase2_documents');
  throw Error('private details');
 }};
 const result=await archiveAudit(client,()=>true);
 assert.equal(result.groups,undefined);
 assert.equal(result.counts?.total??0,0);
 assert.doesNotMatch(JSON.stringify(result),/owner|private details/);
});

import {completeFileBatch} from '../src/phase25/archive-audit.mjs';
test('B238 checks selected and opened counts separately and excludes extra files',()=>{
 const valid={status:'complete',selectedCount:41,openedGroups:37,openedFiles:39,unknownCount:0,duplicateCount:0};
 assert.equal(completeFileBatch(valid),true);
 for(const patch of [{selectedCount:39},{selectedCount:42},{unknownCount:1},{duplicateCount:1},
  {openedGroups:36},{openedFiles:40},{status:'error'}])assert.equal(completeFileBatch({...valid,...patch}),false);
});
