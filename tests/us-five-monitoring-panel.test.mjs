import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fiveMonitorReadiness as view} from '../src/ui/us-five-monitoring-panel.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../docs/phase2/'+p,import.meta.url),'utf8'));
const plan=read('us-five-monitoring-requirements-20261220.json'),inventory=read('us-five-existing-inventory-844-20261220.json');
test('metadata-only five US source statuses; M2 archive dates not actual coverage',()=>{
 const a=view(plan,inventory);assert.equal(a.planValid,true);assert.equal(a.inventoryValid,true);assert.equal(a.rows.length,5);
 assert.match(a.rows[1].status,/직접 H.6 322개월 기술검토/);assert.match(a.rows[3].status,/동일 엑셀 2개 확인/);assert.match(a.rows[4].status,/최신 승인기록 확인 불가/);assert.match(a.rows[1].detail,/최근 3년 36개/);
 assert.match(a.rows[4].detail,/현물 순매수액이나 일별 거래가 아닙니다/);
 assert.ok(a.rows.every(r=>r.actualValue===null&&r.observedAsOf===null&&r.localRouteCount>0));
 assert.equal(a.actualRiskState,null);assert.equal(a.modelEligible,false);assert.equal(a.actualCollectionEnabled,false);
});
test('absent, malformed or altered metadata keeps data unavailable and hold intact',()=>{
 for(const i of [null,{}, {...inventory,m2:{...inventory.m2,actualValuesRead:true}},{...inventory,m2:{...inventory.m2,countInScope:1}},{...inventory,tff:{...inventory.tff,actualTimelineEligible:true}}]){
  const a=view(null,i);assert.equal(a.planValid,false);assert.equal(a.inventoryValid,false);assert.equal(a.rows.length,5);assert.ok(a.rows.every(x=>x.actualValue===null));assert.equal(a.recurringCollectionEnabled,false);assert.equal(a.morningReportEnabled,false);
 }
 const p=structuredClone(plan);p.requirements[0].developmentComplete=true;
 assert.equal(view(p,inventory).planValid,false);
});

test('845 independently checks consumed approval metadata, no new collection or model',()=>{
 const approval=read('us-five-one-time-approval-845-20261220.json'),a=view(plan,inventory,approval);assert.equal(a.approvalValid,true);assert.match(a.rows[1].detail,/발표 문서 36개/);assert.match(a.rows[4].status,/신규 4건 개인 확보/);assert.match(a.rows[4].detail,/B안: 13F 수집 제외/);assert.equal(a.actualCollectionEnabled,false);assert.equal(a.modelEligible,false);assert.ok(a.rows.every(r=>r.actualValue===null));const bad=structuredClone(approval);bad.futureCollectionAuthorized=true;assert.equal(view(plan,inventory,bad).approvalValid,false);assert.match(view(plan,inventory,bad).rows[4].status,/확인 불가/);
});

test('846 only CFTC institutional route and decision metadata; invalid direction keeps plan unverified',()=>{const a=view(plan,inventory);assert.equal(a.institutionDecisionValid,true);assert.equal(a.rows[4].localRouteCount,2);assert.match(a.rows[4].source,/CFTC TFF ES·NQ/);assert.doesNotMatch(a.rows[4].source,/13F/);const bad=structuredClone(plan);bad.institutionSourceDecision.excluded13F=false;assert.equal(view(bad,inventory).planValid,false);});

