import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_FEEDS,BOARD_RIGHTS,validBoardBrief,briefDigest,projectBoardBriefs,createBoardBriefReader} from '../src/market/phase15-fed-briefing.mjs';
import {prepareBoardBrief,briefHistorySQL} from '../scripts/prepare-phase15-fed-briefing.mjs';
import {FED_BRIEF_RECEIPTS} from '../src/market/phase15-fed-briefing-receipts.mjs';
const uid='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const p={format:'INVESTLAB_PHASE15_BOARD_BRIEF_V1',sectionId:'fed_briefing',scope:'private-descriptive-only',source:'Federal Reserve Board',rightsUrl:BOARD_RIGHTS,estimated:false,modelEligible:false,historicalPointInTimeEligible:false,firstAvailableVerified:false,category:'policy-speech',title:'Synthetic policy speech',sourceUrl:'https://www.federalreserve.gov/newsevents/speech/dummy20261201a.htm',releaseUrl:'https://www.federalreserve.gov/newsevents/speech/dummy20261201a.htm',feedUrl:BOARD_FEEDS.speech,publishedAt:'2026-12-01T12:00:00Z',asOf:'2026-12-01',collectedAt:'2026-12-02T12:00:00Z',opinion:'speaker-not-committee',summary:'합성 시험 원문 요약. 개별 발언자의 견해임.'};
const h={protected:true,owner_token:'a'.repeat(64),source_url:p.sourceUrl,keys:[]};
test('D07 source whitelist, date and speaker distinction; append-only guard, exact readback',async()=>{
 assert.equal(validBoardBrief(p),true);assert.equal(validBoardBrief({...p,opinion:'committee'}),false);assert.equal(validBoardBrief({...p,sourceUrl:'https://example.com/'}),false);
 assert.match(briefHistorySQL(p),/relforcerowsecurity/);assert.equal(prepareBoardBrief(p,{...h,keys:[['existing',1,'hash']]}).status,'existing-source-hold');
 const plan=prepareBoardBrief(p,h);assert.equal(plan.status,'new-content');assert.match(plan.insertSQL,/serializable/);assert.match(plan.verifySQL,/exact_matches/);assert.equal(plan.receipt.version,await briefDigest(p));
 const doc={user_id:uid,module:'research_reference',document_key:plan.receipt.key,revision:1,payload:{...p,version:plan.receipt.version}};
 const result=await projectBoardBriefs([doc],{ownerId:uid,manifest:[plan.receipt]});assert.equal(result[0].opinion,'speaker-not-committee');assert.equal(result[0].summary,p.summary);
 for(const invalid of [{...doc,user_id:other},{...doc,payload:{...doc.payload,summary:'다른 요약'}}])await assert.rejects(()=>projectBoardBriefs([invalid],{ownerId:uid,manifest:[plan.receipt]}));
});
test('D07 exact metadata only and real account access not implicit',async()=>{
 assert.equal(FED_BRIEF_RECEIPTS.filter(x=>x.collectedAt==='2026-12-27T06:41:16.857Z').length,2);assert.ok(FED_BRIEF_RECEIPTS.every(x=>!('summary' in x)&&!('owner' in x)));
 let calls=0;const r=createBoardBriefReader({getClient:()=>{calls++;throw Error('fixture');}});assert.equal(await r.open(),false);assert.equal(calls,0);assert.equal(await r.open({consent:true}),false);assert.equal(calls,1);assert.deepEqual(r.view().items,[]);
});

