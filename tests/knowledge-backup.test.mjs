import test from 'node:test';import assert from 'node:assert/strict';import {saveDraft} from '../src/analysis/knowledge-drafts.mjs';import {exportBackup,restoreBackup,MAX_BACKUP_BYTES,exportQuickRecovery,restoreQuickRecovery,exportQuickRecoveryWithMetadata,restoreQuickRecoveryWithMetadata,MAX_QUICK_RECOVERY_BYTES,exportDetailRecovery,restoreDetailRecovery,MAX_DETAIL_RECOVERY_BYTES} from '../src/analysis/knowledge-backup.mjs';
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

test('unfinished quick entry file preserves exact text, explicit consent, empty editor, no automatic registration',()=>{
 const body='  합성 질문\nAI 답변 및 추가 질문\n ';const raw=exportQuickRecovery(body,opts);
 assert.equal(restoreQuickRecovery(raw,'',opts),body);assert.throws(()=>exportQuickRecovery(body));assert.throws(()=>restoreQuickRecovery(raw,'',{}));assert.throws(()=>restoreQuickRecovery(raw,'기존 입력',opts));assert.throws(()=>restoreQuickRecovery(raw,' ',opts));
 for(const x of [{...JSON.parse(raw),visibility:'public'},{...JSON.parse(raw),body:' '.repeat(5)},{...JSON.parse(raw),body:'x'.repeat(5001)},{...JSON.parse(raw),format:'other'}])assert.throws(()=>restoreQuickRecovery(JSON.stringify(x),'',opts));
 assert.throws(()=>restoreQuickRecovery(' '.repeat(MAX_QUICK_RECOVERY_BYTES+1),'',opts));
});

test('portable quick entry preserves explicit source and route, accepts old body-only file and rejects unbound metadata',()=>{
 const body='  합성 연구\nhttps://youtu.be/abcdefghijk\nhttps://example.org/report  ',sourceUrl='https://www.youtube.com/watch?v=abcdefghijk',route='유튜브';
 const raw=exportQuickRecoveryWithMetadata(body,{...opts,sourceUrl,route});
 assert.deepEqual(restoreQuickRecoveryWithMetadata(raw,'',opts),{body,sourceUrl,route});
 assert.deepEqual(restoreQuickRecoveryWithMetadata(exportQuickRecovery(body,opts),'',opts),{body,sourceUrl:'',route:''});
 assert.equal(exportQuickRecoveryWithMetadata(body,opts),exportQuickRecovery(body,opts));
 for(const patch of [{sourceUrl:'https://unrelated.example.org/'},{sourceUrl:'https://localhost/'},{sourceUrl:'https://youtu.be/abcdefghijk'},{route:'미지원 수집경로'},{body:'링크 없음'},{visibility:'public'},{related:{id:'x'}},{modelEligible:true}]){
  assert.throws(()=>restoreQuickRecoveryWithMetadata(JSON.stringify({...JSON.parse(raw),...patch}),'',opts));
 }
 assert.throws(()=>restoreQuickRecoveryWithMetadata(raw,'기존',opts));
 assert.throws(()=>restoreQuickRecoveryWithMetadata(raw,'',{}));
 assert.throws(()=>exportQuickRecoveryWithMetadata(body,{sourceUrl,route}));
 assert.throws(()=>exportQuickRecoveryWithMetadata(body,{...opts,sourceUrl:'https://example.net/'}));
});
test('unfinished detailed form preserves partial fields without registering or importing revision identity',()=>{const draft={...d,title:'',body:'  작성 중\\n ',sourceUrl:'https://',publishedDate:'2024-02-29',tickers:['SPX','NDX']};const raw=exportDetailRecovery(draft,opts);assert.deepEqual(restoreDetailRecovery(raw,{...opts,empty:true}),draft);assert.throws(()=>exportDetailRecovery(draft));assert.throws(()=>restoreDetailRecovery(raw,opts));assert.throws(()=>restoreDetailRecovery(raw,{empty:true}));for(const patch of [{id:'old'},{visibility:'public'},{modelEligible:true},{tickers:['NDX','NDX']},{publishedDate:'2024-02-30'},{body:'x'.repeat(5001)}])assert.throws(()=>restoreDetailRecovery(JSON.stringify({...JSON.parse(raw),draft:{...draft,...patch}}),{...opts,empty:true}));assert.throws(()=>restoreDetailRecovery(' '.repeat(MAX_DETAIL_RECOVERY_BYTES+1),{...opts,empty:true}));});

