import test from 'node:test';import assert from 'node:assert/strict';import {saveDraft} from '../src/analysis/knowledge-drafts.mjs';import {exportBackup,restoreBackup,MAX_BACKUP_BYTES} from '../src/analysis/knowledge-backup.mjs';
const now='2026-12-10T01:00:00.000Z',d={kind:'idea',topic:'market',tickers:['NDX'],title:'연구',body:'원문',sourceUrl:'',author:'',publishedDate:'',observedDate:'',expiresDate:'',evidence:'근거',counterargument:'반론'};
function fixture(){let r=saveDraft([],d,{id:'one',now});r=saveDraft(r,{...d,title:'수정'},{id:'one',now,revisionOf:'one'});return saveDraft(r,{...d,kind:'ai_response'},{id:'two',now,related:{id:'one',version:1,requestId:'r1'}});}
const opts={consent:true};
test('local backup roundtrip preserves versions and original links',()=>{const r=fixture(),raw=exportBackup(r,opts);assert.deepEqual(restoreBackup(raw,[],opts),r);});
test('explicit confirmation and empty destination required',()=>{const r=fixture(),raw=exportBackup(r,opts);assert.throws(()=>exportBackup(r));assert.throws(()=>restoreBackup(raw,[]));assert.throws(()=>restoreBackup(raw,r,opts));});
test('privilege escalation, orphan references and changed versions rejected atomically',()=>{const r=fixture(),raw=exportBackup(r,opts);for(const change of [p=>p.records[0].visibility='public',p=>p.records[0].modelEligible=true,p=>p.records[1].version=3,p=>p.records[2].related.version=99,p=>p.records[0].reviewStatus='verified',p=>p.records.reverse()]){const p=JSON.parse(raw);change(p);assert.throws(()=>restoreBackup(JSON.stringify(p),[],opts));}assert.equal(r.length,3);});
test('bounded format and size',()=>{assert.throws(()=>restoreBackup(' '.repeat(MAX_BACKUP_BYTES+1),[],opts));assert.throws(()=>restoreBackup('{"format":"wrong","records":[]}',[],opts));});

test('restore rejects a backdated response that refers to a later original',()=>{
 const p=JSON.parse(exportBackup(fixture(),opts));p.records[2].createdAt='2026-12-09T01:00:00.000Z';
 assert.throws(()=>restoreBackup(JSON.stringify(p),[],opts),/관련 자료/);
});