import {monitoringScope,tffReceiptText,m2ReceiptText} from '../src/ui/us-five-monitoring-panel.mjs';
const decision=read('hansuk-approval-1-5-20261221.json');
const receipt=read('private-release-tff-20261224.json');
const prior=read('us-five-one-time-approval-845-20261220.json');
test('five recurring scopes match the later decision without enabling collection, model or alerts',()=>{
 const d=decision.decisions.recurringCollection;
 assert.equal(monitoringScope.date,decision.date);
 assert.deepEqual(monitoringScope.sources,d.scope);
 assert.deepEqual([d.authorized,d.collect13F,d.rightsGateRequired,d.pointInTimeRequired,d.sourceTermsUnverifiedBlocks],[true,false,true,true,true]);
 const v=view(plan,inventory,prior,receipt);
 assert.equal(v.rows.length,5);
 for(const [i,pattern] of [/이용권/,/H.6 직접/,/오프라인/,/FINRA 이용조건/,/13F 제외/].entries())assert.match(v.rows[i].policy,pattern);
 assert.equal(v.rows.filter(r=>r.evidence).length,2);
 assert.match(v.rows[4].evidence,/2026-12-24.*12월 21일.*2행.*증감 8항목.*1건 일치.*미확인/);
 assert.equal(v.rows[4].actualValue,null);
 assert.equal(v.rows[4].observedAsOf,null);
 assert.equal(v.actualRiskState,null);
 assert.ok(!v.actualCollectionEnabled&&!v.recurringCollectionEnabled&&!v.modelEligible&&!v.morningReportEnabled);
});
test('TFF receipt cannot establish first availability, enable a model or display private data',()=>{
 for(const patch of [{checkedOn:'2026-12-23'},{report:'combined'},{category:'dealer'},{observationDate:'2026-12-22'},
  {publishedAt:'2026-12-24'},{verifiedAvailableAt:'2026-12-24'},{modelEligible:true},{historicalPointInTimeEligible:true},
  {counts:null},{counts:{...receipt.counts,exactMatches:0}},{counts:{...receipt.counts,verifiedChanges:7}}]){
  assert.equal(tffReceiptText({...receipt,...patch}),null);
  assert.match(view(plan,inventory,prior,{...receipt,...patch}).rows[4].evidence,/기록 확인 불가/);
 }
 assert.equal(tffReceiptText(null),null);
 assert.doesNotMatch(JSON.stringify(view(plan,inventory,prior,{...receipt,rows:['private-value']})),/private-value/);
});

test('3113 H.6 and TFF storage receipts are independent and never grant point-in-time use',()=>{
 const h6=read('research/board-h6-m2-release-20261222-verified-20261223.json');
 const v=view(plan,inventory,prior,receipt,{...h6,rows:['private-value']});
 assert.match(v.rows[1].evidence,/2026-12-22 발표본.*2026년 11월 17행.*1건 일치.*36건 변경 없음.*최초 이용 가능 시각 미확인/);
 assert.doesNotMatch(JSON.stringify(v),/private-value/);
 assert.equal(v.rows[1].actualValue,null);
 assert.equal(v.rows[1].observedAsOf,null);
 assert.equal(v.actualRiskState,null);
 assert.equal(v.modelEligible,false);
 assert.equal(view(plan,inventory,prior,null,h6).rows[1].evidence,v.rows[1].evidence);
 for(const patch of [{rowCount:16},{unit:'USD'},{measure:'M1'},{releaseDate:'2026-11-01'},
  {sourceUrl:'other'},{observationMonths:['2025-07','2026-12']},{publishedAt:undefined},
  {verifiedAvailableAt:'2026-12-22'},{priorDocumentsUnchanged:false},{priorReleasesChecked:35},
  {inserted:0},{exactMatches:0},{historicalPointInTimeEligible:true},{modelEligible:true}]){
  const changed={...h6,...patch};
  assert.equal(m2ReceiptText(changed),null);
  const rows=view(plan,inventory,prior,receipt,changed).rows;
  assert.match(rows[1].evidence,/기록 확인 불가/);
  assert.equal(rows[4].evidence,v.rows[4].evidence);
 }
 assert.equal(m2ReceiptText(null),null);
});