test('D07 briefing reuses already-restored private policy, labels partial and prior sample separately, no fetch',async()=>{
 const {renderBoardBriefing}=await import('../src/ui/phase15-fed-briefing-ui.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t)},configurable:true});
 try{
  const reader={view:()=>({status:'inactive',items:[],message:'fixture'})};
  const row={date:'2026-12-10',effectiveDate:'2026-12-10',value:{lower:3,upper:3.25},sourceUrl:'https://www.federalreserve.gov/monetarypolicy/openmarket.htm'};
  const item={private:true,binding:{route:'private-research-reference-existing'},rows:[row],archiveCoverage:{complete:true},effectiveCoverage:{complete:true},collectedAt:'2026-12-27T00:00:00Z'};
  const root=new Node('div');renderBoardBriefing(root,reader,item);
  assert.match(root.textContent,/본인 정책금리 보관본 재사용 · 효력일 2026-12-10/);
  assert.match(root.textContent,/마지막 복원 변경일 기준/);assert.match(root.textContent,/수집 2026-12-27/);
  assert.ok(descendants(root).some(n=>n.href===row.sourceUrl));assert.doesNotMatch(root.textContent,/기존 선별 FOMC 정책 표본/);
  root.replaceChildren();renderBoardBriefing(root,reader,{...item,archiveCoverage:{complete:false}});assert.match(root.textContent,/일부 복원/);
  root.replaceChildren();renderBoardBriefing(root,reader,{rows:[{...row,date:'2023-07-26',effectiveDate:'2023-07-27',value:{lower:5,upper:5.25}}]});
  assert.match(root.textContent,/기존 선별 FOMC 정책 표본 재사용 · 발표 2023-07-26/);assert.doesNotMatch(root.textContent,/본인 정책금리 보관본|2026-12-10/);
  root.replaceChildren();renderBoardBriefing(root,reader,null);assert.doesNotMatch(root.textContent,/목표금리 범위/);
 }finally{if(prior)Object.defineProperty(globalThis,'document',prior);else delete globalThis.document;}
});

test('existing SEP exact edition reuses the same authenticated query, stored medians only, invalid or missing SEP is isolated',async()=>{
 const {SEP_REUSE,SEP_METRICS,sepRowsHash,projectExistingSep}=await import('../src/market/phase15-sep-reuse.mjs');
 const {briefSourceHistorySQL}=await import('../scripts/prepare-phase15-fed-briefing.mjs');
 const rows=Object.keys(SEP_METRICS).flatMap((metric,n)=>['current','prior'].map((vintage,j)=>({metric,vintage,sourceLine:'synthetic',cells:Array.from({length:15},(_,i)=>metric==='core_pce'&&i%5===4?null:String(n+j+i/10))})));
 const m={...SEP_REUSE,rowsSha256:await sepRowsHash(rows)};
 const sepDoc={user_id:uid,module:'research_reference',document_key:m.key,revision:1,payload:{format:'INVESTLAB_OFFICIAL_SEP_TABLE1_V1',source:'Board of Governors of the Federal Reserve System, FOMC Summary of Economic Projections, Table 1',classification:'official-public-domain-source',unit:'percent',release:{releaseDate:m.releaseDate,publisherReleaseAt:m.publisherReleaseAt,observedFirstAvailableAt:null,sourceUrl:m.sourceUrl,pdfUrl:m.pdfUrl,pdfSha256:m.pdfSha256,pdfBytes:m.pdfBytes,priorLabel:m.priorLabel,rows}}};
 const result=await projectExistingSep(sepDoc,{ownerId:uid,manifest:m});
 assert.equal(result.rows.length,5);assert.deepEqual(result.rows[0].current,rows[0].cells.slice(0,5));assert.equal(result.rows[3].current[4],null);
 for(const edit of [d=>d.user_id=other,d=>d.payload.release.rows[0].cells[0]='9.9',d=>d.payload.release.sourceUrl='https://other.invalid',d=>d.payload.release.rows[0].vintage='prior',d=>d.payload.release.rows[6].cells[4]='2.0']){
  const d=structuredClone(sepDoc);edit(d);await assert.rejects(()=>projectExistingSep(d,{ownerId:uid,manifest:m}));
 }
 const sql=briefSourceHistorySQL({sourceUrl:m.releaseUrl});assert.ok([m.sourceUrl,m.pdfUrl,m.releaseUrl].every(x=>sql.includes(x)));assert.match(sql,/strpos\(d.payload::text,to_jsonb/);
 const plan=prepareBoardBrief(p,h),boardDoc={user_id:uid,module:'research_reference',document_key:plan.receipt.key,revision:1,payload:{...p,version:plan.receipt.version}};
 let docs=[boardDoc,sepDoc],calls=0,eq=[],cap=Infinity,status=200,authStatus=200;
 const client={auth:{getUser:async()=>({status:authStatus,data:{user:{id:uid}}})},from(table){assert.equal(table,'investlab_phase2_documents');let requested;const q={select:()=>q,eq(k,v){eq.push([k,v]);return q;},in(k,keys){assert.equal(k,'document_key');assert.ok(keys.every(x=>[plan.receipt.key,m.key].includes(x)));requested=keys;return q;},async limit(n){assert.equal(n,requested.length+1);calls++;return {status,data:docs.filter(x=>requested.includes(x.document_key)).slice(0,cap)};}};return q;}};
 const reader=createBoardBriefReader({getClient:()=>client,manifest:[plan.receipt],sepManifest:m});
 assert.equal(await reader.open(),false);assert.equal(calls,0);assert.equal(await reader.open({consent:true}),true);assert.equal(calls,1);assert.deepEqual(eq,[['user_id',uid],['module','research_reference']]);assert.deepEqual(reader.view().sep,result);
 const {renderBoardBriefing}=await import('../src/ui/phase15-fed-briefing-ui.mjs'),{Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t)},configurable:true});
 try{
  const root=new Node('div');renderBoardBriefing(root,reader,null);
  assert.match(root.textContent,/참가자 전망 중앙값/);assert.match(root.textContent,/실제 실적·위원회 결정 또는 InvestLab 예측 아님/);
  assert.equal(descendants(root).filter(n=>n.tag==='tr').length,6);assert.ok(descendants(root).some(n=>n.tag==='td'&&n.textContent==='—'));
  assert.ok(descendants(root).some(n=>n.href===m.sourceUrl));assert.match(root.textContent,/0 \/ 1/);
  reader.clear();root.replaceChildren();renderBoardBriefing(root,reader,null);assert.doesNotMatch(root.textContent,/참가자 전망 중앙값/);
 }finally{if(original)Object.defineProperty(globalThis,'document',original);else delete globalThis.document;}
 reader.clear();assert.equal(reader.view().sep,null);assert.deepEqual(reader.view().items,[]);
 docs=[boardDoc];assert.equal(await reader.open({consent:true}),true);assert.equal(reader.view().status,'partial');assert.equal(reader.view().sep,null);assert.equal(reader.view().items.length,1);assert.match(reader.view().sepStatus,/미복원/);
 docs=[sepDoc];assert.equal(await reader.open({consent:true}),true);assert.equal(reader.view().status,'partial');assert.deepEqual(reader.view().items,[]);assert.deepEqual(reader.view().sep,result);assert.deepEqual(reader.view().coverage,{expected:1,restored:0,sepRestored:true});
 docs=[{...boardDoc,payload:{...boardDoc.payload,summary:'합성 변경'}},sepDoc];assert.equal(await reader.open({consent:true}),true);assert.deepEqual(reader.view().sep,result);assert.equal(reader.view().items.length,0);
 docs=[boardDoc,{...sepDoc,user_id:other}];assert.equal(await reader.open({consent:true}),false);assert.equal(reader.view().sep,null);assert.deepEqual(reader.view().items,[]);assert.equal(reader.view().coverage,null);
 docs=[];assert.equal(await reader.open({consent:true}),false);assert.equal(reader.view().status,'inactive');
 docs=[boardDoc,sepDoc];cap=1;const before=calls;assert.equal(await reader.open({consent:true}),true);assert.equal(reader.view().status,'ready');assert.equal(calls-before,2);
 status=403;assert.equal(await reader.open({consent:true}),false);assert.equal(reader.view().sep,null);assert.deepEqual(reader.view().items,[]);
 status=200;authStatus=403;const denied=calls;assert.equal(await reader.open({consent:true}),false);assert.equal(calls,denied);
});

