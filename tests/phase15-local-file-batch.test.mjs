import test from 'node:test';import assert from 'node:assert/strict';
import {LOCAL_FILE_PLAN} from '../src/market/phase15-local-file-plan.mjs';
import {createLocalFileBatch,LOCAL_BATCH_GROUPS,LOCAL_BATCH_LIMITS} from '../src/market/phase15-local-file-batch.mjs';
import {drawLocalFileBatch} from '../src/ui/phase15-local-file-batch-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const fakeReaders=()=>{
 const calls=[],clears=[],readers=Object.fromEntries(Object.keys(LOCAL_BATCH_GROUPS).map(k=>[k,{open:async(...a)=>{calls.push([k,a.map(f=>f?.name)]);},status:()=> 'ready',clear:()=>clears.push(k)}]));
 return {calls,clears,readers};
};
const file=(name,data)=>{const b=new Blob([data]);return {name,size:b.size,arrayBuffer:()=>b.arrayBuffer(),text:()=>b.text()};};
test('B171 browser manifest maps every current file exactly once',()=>{
 const names=Object.values(LOCAL_BATCH_GROUPS).flat();assert.equal(names.length,42);assert.equal(new Set(names).size,42);
 assert.deepEqual(names.sort(),LOCAL_FILE_PLAN.map(r=>r.name).sort());assert.equal(Object.keys(LOCAL_BATCH_GROUPS).length,38);
 assert.deepEqual(LOCAL_BATCH_GROUPS.cnn,['FearGreedFlow_daily_20261229_postclose.csv','FearGreedFlow_daily_20261228.csv','CNN_FearGreed_Darthh_archive_20260814.csv']);
});
test('B161 unrelated file with nonreceipt size not read; exact filename mismatched size/hash not routed',async()=>{
 const {readers,calls}=fakeReaders(),b=createLocalFileBatch({readers});let read=0;
 const spec=LOCAL_FILE_PLAN.find(s=>s.sha);
 await b.open([{name:'personal-unrelated.txt',size:1,arrayBuffer:async()=>{read++;throw Error('must not read');}},file(spec.name,'bad')]);
 assert.equal(read,0);assert.equal(calls.length,0);assert.equal(b.view().unknownCount,1);assert.equal(b.view().files.find(x=>x.name===spec.name).state,'size-mismatch');
 await b.open([file(spec.name,new Uint8Array(spec.bytes))]);assert.equal(calls.length,0);assert.equal(b.view().files.find(x=>x.name===spec.name).state,'hash-mismatch');
 assert.ok(!JSON.stringify(b.view()).includes('personal-unrelated'));
});
test('B161 VIX only paired, duplicate name rejected; pair never described as fixed receipt',async()=>{
 const {readers,calls}=fakeReaders(),b=createLocalFileBatch({readers});const a=file('VIX_History.csv','a'),f=file('VIXCLS.csv','b');
 await b.open([a]);assert.equal(b.view().files.find(x=>x.name===a.name).state,'pair-required');assert.equal(calls.length,0);
 await b.open([a,a,f]);assert.equal(b.view().files.find(x=>x.name===a.name).state,'ambiguous-pair');assert.equal(calls.length,0);
 await b.open([f,a]);assert.deepEqual(calls,[['vix',[a.name,f.name]]]);assert.equal(b.view().openedFiles,2);assert.equal(b.view().openedGroups,1);
 assert.ok(b.view().files.filter(x=>x.ids.includes('vix')).every(x=>x.state==='pair-opened'));
});
test('B161 reader refusal, cancellation during route and clear all cannot allow later routing',async()=>{
 let finish;const {readers,calls,clears}=fakeReaders();readers.vix.open=()=>new Promise(r=>finish=r);const b=createLocalFileBatch({readers});
 const a=file('VIX_History.csv','a'),f=file('VIXCLS.csv','b');const open=b.open([a,f]);while(!finish)await Promise.resolve();b.clear();finish();await open;assert.equal(b.view().status,'idle');assert.equal(clears.length,38);assert.equal(calls.length,0);
 readers.vix.open=async()=>{};readers.vix.status=()=> 'error';await b.open([a,f]);assert.equal(b.view().openedFiles,0);assert.ok(b.view().files.filter(x=>x.ids.includes('vix')).every(x=>x.state==='reader-rejected'));
});
test('B161 batch status contains only receipt names and dispositions; separate official acceptance',async()=>{
 const {readers}=fakeReaders(),b=createLocalFileBatch({readers});await b.open([file('VIX_History.csv','secret')]);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};try{const root=new Node('div');drawLocalFileBatch(root,b.view());assert.match(root.textContent,/공식 수용\/온라인 갱신 아님/);assert.match(root.textContent,/두 파일 필요/);assert.equal(descendants(root).filter(n=>n.tag==='li').length,42);assert.doesNotMatch(root.textContent,/secret/);}finally{globalThis.document=old;}
});
test('B161 selected bytes are immutable snapshots; cancel during a receipt read cannot reopen any data',async()=>{
 const {readers,calls}=fakeReaders();let finish,reads=0;
 const b=createLocalFileBatch({readers}),r=LOCAL_FILE_PLAN.find(x=>x.sha);
 const run=b.open([{name:r.name,size:r.bytes,arrayBuffer:()=>new Promise(res=>{finish=res;})}]);
 b.clear();finish(new ArrayBuffer(r.bytes));await run;assert.equal(b.view().status,'idle');assert.equal(calls.length,0);
 const orig=(name,data)=>{const f=file(name,data);return {...f,arrayBuffer:()=>{reads++;return f.arrayBuffer();},text:()=>{throw Error('must use snapshot');}};};
 readers.vix.open=async(a,f)=>{assert.equal(await a.text(),'first');assert.equal(await f.text(),'second');};
 await b.open([orig('VIX_History.csv','first'),orig('VIXCLS.csv','second')]);assert.equal(reads,2);assert.equal(b.view().openedFiles,2);
});