test('Muse 24 planned times are displayed only as dated schedule evidence; restricted sources remain held',()=>{
 const h6=read('research/board-h6-m2-release-20261222-verified-20261223.json');
 const v=view(plan,inventory,prior,receipt,h6);
 assert.match(v.rows[1].evidence,/예정 발표·가용 시각 2026-12-22 13:00 ET.*실측 아님.*최초 이용 가능 시각 미확인/);
 assert.match(v.rows[4].evidence,/예정 발표·가용 시각 2026-12-23 15:30 ET.*실측 아님.*최초 이용 가능 시각 미확인/);
 assert.match(v.rows[0].policy,/내부 사용 한정.*복제 제한.*수집·저장 보류/);
 assert.match(v.rows[3].policy,/자동 수집·DB 구축 금지.*Supabase 저장 보류/);
 assert.match(v.rows[2].policy,/개인 비상업 오프라인/);
 assert.ok(v.rows.every(x=>x.actualValue===null&&x.observedAsOf===null));
 assert.equal(v.modelEligible,false);assert.equal(v.actualCollectionEnabled,false);assert.equal(v.recurringCollectionEnabled,false);
 for(const [r,format] of [[h6,m2ReceiptText],[receipt,tffReceiptText]]){
  assert.equal(r.publishedAt,null);assert.equal(r.verifiedAvailableAt,null);
  assert.equal(r.historicalPointInTimeEligible,false);
  for(const patch of [{at:'2026-12-24T13:00:00-05:00'},{basis:'verified'},{timezone:'Asia/Seoul'},{evidence:'unknown'}]){
   const note=format({...r,scheduledAvailability:{...r.scheduledAvailability,...patch}});
   assert.match(note,/예정 시각 근거 확인 불가/);assert.doesNotMatch(note,/예정 발표·가용 시각/);
  }
  const old={...r};delete old.scheduledAvailability;assert.doesNotMatch(format(old),/예정 발표·가용 시각/);
 }
});

