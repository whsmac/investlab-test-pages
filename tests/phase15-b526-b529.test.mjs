import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,symlink,readdir,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writePrivatePendingCandidate} from '../scripts/phase15-private-pending.mjs';
async function inDir(fn){const dir=await mkdtemp(join(tmpdir(),'p15-pending-'));try{await fn(dir);}finally{await rm(dir,{recursive:true,force:true});}}
test('complete pending candidate publishes once, existing content is preserved',()=>inDir(async dir=>{
 const payload={estimated:true,rows:[{value:0}]};
 await writePrivatePendingCandidate(dir,'cdx-note',payload);
 const path=join(dir,'cdx-note-pending.json');
 assert.deepEqual(JSON.parse(await readFile(path,'utf8')),payload);
 assert.equal((await stat(path)).mode&0o077,0);
 await assert.rejects(writePrivatePendingCandidate(dir,'cdx-note',{different:true}),{code:'EEXIST'});
 assert.deepEqual(JSON.parse(await readFile(path,'utf8')),payload);
 assert.deepEqual(await readdir(dir),['cdx-note-pending.json']);
}));
test('failed encoding or unauthorized candidate names leave no published partial',()=>inDir(async dir=>{
 await assert.rejects(writePrivatePendingCandidate(dir,'../other',{}));
 const circular={};circular.self=circular;
 await assert.rejects(writePrivatePendingCandidate(dir,'cdx',circular));
 assert.deepEqual(await readdir(dir),[]);
}));
test('pre-existing symlink is not followed or replaced',()=>inDir(async dir=>{
 const original=join(dir,'original.json');
 await writeFile(original,'original',{mode:0o600});
 await symlink(original,join(dir,'yvix-pending.json'));
 await assert.rejects(writePrivatePendingCandidate(dir,'yvix',[]),{code:'EEXIST'});
 assert.equal(await readFile(original,'utf8'),'original');
}));
test('independent review and final candidates retain their existing JSON format',()=>inDir(async dir=>{
 for(const feed of ['cdx','daily','yvix','finra','memory-spot','fng-source']){
  const candidate=feed==='daily'?{batches:[1]}:[{feed}];
  await writePrivatePendingCandidate(dir,feed,candidate);
  assert.deepEqual(JSON.parse(await readFile(join(dir,feed+'-pending.json'),'utf8')),candidate);
 }
}));