test('B164 alternate fresh FRED editions require opt-in; never route new NQ or saved receipt; formats still checked by real reader',async()=>{
 const {createFredLocalReader}=await import('../src/market/phase15-fred-local-history.mjs');
 const {readers,calls}=fakeReaders(),rd=createFredLocalReader('dow',{now:()=>new Date('2026-12-28T12:00:00Z')});readers.dow={open:rd.open,clear:rd.clear,status:()=>rd.view('1m').status};
 const b=createLocalFileBatch({readers}),data='observation_date,DJIA\n2026-12-21,100\n2026-12-22,101\n',valid=file('DJIA.csv',data);
 await b.open([valid]);assert.equal(b.view().files.find(f=>f.name===valid.name).state,'size-mismatch');assert.equal(rd.view('1m').status,'idle');
 await b.open([valid,file('Yahoo_NQ_daily_20261224.csv','fake'),file('TrendForce_enterprise_SSD_postquarter_20261229.json','fake')],{allowNewEditions:true});
 assert.equal(b.view().files.find(f=>f.name===valid.name).state,'new-edition-opened');assert.equal(b.view().openedFiles,1);assert.equal(rd.view('1m').summary.verified,false);
 assert.equal(rd.nativeHistory()[0].proof,'unverified');assert.equal(calls.length,0);
 await b.open([file('DJIA.csv','bad')],{allowNewEditions:true});assert.equal(b.view().files.find(f=>f.name===valid.name).state,'reader-rejected');assert.equal(rd.view('1m').status,'error');
});
test('B164 newer duplicate named files fail closed, Nasdaq needs true pair, arbitrary names not opened',async()=>{
 const {readers,calls}=fakeReaders(),b=createLocalFileBatch({readers});let unread=0;
 await b.open([file('DJIA.csv','a'),file('DJIA.csv','b'),file('NASDAQCOM.csv','x'),{name:'private-unrelated.csv',size:3,arrayBuffer:async()=>{unread++;return new ArrayBuffer(3);}}],{allowNewEditions:true});
 assert.equal(b.view().files.find(f=>f.name==='DJIA.csv').state,'ambiguous-pair');assert.equal(b.view().files.find(f=>f.name==='NASDAQCOM.csv').state,'nasdaq-pair-required');assert.equal(unread,0);assert.equal(calls.length,0);
});

