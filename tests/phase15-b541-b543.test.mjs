import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,readdir,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PENDING_ARCHIVE,preservePendingArchive} from '../scripts/phase15-pending-archive.mjs';
import {listReviewArchive,extractReviewArchive} from '../scripts/prepare-phase15-review-archive.mjs';
async function privateDir(t){const p=await mkdtemp(join(tmpdir(),'p15-extract-test-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
test('explicit archive list contains metadata only; extraction returns exact selected private bytes in new folder',async t=>{
 const prior=await privateDir(t),current=await privateDir(t),output=await privateDir(t);
 const body=' { "private": "fixture", "stored": false }\n';
 await writeFile(join(prior,'finra-pending.json'),body,{mode:0o600});
 await writeFile(join(prior,'cdx-pending.json'),'[{"other":true}]',{mode:0o600});
 assert.equal((await preservePendingArchive([prior],current)).count,2);
 const archivePath=join(current,PENDING_ARCHIVE),before=await readFile(archivePath,'utf8');
 const listing=await listReviewArchive(current);assert.equal(listing.count,2);assert.doesNotMatch(JSON.stringify(listing),/fixture|other/);
 const selected=listing.records.find(r=>r.feed==='finra');
 const r=await extractReviewArchive(current,selected.index,output);
 assert.equal(await readFile(join(r.directory,r.name),'utf8'),body);
 assert.equal((await lstat(join(r.directory,r.name))).mode&0o077,0);
 assert.equal(await readFile(archivePath,'utf8'),before);
 const second=await extractReviewArchive(current,selected.index,output);assert.notEqual(r.directory,second.directory);
 assert.equal(r.stored,false);assert.equal(r.formalOutcome,null);
});
test('missing, tampered or invalid selected archive is never extracted',async t=>{
 const p=await privateDir(t),out=await privateDir(t);
 assert.equal((await listReviewArchive(p)).status,'archive-not-retained');
 await assert.rejects(extractReviewArchive(p,0,out));
 await writeFile(join(p,'finra-pending.json'),'{"test":true}',{mode:0o600});
 await preservePendingArchive([],p);
 await assert.rejects(extractReviewArchive(p,1,out));
 const path=join(p,PENDING_ARCHIVE),a=JSON.parse(await readFile(path,'utf8'));a.records[0].body='{"changed":true}';
 await writeFile(path,JSON.stringify(a));await assert.rejects(listReviewArchive(p));await assert.rejects(extractReviewArchive(p,0,out));
 assert.deepEqual(await readdir(out),[]);
});
test('archive capacity is separately diagnosed without discarding originals or exposing raw payloads',async t=>{
 const {createHash}=await import('node:crypto');
 const {inspectPendingArchive}=await import('../scripts/phase15-pending-archive.mjs');
 const prior=await privateDir(t),current=await privateDir(t);
 const records=Array.from({length:512},(_,i)=>{
  const body=JSON.stringify({privateValue:'fixture-'+i});
  return {feed:'finra',body,sha:createHash('sha256').update(body).digest('hex')};
 });
 const original=JSON.stringify({format:'P15_PENDING_ARCHIVE_1',records,stored:false,formalOutcome:null});
 await writeFile(join(prior,PENDING_ARCHIVE),original,{mode:0o600});
 await writeFile(join(current,'finra-pending.json'),'{"privateValue":"one-more"}',{mode:0o600});
 assert.equal((await inspectPendingArchive([prior])).count,512);
 const expected={status:'pending-archive-review-required',count:0,stored:false,formalOutcome:null,reason:'archive-record-limit'};
 assert.deepEqual(await inspectPendingArchive([prior,current]),expected);
 assert.deepEqual(await preservePendingArchive([prior],current),expected);
 assert.equal(await readFile(join(prior,PENDING_ARCHIVE),'utf8'),original);
 await assert.rejects(lstat(join(current,PENDING_ARCHIVE)),{code:'ENOENT'});
 assert.equal(await readFile(join(current,'finra-pending.json'),'utf8'),'{"privateValue":"one-more"}');
});