import {readQuickSession,writeQuickSession,discardQuickSession,QUICK_SESSION_TTL_MS} from '../src/analysis/quick-session-draft.mjs';
function tabStorage(){
 const items=new Map();
 return {items,getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
}
const scope='/investlab-test-pages/knowledge-center.html',other='/investlab-test-pages/model-review.html',stamp=100000000;
const saveOptions={consent:true,now:stamp};
test('tab draft opt-in keeps only one exact standalone body per page and does not alter unrelated storage',()=>{
 const storage=tabStorage();storage.setItem('other','unchanged');
 assert.equal(writeQuickSession(storage,scope,'합성 본문').status,'not-consented');
 assert.deepEqual(readQuickSession(storage,scope,stamp),{status:'empty'});
 const body='  합성 본문\n한글  ';
 assert.equal(writeQuickSession(storage,scope,body,saveOptions).status,'saved');
 assert.deepEqual(readQuickSession(storage,scope,stamp),{status:'available',body});
 assert.deepEqual(readQuickSession(storage,other,stamp),{status:'empty'});
 assert.equal(writeQuickSession(storage,other,'다른 본문',saveOptions).status,'saved');
 assert.equal(discardQuickSession(storage,scope).status,'empty');
 assert.equal(readQuickSession(storage,other,stamp).body,'다른 본문');
 assert.equal(storage.getItem('other'),'unchanged');
});
test('expired, future, malformed, wrong-scope and extra-field tab drafts fail closed',()=>{
 const storage=tabStorage();
 const put=()=>{writeQuickSession(storage,scope,'원문',saveOptions);return [...storage.items.keys()][0];};
 let key=put();
 assert.equal(readQuickSession(storage,scope,stamp+QUICK_SESSION_TTL_MS-1).body,'원문');
 assert.equal(readQuickSession(storage,scope,stamp+QUICK_SESSION_TTL_MS).status,'expired');
 assert.equal(storage.items.size,0);
 key=put();assert.equal(readQuickSession(storage,scope,stamp-1).status,'invalid');
 for(const mutate of [()=>'{',raw=>JSON.stringify({...JSON.parse(raw),scope:other}),raw=>JSON.stringify({...JSON.parse(raw),visibility:'public'}),raw=>JSON.stringify({...JSON.parse(raw),raw:'{}'})]){
  key=put();storage.setItem(key,mutate(storage.getItem(key)));
  assert.equal(readQuickSession(storage,scope,stamp).status,'invalid');assert.equal(storage.items.size,0);
 }
});
test('invalid current text preserves last valid draft; empty editor erases it; storage failure is explicit',()=>{
 const storage=tabStorage();
 writeQuickSession(storage,scope,'이전 본문',saveOptions);
 for(const body of [' ','x'.repeat(5001)])assert.equal(writeQuickSession(storage,scope,body,saveOptions).status,'invalid');
 assert.equal(readQuickSession(storage,scope,stamp).body,'이전 본문');
 assert.equal(writeQuickSession(storage,scope,'',saveOptions).status,'empty');
 assert.equal(storage.items.size,0);
 const denied={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};
 assert.equal(writeQuickSession(denied,scope,'본문',saveOptions).status,'unavailable');
 assert.equal(readQuickSession(denied,scope,stamp).status,'unavailable');
 assert.equal(discardQuickSession(denied,scope).status,'unavailable');
 assert.equal(writeQuickSession(storage,scope+'?id=private','본문',saveOptions).status,'unavailable');
 assert.equal(storage.items.size,0);
});

import {readDetailSession,writeDetailSession,discardDetailSession} from '../src/analysis/detail-session-draft.mjs';
test('detail tab draft is opt-in, preserves incomplete exact fields and stays distinct from quick draft',()=>{
 const storage=tabStorage(),draft={...d,title:'  초안  ',body:'',sourceUrl:'https://',tickers:['NDX','SPX']};
 assert.equal(writeDetailSession(storage,scope,draft).status,'not-consented');
 assert.deepEqual(readDetailSession(storage,scope,stamp),{status:'empty'});
 writeQuickSession(storage,scope,'간편 초안',saveOptions);
 assert.equal(writeDetailSession(storage,scope,draft,saveOptions).status,'saved');
 assert.deepEqual(readDetailSession(storage,scope,stamp).draft,draft);
 assert.equal(readQuickSession(storage,scope,stamp).body,'간편 초안');
 assert.equal(writeDetailSession(storage,scope,{...draft,visibility:'public'},saveOptions).status,'invalid');
 assert.deepEqual(readDetailSession(storage,scope,stamp).draft,draft);
 assert.equal(writeDetailSession(storage,scope,null,saveOptions).status,'empty');
 assert.equal(readQuickSession(storage,scope,stamp).body,'간편 초안');
});
test('detail tab draft TTL and corrupt or future payload fail closed without deleting a quick draft',()=>{
 const storage=tabStorage();
 writeQuickSession(storage,scope,'간편',saveOptions);
 function put(){assert.equal(writeDetailSession(storage,scope,d,saveOptions).status,'saved');return [...storage.items.keys()].find(x=>x.includes('detail-session'));}
 let k=put();assert.equal(readDetailSession(storage,scope,stamp+QUICK_SESSION_TTL_MS-1).status,'available');
 assert.equal(readDetailSession(storage,scope,stamp+QUICK_SESSION_TTL_MS).status,'expired');
 k=put();assert.equal(readDetailSession(storage,scope,stamp-1).status,'invalid');
 for(const mutate of [()=>'{',s=>JSON.stringify({...JSON.parse(s),scope:other}),s=>JSON.stringify({...JSON.parse(s),modelEligible:true}),s=>JSON.stringify({...JSON.parse(s),raw:'{}'})]){
  k=put();storage.setItem(k,mutate(storage.getItem(k)));assert.equal(readDetailSession(storage,scope,stamp).status,'invalid');
 }
 assert.equal(readQuickSession(storage,scope,stamp).body,'간편');
 assert.equal(discardDetailSession(storage,scope).status,'empty');
 const denied={getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}};
 assert.equal(readDetailSession(denied,scope,stamp).status,'unavailable');
 assert.equal(writeDetailSession(denied,scope,d,saveOptions).status,'unavailable');
 assert.equal(discardDetailSession(denied,scope).status,'unavailable');
});