test('B191 full manifest selection with bounded extra downloads opens permitted pair and refuses excess before reads',async()=>{
 const {readers,calls}=fakeReaders(),b=createLocalFileBatch({readers});let reads=0;
 const irrelevant=Array.from({length:LOCAL_BATCH_LIMITS.maxCount-2},(_,i)=>({name:'extra-'+i,size:1,arrayBuffer:async()=>{reads++;throw Error('must not read');}}));
 const pair=[file('VIX_History.csv','a'),file('VIXCLS.csv','b')];
 assert.ok(LOCAL_BATCH_LIMITS.maxCount>LOCAL_FILE_PLAN.length);
 await b.open([...irrelevant,...pair]);
 assert.equal(b.view().status,'complete');assert.equal(b.view().openedFiles,2);assert.equal(b.view().openedGroups,1);assert.equal(reads,0);assert.equal(b.view().unknownCount,irrelevant.length);
 await b.open([...irrelevant,...pair,irrelevant[0]]);
 assert.equal(b.view().status,'error');assert.match(b.view().message,new RegExp('1~'+LOCAL_BATCH_LIMITS.maxCount));assert.equal(reads,0);assert.equal(calls.length,1);
 await b.open([{name:'too-big',size:LOCAL_BATCH_LIMITS.maxFile+1,arrayBuffer:async()=>{reads++;}}]);assert.equal(b.view().status,'error');assert.equal(reads,0);
 const huge={name:'bounded',size:LOCAL_BATCH_LIMITS.maxFile,arrayBuffer:async()=>{reads++;}};
 await b.open(Array.from({length:Math.floor(LOCAL_BATCH_LIMITS.maxBytes/huge.size)+1},()=>huge));assert.equal(b.view().status,'error');assert.equal(reads,0);
});

test('B193 missing temporary and VIX files distinguished; older CNN editions not counted as failures',async()=>{
 const {describeLocalFileBatch}=await import('../src/ui/phase15-local-file-batch-ui.mjs');
 const actual=LOCAL_FILE_PLAN.map(f=>({...f,state:f.storage==='library-saved'?(f.name==='CNN_FearGreed_Darthh_archive_20260814.csv'||f.name==='FearGreedFlow_daily_20261228.csv'?'alternate-not-opened':'exact-opened'):'not-selected'}));
 const s=describeLocalFileBatch({files:actual,selectedCount:31,openedFiles:29,openedGroups:29});
 assert.deepEqual([s.alternates,s.missing,s.missingTemporary,s.missingExisting,s.missingSaved,s.affected,s.totalAffected],[2,11,9,2,0,15,17]);
 assert.ok(s.rows.filter(r=>r.storage==='prior-temporary-read').every(r=>r.label.includes('별도 직접 확보')));
 assert.ok(s.rows.filter(r=>r.storage==='existing-user-file').every(r=>r.label.includes('두 CSV 필요')));
 assert.ok(s.rows.filter(r=>r.state==='alternate-not-opened').every(r=>r.label.includes('오류 아님')));
 const vix=actual.map(r=>r.storage==='existing-user-file'?{...r,state:'pair-opened'}:r);
 const v=describeLocalFileBatch({files:vix,selectedCount:33,openedFiles:31,openedGroups:30});
 assert.deepEqual([v.alternates,v.missing,v.missingTemporary,v.missingExisting,v.affected,v.totalAffected],[2,9,9,0,16,17]);
});

test('B194 both verified FRED editions remain registered; wrong bytes of new size are not opened as an exact receipt',async()=>{
 const {exactFileReceipts}=await import('../src/market/phase15-local-file-plan.mjs');
 const {FRED_LOCAL_SOURCES}=await import('../src/market/phase15-fred-local-history.mjs');
 const {readers,calls}=fakeReaders(),batch=createLocalFileBatch({readers});
 for(const [id,name] of [['dow','DJIA.csv'],['hy_spread','BAMLH0A0HYM2.csv']]){
  const spec=LOCAL_FILE_PLAN.find(s=>s.name===name),rec=FRED_LOCAL_SOURCES[id];
  assert.deepEqual(exactFileReceipts(spec),[rec.receipt,...rec.additionalReceipts].map(({sha,bytes})=>({sha,bytes})));
  assert.equal(rec.additionalReceipts.length,1);assert.equal(rec.additionalReceipts[0].batch,'B194');
  await batch.open([file(name,new Uint8Array(rec.additionalReceipts[0].bytes))]);
  assert.equal(batch.view().files.find(x=>x.name===name).state,'hash-mismatch');
 }
 assert.equal(calls.length,0);
});
