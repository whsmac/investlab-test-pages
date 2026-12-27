import test from 'node:test';
import assert from 'node:assert/strict';
import {PENDING_OFFICIAL_IDS,officialHold,assertNotPendingOfficialCollection} from '../src/market/phase15-collection-policy.mjs';
import {INDICATORS,SECTIONS,byId} from '../src/market/phase15-registry.mjs';
import {adaptPhase1} from '../src/market/phase15-model.mjs';
import {appendCollectionEvent} from '../src/market/phase15-snapshots.mjs';
import {sectionEditionView} from '../src/market/phase15-section-editions.mjs';
import {contractEditionView} from '../src/market/phase15-contract-editions.mjs';
import {contractLabel} from '../src/market/phase15-contracts.mjs';
import {projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
const knownAt='2026-12-27T10:00:00Z';
const now=new Date(knownAt);
const exact='nasdaq100_futures dow nasdaq sox hy_spread cdx_ig cdx_hy vix cnn_fear_greed algo_buying btc_etf sp500_forward_pe sox_forward_pe sp500_growth_margin nasdaq100_growth_margin hbm_price gpu_price'.split(' ');
test('17 rights/definition holds exact by ID; no broader approval or change to established readers',()=>{
 assert.deepEqual([...PENDING_OFFICIAL_IDS].sort(),exact.sort());
 for(const id of exact){assert.equal(officialHold(id).state,'추가 수집 보류');assert.throws(()=>assertNotPendingOfficialCollection(id),/신규 수집 금지/);assert.equal(byId.get(id).collectionHold.since,'2026-12-27');}
 for(const id of ['m2','fed_assets','fed_target_range','us2y','gold','cpi_core']){assert.equal(officialHold(id),null);assert.equal(assertNotPendingOfficialCollection(id),undefined);}
 assert.equal(byId.get('us10y').binding.route,'market-trends');
});
test('60 unique update rows = 47 tracker + gold + 12 nonindicator; historic hold remains distinct from read',()=>{
 const items=adaptPhase1({today:now});
 items.set('fed_target_range',{...items.get('fed_target_range'),status:'지연',lastAsOf:'2023-09-20',version:'existing-v1'});
 const rows=projectUpdateLedger(items,{knownAt,briefing:{current:'2026-12-24'}});
 assert.equal(rows.length,60);assert.equal(new Set(rows.map(r=>r.id)).size,60);
 assert.deepEqual(rows.filter(r=>r.category==='section').map(r=>r.id),SECTIONS.map(r=>r.id));
 assert.equal(rows.filter(r=>r.hold).length,17);
 const r=rows.find(r=>r.id==='fed_target_range');assert.equal(r.readStatus,'지연');assert.equal(r.asOf,'2023-09-20');assert.equal(r.hold,null);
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
test('conflicting same-timestamp states fail closed; rights-held VIX cannot expose injected times or editions',()=>{
 const items=adaptPhase1({today:now});items.set('vix',{...items.get('vix'),status:'정상',lastAsOf:'2026-12-25',version:'bad',collectedAt:'2026-12-25T00:00:00Z'});
 const events=[e('success','2026-12-23T01:00:00Z'),e('failed','2026-12-23T01:00:00Z','existing','ERROR'),{itemId:'vix',route:'x',status:'success',at:'2026-12-23T01:00:00Z'}];
 const rows=projectUpdateLedger(items,{knownAt,events,routes:new Map([['m2','existing'],['vix','x']])});
 const m=rows.find(r=>r.id==='m2');assert.equal(m.collectionStatus,'수집 기록 충돌');assert.equal(m.lastSuccessAt,null);
 const v=rows.find(r=>r.id==='vix');assert.equal(v.collectionStatus,'이용조건 보류');assert.equal(v.asOf,null);assert.equal(v.collectedAt,null);assert.equal(v.version,null);
});

test('monthly date precision preserved instead of invented observation day; publication date separate',()=>{
 const items=adaptPhase1({today:now});
 items.set('m2',{...items.get('m2'),datePrecision:'month',lastAsOf:'2026-11',sourcePublishedOn:'2026-12-22',version:'v1'});
 let row=projectUpdateLedger(items,{knownAt}).find(r=>r.id==='m2');assert.equal(row.asOf,'2026-11');assert.equal(row.sourcePublishedOn,'2026-12-22');assert.equal(row.collectedAt,null);
 items.set('m2',{...items.get('m2'),lastAsOf:'2026-13',sourcePublishedOn:'2027-01-26'});row=projectUpdateLedger(items,{knownAt}).find(r=>r.id==='m2');
 assert.equal(row.asOf,null);assert.equal(row.sourcePublishedOn,null);
});
test('safe reason code never echoes error payload or credentials from existing/new event',()=>{
 const routes=new Map([['m2','existing'],['vix','existing']]),items=adaptPhase1({today:now}),unsafe='fixture secret=do-not-expose';
 const event=e('failed','2026-12-23T01:00:00Z','existing',unsafe);
 const events=appendCollectionEvent([],event,routes,{asOfNow:now});
 assert.equal(events[0].reasonCode,'UNKNOWN');assert.equal(JSON.stringify(events).includes(unsafe),false);
 const row=projectUpdateLedger(items,{knownAt,routes,events:[event]}).find(r=>r.id==='m2');
 assert.equal(row.reasonCode,'UNKNOWN');assert.equal(JSON.stringify(row).includes(unsafe),false);
 assert.throws(()=>appendCollectionEvent([],{...event,itemId:'vix'},routes,{asOfNow:now}));
});
test('same verified source editions update section metadata, never infer collection success or private persistence',()=>{
 const sectionRoutes=new Map([['market_summary','existing-text'],['fed_briefing','existing-text']]);
 const text={sectionId:'market_summary',route:'existing-text',asOf:'2026-12-23',collectedAt:'2026-12-24T00:00:00Z',version:'fixture-text',source:'Fixture',sourceUrl:'https://example.invalid/text',method:'preserved',estimated:false,payload:{originalText:'fixture only'}};
 const contract={...text,route:'existing-contract',version:'fixture-contract',originalTableText:'fixture only',records:[{series:'dram',quarter:'2026-Q1',label:contractLabel('dram','2026-Q1'),forecast:false,estimated:false,lower:5,upper:10,asOf:'2026-12-23',version:'cell-v1',source:'Fixture',sourceUrl:'https://example.invalid/cell'}]};
 const cv=contractEditionView([contract],{route:'existing-contract',knownAt});
 const sectionViews=new Map([['market_summary',sectionEditionView([text],'market_summary',{routes:sectionRoutes,knownAt})],['fed_briefing',sectionEditionView([text],'fed_briefing',{routes:sectionRoutes,knownAt})],['contracts_table',cv],['contracts_band',cv],['watchlist',{status:'본인 목록',version:'must-not-expose'}]]);
 const items=adaptPhase1({today:now}),rows=projectUpdateLedger(items,{knownAt,sectionViews,briefing:{current:'2026-12-24'}});
 const m=rows.find(r=>r.id==='market_summary');assert.equal(m.readStatus,'보존 원문 조회');assert.equal(m.asOf,text.asOf);assert.equal(m.version,text.version);assert.equal(m.collectionStatus,'수집 기록 미확인');assert.equal(m.lastSuccessAt,null);
 const f=rows.find(r=>r.id==='fed_briefing');assert.equal(f.version,null);assert.equal(f.readStatus,'부분 구현');assert.equal(f.collectionStatus,'수집 성공');
 for(const id of ['contracts_table','contracts_band']){const r=rows.find(r=>r.id===id);assert.equal(r.version,'fixture-contract');assert.equal(r.readStatus,'부분 구현');}
 assert.equal(rows.find(r=>r.id==='watchlist').version,null);
 const e={itemId:'market_summary',route:'existing-text',at:'2026-12-25T00:00:00Z',status:'failed',reasonCode:'NO_DATA'};
 const eventRow=projectUpdateLedger(items,{knownAt,sectionViews,events:[e],routes:sectionRoutes}).find(r=>r.id==='market_summary');
 assert.equal(eventRow.readStatus,'보존 원문 조회');assert.equal(eventRow.collectionStatus,'수집 실패');
 assert.equal(projectUpdateLedger(items,{knownAt:'2026-12-23T00:00:00Z',sectionViews}).find(r=>r.id==='market_summary').version,null);
});

test('local filter separates real collection failure/approval/read status, unchanged total and safe future observation',async()=>{
 const {filterUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
 const items=adaptPhase1({today:now,indices:new Map([['SPX',[{date:'2026-12-24',close:100}]]])});
 items.set('m2',{...items.get('m2'),status:'정상',datePrecision:'month',lastAsOf:'2027-01',version:'future-fixture'});
 const rows=projectUpdateLedger(items,{knownAt,events:[e('failed','2026-12-25T01:00:00Z','existing','NO_DATA')],routes:new Map([['m2','existing']])});
 assert.equal(filterUpdateLedger(rows,{filter:'hold'}).matched.length,17);
 assert.deepEqual(filterUpdateLedger(rows,{filter:'readable'}).matched.map(r=>r.id),['sp500']);
 assert.deepEqual(filterUpdateLedger(rows,{filter:'collection-issue'}).matched.map(r=>r.id),['fed_assets','fed_treasuries','bank_reserves','tga','m2']);
 assert.equal(filterUpdateLedger(rows,{filter:'attention',query:'M2'}).matched[0].version,null);
 assert.equal(filterUpdateLedger(rows,{query:'  CPI '}).matched.length,2);
 assert.equal(filterUpdateLedger(rows,{filter:'hold',query:'VIX'}).matched[0].id,'vix');
 assert.equal(filterUpdateLedger(rows).matched.length,60);
 assert.equal(rows.find(r=>r.id==='sp500').collectionStatus,'수집 기록 미확인');
});
test('existing report date distinct from source release, observation and collection; unsupported or future metadata hidden',()=>{
 const indices={series:new Map([['SPX',[{date:'2026-12-24',close:100}]]]),generatedOn:'2026-12-26'};
 const items=adaptPhase1({today:now,indices});let x=projectUpdateLedger(items,{knownAt}).find(r=>r.id==='sp500');
 assert.equal(x.asOf,'2026-12-24');assert.equal(x.sourceReportGeneratedOn,'2026-12-26');assert.equal(x.sourcePublishedOn,null);assert.equal(x.lastSuccessAt,null);assert.equal(x.collectionStatus,'수집 기록 미확인');
 const old=items.get('sp500');for(const invalid of [{sourceReportGeneratedOn:'2026-12-23'},{sourceReportGeneratedOn:'2026-12-28'},{lastAsOf:'2026-12-28'},{binding:{route:'other'}}]){
  items.set('sp500',{...old,...invalid});x=projectUpdateLedger(items,{knownAt}).find(r=>r.id==='sp500');assert.equal(x.sourceReportGeneratedOn,null);
 }
 items.set('vix',{...items.get('vix'),binding:{route:'market-indices'},lastAsOf:'2026-12-24',sourceReportGeneratedOn:'2026-12-26'});
 assert.equal(projectUpdateLedger(items,{knownAt}).find(r=>r.id==='vix').sourceReportGeneratedOn,null);
});

test('actual PCE exact-readback metadata is visible without private value access; earlier timestamps and held routes remain separate',()=>{
 const items=adaptPhase1({today:now});const rows=projectUpdateLedger(items,{knownAt});
 for(const id of ['pce_headline','pce_core']){
  const r=rows.find(x=>x.id===id);assert.equal(r.collectionStatus,'수집 성공');assert.equal(r.readStatus,'보류');assert.equal(r.asOf,null);assert.equal(r.version,null);assert.equal(r.collectedAt,null);assert.equal(r.lastSuccessAt,'2026-12-27T00:59:45.445Z');assert.equal(r.lastEventAt,'2026-12-27T01:04:58.720Z');assert.doesNotMatch(JSON.stringify(r),/phase15_rec_|rowsSha|user_id/);
 }
 assert.equal(rows.find(x=>x.id==='fed_assets').collectionStatus,'수집 실패');
 assert.equal(rows.find(x=>x.id==='ppi_core').collectionStatus,'수집 성공');
});

test('per-series recurring status refuses unrelated success, sorts by actual KST event time, and preserves verified earlier success',async()=>{
 const {recurringStatusView}=await import('../src/market/phase15-recurring-status.mjs');
 const url='https://api.bls.gov/publicAPI/v1/timeseries/data/',at='2027-01-13T22:00:00Z',checkedOn='2027-01-14',releaseId='2027-01-13';
 const hash='a'.repeat(64);const a={id:'cpi_core',variant:'NSA',series:'CUUR0000SA0L1E',recurring:true,collectedAt:at,retrievedOn:checkedOn,url,releaseId,publishedOn:releaseId,first:'2026-12',last:'2026-12',key:'phase15_rec_cpi_core_NSA_20270114_'+hash.slice(0,16),sha:hash,rowsSha:hash,count:1,missing:0};
 const b={...a,variant:'SA',series:'CUSR0000SA0L1E',key:'phase15_rec_cpi_core_SA_20270114_'+hash.slice(0,16)};
 const event={group:'cpi',status:'success',at:'2027-01-13T22:15:00Z',checkedOn,sourceUrl:url,releaseId,reason:'official-release-exact-readback'};
 const knownAt='2027-01-13T22:30:00Z';
 const view=(events,receipts,id='cpi_core')=>recurringStatusView(id,{knownAt,events,receipts});
 assert.equal(view([event],[a,b]).collectionStatus,'수집 성공');
 assert.equal(view([event],[a]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([event],[a,b],'cpi_headline').collectionStatus,'수집 성공 근거 미확인');
 const fail={...event,itemId:'cpi_core',variant:'SA',status:'failed',at:'2027-01-13T22:20:00Z',reason:'raw secret MUST NOT surface'};
 const latest=view([fail,event],[a,b]);assert.equal(latest.collectionStatus,'수집 실패');assert.equal(latest.lastSuccessAt,at);assert.equal(latest.lastEventAt,fail.at);assert.doesNotMatch(JSON.stringify(latest),/MUST NOT/);
 const older={...fail,at:'2027-01-13T22:05:00Z'};
 assert.equal(view([event,older],[a,b]).collectionStatus,'수집 성공');
 assert.equal(view([{...fail,at:null},event],[a,b]).collectionStatus,'수집 기록 충돌');
 assert.equal(view([{...fail,at:'2027-01-13T22:31:00Z'},event],[a,b]).collectionStatus,'수집 성공');
 assert.equal(view([{...event,itemId:'cpi_core',variant:'NSA'}],[a]).collectionStatus,'일부 수집 확인');
 assert.equal(view([{...event,itemId:'cpi_core',variant:'NSA',status:'duplicate',reason:'official-release-unchanged'},{...event,itemId:'cpi_core',variant:'SA',status:'duplicate',reason:'official-release-unchanged'}],[a,b]).collectionStatus,'변경 없음 확인');
 assert.equal(view([{...event,sourceUrl:'https://untrusted.invalid/'}],[]),null);
 assert.equal(view([event],[a,b],'ppi_core'),null);
 assert.equal(view([event],[{...a,key:'unknown'},b]).collectionStatus,'수집 성공 근거 미확인');
});

test('multi-series success requires same release, not receipts from different months',async()=>{
 const {recurringStatusView}=await import('../src/market/phase15-recurring-status.mjs');
 const url='https://api.bls.gov/publicAPI/v1/timeseries/data/',hash='a'.repeat(64);
 const latest={id:'cpi_core',variant:'NSA',series:'CUUR0000SA0L1E',recurring:true,collectedAt:'2027-01-13T22:00:00Z',retrievedOn:'2027-01-14',url,releaseId:'2027-01-13',publishedOn:'2027-01-13',first:'2026-12',last:'2026-12',key:'phase15_rec_cpi_core_NSA_20270114_'+hash.slice(0,16),sha:hash,rowsSha:hash,count:1,missing:0};
 const older={...latest,variant:'SA',series:'CUSR0000SA0L1E',collectedAt:'2026-12-27T00:00:00Z',retrievedOn:'2026-12-27',releaseId:'2026-12-27',publishedOn:'2026-12-27',first:'2026-11',last:'2026-11',key:'phase15_rec_cpi_core_SA_20261227_'+hash.slice(0,16)};
 const knownAt='2027-01-13T22:30:00Z',receipts=[latest,older];
 assert.equal(recurringStatusView('cpi_core',{knownAt,receipts,events:[]}).collectionStatus,'일부 수집 확인');
 const e={group:'cpi',itemId:'cpi_core',variant:'SA',status:'duplicate',checkedOn:'2027-01-14',at:'2027-01-13T22:20:00Z',releaseId:latest.releaseId,sourceUrl:url,reason:'official-release-unchanged'};
 assert.equal(recurringStatusView('cpi_core',{knownAt,receipts,events:[e]}).collectionStatus,'수집 성공');
 assert.equal(recurringStatusView('cpi_core',{knownAt,receipts,events:[e,{...e,releaseId:older.releaseId}]}).collectionStatus,'수집 기록 충돌');
});

test('first recurring unchanged check may reuse exact one-time storage evidence without pretending a new storage or auto run',async()=>{
 const {recurringStatusView}=await import('../src/market/phase15-recurring-status.mjs');
 const sourceUrl='https://api.bls.gov/publicAPI/v1/timeseries/data/',knownAt='2026-12-27T23:00:00Z';
 // Synthetic next-day check ONLY; the baseline is the already recorded 18-document readback, no values fetched.
 const event={group:'cpi',itemId:'cpi_core',variant:'NSA',status:'duplicate',checkedOn:'2026-12-28',at:'2026-12-27T22:30:00Z',releaseId:'fixture-release',sourceUrl,reason:'official-release-unchanged'};
 const view=(events,id='cpi_core')=>recurringStatusView(id,{knownAt,events,receipts:[]});
 assert.equal(view([]),null);
 const partial=view([event]);assert.equal(partial.collectionStatus,'일부 수집 확인');assert.equal(partial.lastSuccessAt,null);
 const complete=view([event,{...event,variant:'SA'}]);assert.equal(complete.collectionStatus,'변경 없음 확인');assert.equal(complete.lastSuccessAt,null);assert.equal(complete.lastEventAt,event.at);
 assert.doesNotMatch(JSON.stringify(complete),/phase15_gap_|rowsSha|user_id/);
 assert.equal(view([{...event,variant:undefined}]),null);
 const {itemId,variant,...groupOnly}=event;assert.equal(view([groupOnly]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([{...event,reason:'wrong or raw data'}]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([{...event,status:'success'}]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([{...event,checkedOn:'2026-12-27',at:null}]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([{...event,itemId:'cpi_headline'}]),null);
 assert.equal(view([event],'ppi_core'),null);
 const pce={...event,group:'pce',itemId:'pce_core',variant:'SA',sourceUrl:'https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx'};
 assert.equal(view([pce],'pce_core').collectionStatus,'수집 성공 근거 미확인'); // no prior exact receipt
 const treasury={...event,group:'treasury',itemId:'us2y',variant:'primary',sourceUrl:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612'};
 assert.equal(view([treasury],'us2y').collectionStatus,'변경 없음 확인');
 // All nine one-time intake identities, including both BLS variants, can confirm a
 // checked unchanged release while retaining the distinction from a new storage.
 const h41='https://www.federalreserve.gov/releases/h41/20261224/';
 const candidates=[
  ...['fed_assets','fed_treasuries','bank_reserves','tga'].map(itemId=>({itemId,group:'h41',sourceUrl:h41,variants:['primary']})),
  {itemId:'fed_target_range',group:'fomc',sourceUrl:'https://www.federalreserve.gov/monetarypolicy/openmarket.htm',variants:['primary']},
  {itemId:'us2y',group:'treasury',sourceUrl:treasury.sourceUrl,variants:['primary']},
  ...['cpi_headline','cpi_core','ppi_headline'].map(itemId=>({itemId,group:itemId.split('_')[0],sourceUrl,variants:['SA','NSA']}))
 ];
 for(const {itemId,group,sourceUrl:source,variants} of candidates){
  const v=view(variants.map(variant=>({...event,itemId,group,variant,sourceUrl:source})),itemId);
  assert.equal(v.collectionStatus,'변경 없음 확인',itemId);assert.equal(v.lastSuccessAt,null);
 }
});

test('D07 collection history: exact receipt only, newer per-feed failure/delay, confirmed no new, and incomplete feed coverage',async()=>{
 const {BOARD_BRIEF_GROUP,boardBriefCollectionView}=await import('../src/market/phase15-board-briefing-status.mjs');
 const {BOARD_FEEDS}=await import('../src/market/phase15-fed-briefing.mjs');
 const {FED_BRIEF_RECEIPTS}=await import('../src/market/phase15-fed-briefing-receipts.mjs');
 const at='2026-12-27T22:30:00Z',later='2026-12-27T22:35:00Z',after='2026-12-27T23:00:00Z';
 const historical=FED_BRIEF_RECEIPTS.filter(x=>x.collectedAt==='2026-12-27T06:41:16.857Z');
 const version='a'.repeat(64),newReceipt={key:'phase15_fed_brief_20261227_'+version.slice(0,16),url:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261227a.htm',releaseUrl:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261227a.htm',publishedAt:'2026-12-27T20:00:00Z',collectedAt:'2026-12-27T22:29:00Z',version,category:'policy-release'};
 const event=(feed,edit={})=>({group:BOARD_BRIEF_GROUP,itemId:'fed_briefing',feed,sourceUrl:BOARD_FEEDS[feed],checkedOn:'2026-12-28',at,status:'no-new-eligible',reason:'official-feed-reviewed-no-new-eligible',reviewedCount:15,eligiblePending:0,...edit});
 const view=(events=[],receipts=historical,knownAt=after)=>boardBriefCollectionView({events,receipts,knownAt});
 const old=view();assert.equal(old.collectionStatus,'수집 성공');assert.match(old.detail,/정기 실행·전체 자료 수용 아님/);assert.equal(old.lastEventAt,null);
 assert.equal(view([event('policy')]).collectionStatus,'일부 수집 확인');
 const unchanged=view([event('policy'),event('speech')]);assert.equal(unchanged.collectionStatus,'신규 대상 없음 확인');assert.equal(unchanged.lastSuccessAt,old.lastSuccessAt);
 const failed=event('speech',{status:'failed',reason:'fixture secret=do-not-expose',at:later});
 let result=view([event('policy'),failed]);assert.equal(result.collectionStatus,'수집 실패');assert.equal(result.lastSuccessAt,old.lastSuccessAt);assert.equal(result.lastEventAt,later);assert.doesNotMatch(JSON.stringify(result),/do-not-expose/);
 assert.equal(view([event('policy'),event('speech',{status:'delayed',reason:'official-release-delayed'})]).collectionStatus,'수집 지연');
 assert.equal(view([event('policy'),event('speech',{status:'definition-changed',reason:'definition-changed'})]).collectionStatus,'정의 확인 보류');
 assert.equal(view([event('policy',{eligiblePending:1}),event('speech')]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([event('policy'),event('speech',{sourceUrl:'https://example.invalid/rss'})]).collectionStatus,'일부 수집 확인');
 assert.equal(view([event('policy'),failed],historical,'2026-12-27T22:32:00Z').collectionStatus,'일부 수집 확인');
 assert.equal(view([event('speech'),{...failed,at}]).collectionStatus,'수집 기록 충돌');
 assert.equal(view([event('speech'),{...failed,at:null}]).collectionStatus,'수집 기록 충돌');
 const success=event('policy',{status:'success',reason:'official-release-exact-readback',receiptVersions:[version]});
 assert.equal(view([success,event('speech')]).collectionStatus,'수집 성공 근거 미확인');
 result=view([success,event('speech')],[...historical,newReceipt]);assert.equal(result.collectionStatus,'수집 성공');assert.equal(result.lastSuccessAt,newReceipt.collectedAt);
 assert.equal(view([success,event('speech')],[...historical,{...newReceipt,category:'policy-speech'}]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([success,event('speech')],[...historical,{...newReceipt,collectedAt:later}]).collectionStatus,'수집 성공 근거 미확인');
 assert.equal(view([event('speech',{status:'success',reason:'official-release-exact-readback',receiptVersions:[historical.find(x=>x.category==='policy-speech').version]})]).collectionStatus,'수집 성공 근거 미확인');
 const items=adaptPhase1({today:new Date(after)}),rows=projectUpdateLedger(items,{knownAt:after,boardEvents:[event('policy'),failed]});
 const br=rows.find(x=>x.id==='fed_briefing');assert.equal(br.collectionStatus,'수집 실패');assert.equal(br.lastSuccessAt,old.lastSuccessAt);assert.equal(br.asOf,null);
 const {filterUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');assert.ok(filterUpdateLedger(rows,{filter:'collection-issue'}).matched.some(x=>x.id==='fed_briefing'));
});

test('D07 partial and SEP-only verified read metadata never invents a collection time',async()=>{
 const {SEP_REUSE}=await import('../src/market/phase15-sep-reuse.mjs');
 const items=adaptPhase1({today:now}),sep={releaseDate:SEP_REUSE.releaseDate,publishedAt:SEP_REUSE.publisherReleaseAt,version:SEP_REUSE.rowsSha256};
 const view={status:'partial',items:[],sep,coverage:{expected:2,restored:0,sepRestored:true}};
 const lookup=v=>projectUpdateLedger(items,{knownAt,sectionViews:new Map([['fed_briefing',v]])}).find(x=>x.id==='fed_briefing');
 let r=lookup(view);assert.equal(r.readStatus,'부분 자료');assert.equal(r.asOf,SEP_REUSE.releaseDate);assert.equal(r.sourcePublishedOn,SEP_REUSE.releaseDate);assert.equal(r.collectedAt,null);assert.equal(r.version,SEP_REUSE.rowsSha256);
 assert.match(r.detail,/요약 0건 · 기존 SEP 보관판 확인 · 일부/);
 const latest={publishedAt:'2026-12-16T14:00:00Z',collectedAt:'2026-12-27T06:41:16.857Z',version:'a'.repeat(64)};
 r=lookup({...view,items:[latest]});assert.equal(r.asOf,'2026-12-16');assert.equal(r.collectedAt,latest.collectedAt);assert.equal(r.version,latest.version);
 r=lookup({...view,sep:{...sep,publishedAt:'2027-01-01T00:00:00Z',releaseDate:'2027-01-01'}});assert.equal(r.asOf,null);assert.equal(r.version,null);
});

test('verified H.4.1 calendar correction supersedes only original dated 404 misclassification; later failures and last success remain distinct',async()=>{
 const {RECURRING_EVENTS}=await import('../src/market/phase15-recurring-events.mjs');
 const {recurringStatusView}=await import('../src/market/phase15-recurring-status.mjs');
 const original=RECURRING_EVENTS.find(e=>e.group==='h41'&&e.status==='failed'),correction=RECURRING_EVENTS.find(e=>e.group==='h41'&&e.status==='not-due');
 const prior=new Date(Date.parse(correction.at)-1).toISOString(),after=correction.at;
 for(const id of ['fed_assets','fed_treasuries','bank_reserves','tga']){
  const opts={events:[original,correction],receipts:[],privateSuccessAt:'2026-12-27T01:00:00Z'};
  assert.equal(recurringStatusView(id,{...opts,knownAt:prior}).collectionStatus,'수집 실패');
  const v=recurringStatusView(id,{...opts,knownAt:after});
  assert.equal(v.collectionStatus,'미공표 확인');assert.equal(v.lastSuccessAt,opts.privateSuccessAt);assert.match(v.detail,/12\/29 06:30 KST/);
  assert.equal(recurringStatusView(id,{...opts,knownAt:'2026-12-28T21:30:00Z'}).collectionStatus,'공표 확인 대기');
  const later={...original,releaseId:'2026-12-28',sourceUrl:'https://www.federalreserve.gov/releases/h41/20261228/',checkedOn:'2026-12-29',at:'2026-12-28T22:30:00Z'};
  assert.equal(recurringStatusView(id,{...opts,events:[original,correction,later],knownAt:later.at}).collectionStatus,'수집 실패');
  for(const patch of [{sourceUrl:'https://example.com/'},{supersedesReleaseId:'2026-12-17'},{scheduledAt:'2026-12-28T00:00:00Z'},{releaseId:'2026-12-31'}]){
   assert.equal(recurringStatusView(id,{...opts,knownAt:after,events:[original,{...correction,...patch}]}).collectionStatus,'수집 실패');
  }
 }
 const rows=projectUpdateLedger(adaptPhase1({today:new Date(after)}),{knownAt:after});
 assert.equal(rows.find(x=>x.id==='fed_assets').collectionStatus,'미공표 확인');
});