import {reviewStoredReleaseDisplay} from '../src/analysis/phase2-stored-release-display.mjs';
import {mountStoredReleaseDisplay,renderStoredReleaseDisplay} from '../src/ui/phase2-stored-release-display-panel.mjs';
import {storedReleaseFixture,storedReleaseCategoryFixture} from './fixtures/stored-release-display-fixture.mjs';
test('dated owner-consistent private release display separates latest values, missing prior, revision and position differences',async()=>{
 const docs=storedReleaseFixture(),m=await reviewStoredReleaseDisplay(docs);
 assert.equal(m.m2.rows.length,17);assert.equal(m.m2.rows[0].value,'101.0');assert.equal(m.m2.rows[0].priorValue,'100.0');assert.equal(m.m2.rows[0].comparison,'revised');
 assert.equal(m.m2.rows.at(-1).priorValue,null);assert.equal(m.m2.rows.at(-1).comparison,'new-to-stored-history');
 assert.equal(m.tff.rows.length,8);assert.deepEqual(m.tff.rows.map(r=>r.change),[2,2,-2,0,2,0,2,0]);
 assert.equal(m.ownerAuthenticated,false);assert.equal(m.firstAvailableVerified,false);assert.equal(m.modelEligible,false);
 assert.equal((await reviewStoredReleaseDisplay(docs.slice(0,2))).tff,null);
 assert.equal((await reviewStoredReleaseDisplay(docs.slice(2))).m2,null);
});
test('23-23 full 37-edition H.6 history keeps all archived months and each successive revision without substituting later values',async()=>{
 const docs=storedReleaseFixture().slice(0,2);
 const prior=docs[0].payload;
 prior.releases=Array.from({length:36},(_,i)=>{
  const releaseDate=new Date(Date.UTC(2023,11+i,24)).toISOString().slice(0,10);
  const rows=Array.from({length:17},(_,j)=>[new Date(Date.UTC(2023,11+i-17+j,1)).toISOString().slice(0,7),String(100+i)+'.0']);
  return {releaseDate,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+releaseDate.replaceAll('-','')+'/',publishedAt:null,verifiedAvailableAt:null,rows};
 });
 const result=await reviewStoredReleaseDisplay(docs.reverse()),m=result.m2;
 assert.equal(m.editions.length,37);assert.equal(m.monthHistories.length,53);
 assert.equal(m.editions[0].releaseDate,'2023-12-24');assert.equal(m.editions[36].releaseDate,'2026-12-22');
 const old=m.monthHistories.find(x=>x.month==='2022-07');assert.equal(old.entries.length,1);
 const month=m.monthHistories.find(x=>x.month==='2025-07');
 assert.equal(month.entries.at(-1).releaseDate,'2026-12-22');assert.equal(month.entries.at(-1).value,'101.0');
 assert.equal(month.entries.at(-2).value,'135.0');assert.equal(month.entries.at(-1).priorValue,'135.0');
 assert.equal(month.entries[0].comparison,'new-to-stored-history');
 assert.equal(m.editions[35].rows.find(r=>r.month==='2025-07').value,'135.0');
 assert.equal(result.firstAvailableVerified,false);assert.equal(result.modelEligible,false);
});
test('private display rejects wrong owners, missing required release, duplicate, unauthorized source, time promotion and changed TFF hash',async()=>{
 const fresh=storedReleaseFixture;
 for(const mutate of [
  d=>d[1].user_id='other',d=>d[1].revision=2,d=>d.splice(0,1),
  d=>d.push({...d[1],document_key:'board_h6_releases_duplicate'}),d=>d[1].payload.modelEligible=true,
  d=>d[2].payload.category='dealer',d=>d[3].payload.rows[0][3]++,d=>d[3].payload.publishedAt='2026-12-23T15:30:00-05:00',
  d=>d[3].payload.sourceProvider='FINRA',d=>d.splice(2,1),d=>d[1].payload.unit='USD'
 ]){const docs=fresh();mutate(docs);await assert.rejects(reviewStoredReleaseDisplay(docs));}
});
function fakeEl(tag){return {tag,textContent:'',children:[],dataset:{},append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes}}}
test('private display exact row texts are local and clear invalidates a pending file read',async()=>{
 const previous=globalThis.document;
 globalThis.document={createElement:fakeEl};
 try{
  const m=await reviewStoredReleaseDisplay(storedReleaseFixture()),root=fakeEl('div');
  renderStoredReleaseDisplay(root,m);
  const section=root.children[0],edition=section.children[2].children[0],month=section.children[3].children[0],history=section.children[4],rows=section.children[6];
  assert.deepEqual(rows.children[0].children.map(n=>n.textContent),['2025-07','이번 보관값: 101.0','직전 보관값: 100.0 (2026-11-24)','보관 이력 비교: 값 변경']);
  assert.equal(edition.value,'2026-12-22');
  month.value='2025-07';month.onchange();
  assert.deepEqual(history.children.slice(2).map(r=>r.children.map(n=>n.textContent)),[
   ['2026-11-24','보관값: 100.0','보관 이력 비교: 보관 이력에 처음 등장'],['2026-12-22','보관값: 101.0','보관 이력 비교: 값 변경']]);
  edition.value='2026-11-24';edition.onchange();
  assert.equal(month.value,'2025-07');assert.equal(history.children.length,3);
  assert.deepEqual(rows.children[1].children.map(n=>n.textContent),['2025-07','이번 보관값: 100.0','직전 보관값: 보관 이력 없음','보관 이력 비교: 보관 이력에 처음 등장']);
  assert.equal(month.children.some(n=>n.value==='2026-11'),false);
  edition.value='2026-12-22';edition.onchange();
  month.value='2025-06';month.onchange();
  assert.equal(rows.children.some(n=>n.dataset.m2Month==='2025-06'),false);
  assert.equal(history.children[2].dataset.m2HistoryRelease,'2026-11-24');
  assert.equal(history.children.length,3);
  assert.deepEqual(root.children[1].children[2].children.map(n=>n.textContent),['ES · 전체 미결제약정','직전 보관값: 100','이번 보관값: 102','차분: +2']);
  const nodes=Object.fromEntries(['Consent','File','Clear','Status','Result'].map(k=>['#storedRelease'+k,fakeEl(k)]));
  mountStoredReleaseDisplay({querySelector:k=>nodes[k]});
  const c=nodes['#storedReleaseConsent'],f=nodes['#storedReleaseFile'],out=nodes['#storedReleaseResult'];
  assert.equal(f.disabled,true); c.checked=true;c.onchange();
  let release;
  f.files=[{size:100,text:()=>new Promise(r=>{release=r})}];
  const pending=f.onchange();nodes['#storedReleaseClear'].onclick();release(JSON.stringify(storedReleaseFixture()));await pending;
  assert.equal(out.children.length,0);
  f.files=[{size:100,text:async()=>JSON.stringify(storedReleaseFixture())}];await f.onchange();assert.equal(out.children.length,2);
  c.checked=false;c.onchange();assert.equal(out.children.length,0);assert.equal(f.disabled,true);
  c.checked=true;c.onchange();
  f.files=[{size:100,text:async()=>'{broken'}];await f.onchange();assert.equal(out.children.length,0);assert.match(nodes['#storedReleaseStatus'].textContent,/표시할 수 없습니다/);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});

import {existingReleaseClient,readStoredReleaseDocuments,AUTH_STORAGE,CONFIG_STORAGE} from '../src/ui/phase2-stored-release-server-read.mjs';
const serverFixture=()=>storedReleaseFixture().map((d,i)=>({...d,document_key:['board_h6_releases_202312_202611','board_h6_releases_20261222_fixture','tff_release_20261216_fixture','tff_release_20261221_fixture'][i]}));
function serverStub({docs=serverFixture(),users=[{id:'synthetic-owner'},{id:'synthetic-owner'}],errorAt=-1,onQuery=()=>{}}={}){
 const calls=[];let auth=0,index=0;
 const client={auth:{getUser:async()=>({data:{user:users[Math.min(auth++,users.length-1)]},error:null})},from(table){
  calls.push(['from',table]);
  const q={select(value){calls.push(['select',value]);return q},eq(...args){calls.push(['eq',...args]);return q},like(...args){calls.push(['like',...args]);return q},async limit(n){calls.push(['limit',n]);const position=index++;onQuery(position);return {data:docs[position]===undefined?[]:Array.isArray(docs[position])?docs[position]:[docs[position]],error:position===errorAt?Error('denied'):null}}};
  return q;
 }};
 return {client,calls,authCalls:()=>auth};
}
test('authenticated private release reader only queries five bounded TEST owner-scoped keys, with optional supplement',async()=>{
 const stub=serverStub();let owner;
 const model=await readStoredReleaseDocuments(stub.client,{onOwner:id=>{owner=id;}});
 assert.equal(owner,'synthetic-owner');assert.equal(model.ownerAuthenticated,true);assert.equal(model.modelEligible,false);
 assert.equal(model.m2.rows.length,17);assert.equal(model.tff.rows.length,8);assert.equal(stub.authCalls(),2);
 assert.deepEqual(stub.calls.filter(c=>c[0]==='from'),Array(5).fill(['from','investlab_phase2_documents']));
 assert.deepEqual(stub.calls.filter(c=>c[0]==='eq'&&c[1]==='user_id'),Array(5).fill(['eq','user_id','synthetic-owner']));
 assert.deepEqual(stub.calls.filter(c=>c[0]==='eq'&&c[1]==='module'),Array(5).fill(['eq','module','research_reference']));
 assert.deepEqual(stub.calls.filter(c=>c[0]==='eq'&&c[1]==='document_key'),[['eq','document_key','board_h6_releases_202312_202611'],['eq','document_key','tff_categories_20261216_20261221']]);
 assert.deepEqual(stub.calls.filter(c=>c[0]==='like').map(c=>c[2]),['board_h6_releases_20261222_','tff_release_20261216_','tff_release_20261221_'].map(p=>p.replaceAll('_','\\_')+'%'));
 assert.deepEqual(stub.calls.filter(c=>c[0]==='limit'),Array(5).fill(['limit',2]));
});
test('server read is fail-closed on anonymous, denied, missing, duplicate, wrong owner/key and changed session',async()=>{
 for(const user of [null,{id:'synthetic-owner',is_anonymous:true}]){
  const stub=serverStub({users:[user]});
  await assert.rejects(readStoredReleaseDocuments(stub.client));assert.equal(stub.calls.length,0);
 }
 const changed=serverStub({users:[{id:'synthetic-owner'},{id:'other'}]});
 await assert.rejects(readStoredReleaseDocuments(changed.client));
 const blocked=serverStub({errorAt:0});await assert.rejects(readStoredReleaseDocuments(blocked.client));
 for(const docs of [[],[serverFixture().slice(0,2)],[{...serverFixture()[0],user_id:'other'}],[{...serverFixture()[0],document_key:'unrelated'}],[{...serverFixture()[0],revision:2}]]){
  const stub=serverStub({docs});await assert.rejects(readStoredReleaseDocuments(stub.client));assert.equal(stub.calls.filter(c=>c[0]==='from').length,1);
 }
 let current=true;const stale=serverStub({onQuery:()=>{current=false;}});
 await assert.rejects(readStoredReleaseDocuments(stale.client,{isCurrent:()=>current}));
 assert.equal(stale.calls.filter(c=>c[0]==='from').length,1);
});
test('existing TEST client requires existing session and publishable key without sign-in or new credentials',async()=>{
 const good={url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_synthetic'};
 let called=0;
 const scope=(cfg,session=true)=>({localStorage:{getItem:k=>k===CONFIG_STORAGE?JSON.stringify(cfg):k===AUTH_STORAGE&&session?'synthetic-session':null},
 supabase:{createClient:(url,key,opts)=>{called++;assert.equal(url,good.url);assert.equal(key,good.key);assert.deepEqual(opts.auth,{storageKey:AUTH_STORAGE,persistSession:true,autoRefreshToken:false,detectSessionInUrl:false});return {synthetic:true};}}});
 for(const [cfg,session] of [[good,false],[{...good,url:'https://example.invalid'},true],[{...good,key:'sb_secret_fixture'},true]]){
  await assert.rejects(existingReleaseClient(scope(cfg,session)));
 }
 assert.equal(called,0);assert.deepEqual(await existingReleaseClient(scope(good)),{synthetic:true});assert.equal(called,1);
});
test('server display clears asynchronously on account change, hidden tab and consent revocation',async()=>{
 const previous=globalThis.document;globalThis.document={createElement:fakeEl};
 try{
  const nodes=Object.fromEntries(['Consent','File','Clear','Status','Result','Server'].map(k=>['#storedRelease'+k,fakeEl(k)]));
  const events={},scope={addEventListener:(k,fn)=>events[k]=fn,document:{hidden:false,addEventListener:(k,fn)=>events[k]=fn}};
  let authChange,unsubscribed=0;
  const model=await reviewStoredReleaseDisplay(storedReleaseFixture());
  let wait=false,resolve;
  mountStoredReleaseDisplay({querySelector:k=>nodes[k],open:true,addEventListener:(k,fn)=>events[k]=fn},{scope,
   loadClient:async()=>({auth:{onAuthStateChange:fn=>{authChange=fn;return {data:{subscription:{unsubscribe(){unsubscribed++;}}}};}}}),
   readServer:async(_,opts)=>{opts.onOwner('synthetic-owner');if(wait)await new Promise(r=>resolve=r);return {...model,ownerAuthenticated:true};}
  });
  const c=nodes['#storedReleaseConsent'],b=nodes['#storedReleaseServer'],out=nodes['#storedReleaseResult'];
  assert.equal(b.disabled,true);c.checked=true;c.onchange();assert.equal(b.disabled,false);
  await b.onclick();assert.equal(out.children.length,2);authChange('SIGNED_OUT',null);assert.equal(out.children.length,0);assert.equal(unsubscribed,1);
  await b.onclick();scope.document.hidden=true;events.visibilitychange();assert.equal(out.children.length,0);scope.document.hidden=false;
  wait=true;const pending=b.onclick();await Promise.resolve();await Promise.resolve();
  c.checked=false;c.onchange();resolve();await pending;assert.equal(out.children.length,0);assert.equal(b.disabled,true);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});

test('five TFF categories reconcile with existing asset-manager rows, without intent or PIT promotion',async()=>{
 const docs=storedReleaseFixture();docs.push(storedReleaseCategoryFixture(docs));
 const model=await reviewStoredReleaseDisplay(docs),cat=model.tff.categories;
 assert.equal(cat.rows.length,10);assert.equal(cat.rows[1].category,'자산운용사·기관');
 assert.deepEqual(cat.rows[1].current,{long:22,short:28,spread:5,net:-6});
 assert.equal(cat.rows[4].current.spread,null);
 assert.equal(cat.firstAvailableVerified,false);assert.equal(cat.historicalPointInTimeEligible,false);assert.equal(cat.hedgeIntentInferred,false);
 const previous=globalThis.document;globalThis.document={createElement:fakeEl};
 try{const root=fakeEl('div');renderStoredReleaseDisplay(root,model);assert.equal(root.children[1].children.filter(n=>n.dataset.tffCategory).length,10);assert.match(root.children[1].children.find(n=>n.dataset.tffCategory).children[1].textContent,/헤지 여부는 미확인/);}finally{globalThis.document=previous;}
});
test('supplement is optional but invalid owner, hashes, dates, scope, deltas, PIT or reconciliation fail closed',async()=>{
 for(const mutate of [
  d=>d.user_id='other',d=>d.revision=2,d=>d.payload.originalRefs[0][0]='wrong',d=>d.payload.rows[0][2][0]++,
  d=>d.payload.reportScope='futures-options-combined',d=>d.payload.verifiedAvailableAt='2026-12-23T15:30:00-05:00',
  d=>d.payload.hedgeIntentInferred=true,d=>d.payload.historicalPointInTimeEligible=true,d=>d.payload.observationDates.reverse(),
  d=>d.payload.rows[0][4][0]++,d=>d.payload.scheduledAvailability.basis='observed'
 ]){const docs=storedReleaseFixture(),supp=storedReleaseCategoryFixture(docs);mutate(supp);await assert.rejects(reviewStoredReleaseDisplay([...docs,supp]));}
 const docs=serverFixture(),supp=storedReleaseCategoryFixture(docs);
 const model=await readStoredReleaseDocuments(serverStub({docs:[...docs,supp]}).client);
 assert.equal(model.tff.categories.rows.length,10);assert.equal(model.ownerAuthenticated,true);
 await assert.rejects(readStoredReleaseDocuments(serverStub({docs:[...docs,[supp,supp]]}).client));
});

test('recomputed supplemental hash cannot conceal a wrong official delta or imbalanced open interest',async()=>{
 for(const mutate of [
  p=>p.rows[0][4][0]++,
  p=>{p.rows[0][2][0]++;p.rows[0][3][0]++;},
  p=>{p.rows[0][1]='13874+';}
 ]){
  const docs=storedReleaseFixture(),supp=storedReleaseCategoryFixture(docs);
  mutate(supp.payload);supp.payload.normalizedRowsSha256=createHash('sha256').update(JSON.stringify(supp.payload.rows)).digest('hex');
  await assert.rejects(reviewStoredReleaseDisplay([...docs,supp]));
 }
});

test('institution TFF-only read reuses three exact owner-scoped families without M2 lookup',async()=>{
 const docs=serverFixture(),supp=storedReleaseCategoryFixture(docs),tff=docs.slice(2);
 const stub=serverStub({docs:[...tff,supp]});
 const model=await readStoredReleaseDocuments(stub.client,{family:'tff'});
 assert.equal(model.m2,null);assert.equal(model.tff.categories.rows.length,10);
 assert.equal(model.ownerAuthenticated,true);assert.equal(model.modelEligible,false);
 assert.equal(stub.authCalls(),2);
 assert.deepEqual(stub.calls.filter(c=>c[0]==='from'),Array(3).fill(['from','investlab_phase2_documents']));
 assert.deepEqual(stub.calls.filter(c=>c[0]==='eq'&&c[1]==='user_id'),Array(3).fill(['eq','user_id','synthetic-owner']));
 assert.deepEqual(stub.calls.filter(c=>c[0]==='like').map(c=>c[2]),['tff_release_20261216_','tff_release_20261221_'].map(p=>p.replaceAll('_','\\_')+'%'));
 assert.deepEqual(stub.calls.filter(c=>c[0]==='eq'&&c[1]==='document_key'),[['eq','document_key','tff_categories_20261216_20261221']]);
 assert.equal((await readStoredReleaseDocuments(serverStub({docs:tff}).client,{family:'tff'})).tff.categories,undefined);
 await assert.rejects(readStoredReleaseDocuments(serverStub({docs:[docs[0],tff[1],supp]}).client,{family:'tff'}));
 const invalid=serverStub();await assert.rejects(readStoredReleaseDocuments(invalid.client,{family:'other'}));assert.equal(invalid.calls.length,0);
});
test('TFF-only local reuse strips M2 without rendering it; missing TFF and inconsistent owners fail closed',async()=>{
 const docs=storedReleaseFixture(),supp=storedReleaseCategoryFixture(docs);
 const model=await reviewStoredReleaseDisplay([...docs,supp],{family:'tff'});
 assert.equal(model.m2,null);assert.equal(model.tff.categories.rows.length,10);assert.equal(model.ownerAuthenticated,false);
 await assert.rejects(reviewStoredReleaseDisplay(docs.slice(0,2),{family:'tff'}));
 await assert.rejects(reviewStoredReleaseDisplay([{...docs[0],user_id:'other'},...docs.slice(1),supp],{family:'tff'}));
 await assert.rejects(reviewStoredReleaseDisplay([...docs,{document_key:'unapproved'}],{family:'tff'}));
});
