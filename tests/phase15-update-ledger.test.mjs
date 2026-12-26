import test from 'node:test';
import assert from 'node:assert/strict';
import {PENDING_OFFICIAL_IDS,officialHold,assertNotPendingOfficialCollection} from '../src/market/phase15-collection-policy.mjs';
import {INDICATORS,SECTIONS,byId} from '../src/market/phase15-registry.mjs';
import {adaptPhase1} from '../src/market/phase15-model.mjs';
import {projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
const knownAt='2026-12-27T10:00:00Z';
const now=new Date(knownAt);
const exact='fed_assets fed_treasuries bank_reserves tga fed_target_range us2y cpi_headline cpi_core ppi_headline ppi_core'.split(' ');
test('ten official holds exact by ID; no broader approval or change to established readers',()=>{
 assert.deepEqual([...PENDING_OFFICIAL_IDS].sort(),exact.sort());
 for(const id of exact){assert.equal(officialHold(id).state,'Hansuk 결정 대기');assert.throws(()=>assertNotPendingOfficialCollection(id),/신규 수집 금지/);assert.equal(byId.get(id).collectionHold.since,'2026-12-27');}
 for(const id of ['m2','hy_spread','margin_debt','vix','on_rrp','gold','institutional_buying']){assert.equal(officialHold(id),null);assert.equal(assertNotPendingOfficialCollection(id),undefined);}
 assert.equal(byId.get('us10y').binding.route,'market-trends');
});
test('60 unique update rows = 47 tracker + gold + 12 nonindicator; historic hold remains distinct from read',()=>{
 const items=adaptPhase1({today:now});
 items.set('fed_target_range',{...items.get('fed_target_range'),status:'지연',lastAsOf:'2023-09-20',version:'existing-v1'});
 const rows=projectUpdateLedger(items,{knownAt,briefing:{current:'2026-12-24'}});
 assert.equal(rows.length,60);assert.equal(new Set(rows.map(r=>r.id)).size,60);
 assert.deepEqual(rows.filter(r=>r.category==='section').map(r=>r.id),SECTIONS.map(r=>r.id));
 assert.equal(rows.filter(r=>r.hold).length,10);
 const r=rows.find(r=>r.id==='fed_target_range');assert.equal(r.readStatus,'지연');assert.equal(r.asOf,'2023-09-20');assert.equal(r.hold.state,'Hansuk 결정 대기');
 assert.equal(rows.find(r=>r.id==='market_summary').asOf,'2026-12-24');
 assert.equal(rows.find(r=>r.id==='watchlist').asOf,null);
});
test('normal existing read does not imply collection success, version or collection time',()=>{
 const items=adaptPhase1({today:now,indices:new Map([['SPX',[{date:'2026-12-24',close:100}]]])});
 const r=projectUpdateLedger(items,{knownAt}).find(r=>r.id==='sp500');
 assert.equal(r.readStatus,'정상');assert.equal(r.collectionStatus,'수집 기록 미확인');assert.equal(r.lastSuccessAt,null);assert.equal(r.collectedAt,null);
});
const e=(status,at,route='existing',reasonCode=null)=>({itemId:'m2',route,status,at,reasonCode});
test('last success survives failed/delayed events, route mismatch/future do not cross the PIT boundary',()=>{
 const items=adaptPhase1({today:now}),routes=new Map([['m2','existing']]);
 const events=[e('success','2026-12-23T01:00:00Z'),e('failed','2026-12-24T01:00:00Z','existing','HTTP_503'),e('delayed','2026-12-25T01:00:00Z','existing','LATE'),e('success','2026-12-26T01:00:00Z','other'),e('success','2026-12-28T01:00:00Z')];
 const row=projectUpdateLedger(items,{knownAt,events,routes}).find(r=>r.id==='m2');
 assert.equal(row.collectionStatus,'수집 지연');assert.equal(row.lastEventAt,'2026-12-25T01:00:00Z');assert.equal(row.lastSuccessAt,'2026-12-23T01:00:00Z');assert.equal(row.reasonCode,'LATE');assert.equal(row.readStatus,'보류');
 assert.equal(projectUpdateLedger(items,{knownAt,events}).find(r=>r.id==='m2').collectionStatus,'수집 기록 미확인');
});
test('conflicting same-timestamp states fail closed; offline cannot expose injected times or editions',()=>{
 const items=adaptPhase1({today:now});items.set('vix',{...items.get('vix'),status:'정상',lastAsOf:'2026-12-25',version:'bad',collectedAt:'2026-12-25T00:00:00Z'});
 const events=[e('success','2026-12-23T01:00:00Z'),e('failed','2026-12-23T01:00:00Z','existing','ERROR'),{itemId:'vix',route:'x',status:'success',at:'2026-12-23T01:00:00Z'}];
 const rows=projectUpdateLedger(items,{knownAt,events,routes:new Map([['m2','existing'],['vix','x']])});
 const m=rows.find(r=>r.id==='m2');assert.equal(m.collectionStatus,'수집 기록 충돌');assert.equal(m.lastSuccessAt,null);
 const v=rows.find(r=>r.id==='vix');assert.equal(v.collectionStatus,'온라인 수집 제외');assert.equal(v.asOf,null);assert.equal(v.collectedAt,null);assert.equal(v.version,null);
});
