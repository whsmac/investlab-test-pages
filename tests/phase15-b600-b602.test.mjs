import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {clearReviewCheckpointHandoffPrefix,clearReviewCheckpointHandoff,writeReviewCheckpointHandoff,planReviewCheckpointHandoffs} from '../scripts/phase15-review-checkpoint-handoff.mjs';

test('interrupted ordered cleanup keeps the remaining linked suffix recoverable',async t=>{
 const root=await mkdtemp(join(tmpdir(),'p15-ordered-cleanup-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const dirs=await Promise.all([0,1,2].map(i=>mkdtemp(join(root,'run'+i+'-'))));
 const states=[0,1,2,3].map(i=>({asOf:'2027-01-2'+i+'T00:00:00.000Z',items:{}}));
 for(let i=0;i<3;i++)await writeReviewCheckpointHandoff(dirs[i],states[i],states[i+1]);
 const options={now:new Date(states[3].asOf),validate:x=>x};
 const before=await planReviewCheckpointHandoffs(dirs,states[3],options);
 assert.equal(before.applied,3);
 const seen=[];
 const cleanup=await clearReviewCheckpointHandoffPrefix(before.markers,{remove:async d=>{
  seen.push(d);if(d===dirs[1])return false;
  return clearReviewCheckpointHandoff(d);
 }});
 assert.deepEqual(cleanup,{cleared:1,pending:2});
 assert.deepEqual(seen,dirs.slice(0,2));
 await assert.rejects(lstat(join(dirs[0],'review-checkpoint-handoff.json')),{code:'ENOENT'});
 for(const dir of dirs.slice(1))assert.ok((await lstat(join(dir,'review-checkpoint-handoff.json'))).isFile());
 const after=await planReviewCheckpointHandoffs(dirs,states[3],options);
 assert.equal(after.status,'handoff-already-applied');
 assert.equal(after.applied,2);assert.equal(after.ready,0);
 assert.deepEqual(await clearReviewCheckpointHandoffPrefix(after.markers),{cleared:2,pending:0});
 assert.equal((await planReviewCheckpointHandoffs(dirs,states[3],options)).status,'no-handoff');
});
test('thrown cleanup failure does not touch any later marker',async()=>{
 const calls=[];
 assert.deepEqual(await clearReviewCheckpointHandoffPrefix(['a','b','c'],{remove:async d=>{calls.push(d);throw Error('interrupted');}}),{cleared:0,pending:3});
 assert.deepEqual(calls,['a']);
});
