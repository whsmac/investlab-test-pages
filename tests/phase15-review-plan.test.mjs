import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewPlan,markdownPlan,CHECKS} from '../tools/phase15-review-plan.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {PENDING_OFFICIAL_IDS} from '../src/market/phase15-collection-policy.mjs';
const ledger=readFileSync(new URL('../docs/phase15-parity-progress-20261226.md',import.meta.url),'utf8');
test('review worksheet strictly reconciles 59 official items and six acceptance checks, no invented result or permission',()=>{
 const plan=reviewPlan(ledger);assert.equal(plan.total,59);assert.equal(plan.criteria,6);assert.equal(plan.comparisonFields,354);assert.equal(plan.officialCollectionHold,17);
 assert.deepEqual(plan.items.filter(x=>x.collectionHold).map(x=>x.id).sort(),[...PENDING_OFFICIAL_IDS].sort());
 assert.ok(plan.items.filter(x=>x.priority===1).every(x=>x.recordedState==='기존 공용 읽기'));
 assert.ok(plan.items.every((x,i)=>!i||x.priority>=plan.items[i-1].priority));
 assert.equal(plan.items.some(x=>x.id==='gold'),false);assert.equal(plan.items.find(x=>x.id==='vix').scope,'Yahoo Finance ^VIX 개인 일별 수집 · 공용 원표 별도');
 for(const x of plan.items){
  assert.equal(x.recordedVerdict,ledger.split('\n').find(l=>l.startsWith('|')&&l.includes('(`'+x.id+'`)')).split('|').at(-2).trim());
  assert.deepEqual(x.checks.map(c=>c.id),CHECKS.map(c=>c.id));
  assert.ok(x.checks.every(c=>c.review==='실대조 미실시'&&c.asOf===null&&c.trackerEvidence===null&&c.investlabEvidence===null));
  assert.equal(x.sideBySide.review,'미실시');
 }
 const md=markdownPlan(plan);assert.equal(md.split('\n').filter(x=>x.startsWith('| ')).length,60);assert.match(md,/phase15Updates/);
});
test('missing or duplicate parity row fails closed: never silently omits an official item',()=>{
 const lines=ledger.split('\n'),line=lines.find(x=>x.includes('(`sp500`)'));
 assert.throws(()=>reviewPlan(lines.filter(x=>x!==line).join('\n')),/불일치/);
 assert.throws(()=>reviewPlan(ledger+'\n'+line),/중복/);
 const changed=reviewPlan(ledger.replace(line,line.replace(/미완료(?=\s*\|\s*$)/,'검토 기록 예시'))).items.find(x=>x.id==='sp500');
 assert.equal(changed.recordedVerdict,'검토 기록 예시');assert.equal(changed.sideBySide.review,'미실시');assert.ok(changed.checks.every(c=>c.review==='실대조 미실시'));
});
const actual=JSON.parse(readFileSync(new URL('../docs/phase15-existing-published-smoke-20261227.json',import.meta.url),'utf8'));
test('actual existing artifact metadata enriches only observed prechecks without passing any formal criterion or implying collection success',()=>{
 const p=reviewPlan(ledger,{publishedSmoke:actual});assert.equal(p.total,59);assert.equal(p.existingPublishedPrechecks,8);
 const sp=p.items.find(x=>x.id==='sp500'),fx=p.items.find(x=>x.id==='usdkrw'),fed=p.items.find(x=>x.id==='fed_target_range');
 assert.equal(sp.precheck.asOf,'2026-12-24');assert.match(sp.precheck.checks.history_reference,/차트 6\/6 · 변화 6\/6/);assert.equal(sp.precheck.collectionTimeVerified,false);
 assert.match(fx.precheck.checks.history_reference,/변화 1\/6/);assert.equal(fed.precheck.asOf,'2023-09-20');assert.equal(fed.collectionHold,false);assert.equal(fed.precheck.readStatus,'지연');
 for(const id of ['vix','fed_assets','cpi_core','m2','heatmap_spy'])assert.equal(p.items.find(x=>x.id===id).precheck,null);
 assert.equal(p.items.find(x=>x.id==='market_summary').precheck.asOf,'2026-12-24');
 assert.ok(p.items.every(x=>x.sideBySide.review==='미실시'&&x.checks.every(c=>c.review==='실대조 미실시'&&c.investlabEvidence===null&&c.trackerEvidence===null)));
 assert.match(markdownPlan(p),/사전 근거: 차트 6\/6/);
});
test('unapproved id, wrong source, duplicate read or source evidence conflict refuses enrichment',()=>{
 for(const mutate of [e=>{e.records[0].id='vix';},e=>{e.records[0].sourceUrl='https://other.invalid';},e=>{e.inputReads['data/market-index-benchmarks.json']=2;},e=>{e.records[0].asOf='2027-12-24';},e=>{e.finalParityAccepted=1;},e=>{e.records[1].id=e.records[0].id;}]){const e=structuredClone(actual);mutate(e);assert.throws(()=>reviewPlan(ledger,{publishedSmoke:e}),/증거 계약 오류|표시 근거 오류/);}
});

const storage=JSON.parse(readFileSync(new URL('../docs/phase15-existing-m2-storage-20261227.json',import.meta.url),'utf8'));
test('prior actual M2 storage metadata is distinct from 1.5 screen evidence and full parity',()=>{
 const p=reviewPlan(ledger,{publishedSmoke:actual,m2Storage:storage}),m=p.items.find(x=>x.id==='m2');
 assert.equal(p.existingPublishedPrechecks,8);assert.equal(p.existingPrivateStoragePrechecks,1);assert.equal(m.precheck,null);
 assert.equal(m.privateStoragePrecheck.documentCount,2);assert.equal(m.privateStoragePrecheck.actualOwnerRlsVerified,false);
 assert.equal(m.privateStoragePrecheck.actualPhase15DisplayVerified,false);
 assert.equal(p.items.filter(x=>x.privateStoragePrecheck).length,1);
 assert.ok(m.checks.every(c=>c.review==='실대조 미실시'&&c.investlabEvidence===null));
 assert.match(markdownPlan(p),/별도 저장 근거: 기존 저장 문서 2건/);
 for(const change of [e=>e.actualOwnerRlsVerified=true,e=>e.actualPhase15DisplayVerified=true,e=>e.finalParityAccepted=1,e=>e.documentCount=3,e=>e.lastStoredReleaseDate='2026-12-23',e=>e.previousEvidence.revised=424]){
  const e=structuredClone(storage);change(e);assert.throws(()=>reviewPlan(ledger,{m2Storage:e}),/M2 저장 근거 계약 오류/);
 }
});
test('existing identity metadata for four other personal series retains Treasury source-coverage gap, never an accepted screen or observation count',()=>{
 const p=reviewPlan(ledger,{publishedSmoke:actual,m2Storage:storage,includeEarlierPrivateStorage:true});
 assert.equal(p.existingPrivateStoragePrechecks,5);assert.equal(p.existingPublishedPrechecks,8);
 assert.deepEqual(p.items.filter(x=>x.privateStoragePrecheck).map(x=>x.id).sort(),['bank_reserves','fed_assets','m2','tga','us2y']);
 for(const id of ['bank_reserves','fed_assets','tga']){
  const m=p.items.find(x=>x.id===id).privateStoragePrecheck;
  assert.equal(m.sourceRowCount,1252);assert.equal(m.sourceCoverage.first,'2002-12-18');assert.equal(m.sourceCoverage.last,'2026-12-09');
  assert.equal(m.documentCount,id==='bank_reserves'?2:1);
 }
 const t=p.items.find(x=>x.id==='us2y').privateStoragePrecheck;
 assert.equal(t.documentCount,8);assert.equal(t.sourceRowCount,6242);
 assert.deepEqual(t.sourceCoverage.gaps,[{after:'2023-12-29',before:'2026-01-02',reason:'2024~2025 명목 원천 저장 공백'}]);
 assert.match(t.note,/2 Yr 유효값·최종 유효일 미확인/);
 assert.equal(t.actualOwnerRlsVerified,false);assert.equal(t.actualPhase15DisplayVerified,false);
 assert.ok(p.items.every(x=>x.checks.every(c=>c.review==='실대조 미실시')));
 assert.match(markdownPlan(p),/2024~2025 보관 공백/);
});
test('Hansuk execution holds are explicit and separate from earlier evidence, approval, and unperformed acceptance',()=>{
 const p=reviewPlan(ledger,{publishedSmoke:actual,m2Storage:storage,includeEarlierPrivateStorage:true});
 assert.equal(p.officialCollectionHold,17);assert.equal(p.personalAccountVerificationHold,44);assert.equal(p.realEnvironmentVerificationHold,59);
 const held=id=>p.items.filter(x=>x.executionHolds.some(h=>h.id===id)).map(x=>x.id).sort();
 assert.deepEqual(held('official_collection'),[...PENDING_OFFICIAL_IDS].sort());
 assert.deepEqual(held('personal_account'),['algo_buying','bank_reserves','btc','btc_etf','cdx_hy','cdx_ig','cnn_fear_greed','cpi_core','cpi_headline','dow','dram_price','fear_greed','fed_assets','fed_briefing','fed_target_range','fed_treasuries','gpu_price','hbm_price','hy_spread','institutional_buying','m2','margin_debt','nand_price','nasdaq','nasdaq100_forward_pe','nasdaq100_futures','nasdaq100_growth_margin','on_rrp','pce_core','pce_headline','pension_buying','ppi_core','ppi_headline','retail_buying','sofr','sox','sox_forward_pe','sp500_forward_pe','sp500_growth_margin','srf','tga','us2y','vix','watchlist']);
 assert.equal(held('real_environment').length,59);
 assert.ok(p.items.every(x=>x.executionHolds.every(h=>['D08 승인 · 미검증','추가 수집 보류'].includes(h.state))&&x.sideBySide.review==='미실시'&&x.checks.every(c=>c.review==='실대조 미실시')));
 assert.equal(p.existingPublishedPrechecks,8);assert.equal(p.existingPrivateStoragePrechecks,5);
 const md=markdownPlan(p);assert.match(md,/공식 신규 수집 17개 추가 수집 보류/);assert.match(md,/실제 개인 계정 44개/);assert.match(md,/승인 · 실대조 미실시/);
});

test('one-time 9 item storage receipts stay separate from old evidence and formal acceptance',()=>{
 const p=reviewPlan(ledger,{publishedSmoke:actual,m2Storage:storage,includeEarlierPrivateStorage:true,includeOfficialGapStorage:true});
 assert.equal(p.officialStoragePrechecks,9);assert.equal(p.existingPrivateStoragePrechecks,5);assert.equal(p.existingPublishedPrechecks,8);
 assert.equal(p.items.reduce((n,x)=>n+(x.officialStoragePrecheck?.rows||0),0),940);
 assert.equal(p.items.find(x=>x.id==='ppi_core').officialStoragePrecheck,null);
 assert.ok(p.items.every(x=>x.sideBySide.review==='미실시'&&x.checks.every(c=>c.review==='실대조 미실시')));
 assert.match(markdownPlan(p),/1회 저장 근거: 1회 보강 실제 저장/);
});

test('BEA recurring receipts are separate evidence, not an acceptance or first scheduled run',()=>{
 const p=reviewPlan(ledger,{publishedSmoke:actual,m2Storage:storage,includeEarlierPrivateStorage:true,includeOfficialGapStorage:true,includeRecurringStorage:true});
 const original=RECURRING_RECEIPTS.filter(x=>x.id.startsWith('pce_')&&x.retrievedOn==='2026-12-27'&&x.releaseId==='2026-12-23');
 assert.equal(original.length,2);assert.equal(original.reduce((n,x)=>n+x.count,0),96);
 assert.equal(p.recurringStoragePrechecks,new Set(RECURRING_RECEIPTS.map(x=>x.id)).size);assert.equal(p.officialStoragePrechecks,9);assert.equal(p.items.reduce((n,x)=>n+(x.recurringStoragePrecheck?.rows||0),0),RECURRING_RECEIPTS.reduce((n,x)=>n+x.count,0));
 assert.equal(p.items.find(x=>x.id==='pce_core').recurringStoragePrecheck.actualOwnerRlsVerified,false);
 assert.ok(p.items.every(x=>x.sideBySide.review==='미실시'));
 assert.match(markdownPlan(p),/정기 경로 저장 근거: 정기수집 경로 실제 저장/);
});

test('all seventeen held items have reviewed source metadata, no activated source or acceptance result',async()=>{
 const {HOLD_SOURCE_REVIEW,CORE_PPI_CANDIDATES}=await import('../src/market/phase15-hold-source-review.mjs');
 const {collectionPlan,assertRecurringRoute}=await import('../src/market/phase15-recurring-policy.mjs');
 const {assertNotPendingOfficialCollection}=await import('../src/market/phase15-collection-policy.mjs');
 const p=reviewPlan(ledger);
 assert.equal(p.sourceReviewCount,17);
 assert.deepEqual(Object.keys(HOLD_SOURCE_REVIEW).filter(id=>!['retail_buying','pension_buying','institutional_buying'].includes(id)).sort(),[...PENDING_OFFICIAL_IDS].sort());
 for(const id of PENDING_OFFICIAL_IDS){
  const x=p.items.find(x=>x.id===id),v=x.sourceReview;
  assert.equal(v.status,'hold');assert.equal(v.checkedOn,['nasdaq100_growth_margin','hbm_price','algo_buying','nasdaq100_futures','sox_forward_pe','hy_spread','gpu_price'].includes(id)?'2026-12-29':['nasdaq100_futures','hy_spread','vix','cnn_fear_greed','algo_buying','sox_forward_pe','sp500_growth_margin','nasdaq100_growth_margin'].includes(id)?'2026-12-28':'2026-12-27');
  assert.ok(v.candidate&&v.definition&&v.rights&&v.needed&&v.reason&&v.blockers.length&&v.links.length);
  assert.ok(v.links.every(x=>new URL(x).protocol==='https:'));
  assert.equal(collectionPlan(id).state,'hold');assert.equal(collectionPlan(id).route,null);
  assert.equal(collectionPlan(id).reason,v.reason);assert.throws(()=>assertRecurringRoute(id,'ppi'));assert.throws(()=>assertNotPendingOfficialCollection(id));
  assert.ok(x.checks.every(c=>c.review==='실대조 미실시'));
 }
 assert.deepEqual(CORE_PPI_CANDIDATES.map(x=>[x.group,x.NSA,x.SA]),[['FD49104','WPUFD49104','WPSFD49104'],['FD49116','WPUFD49116','WPSFD49116']]);
 assert.equal(p.items.find(x=>x.id==='pce_core').sourceReview,null);
 assert.equal(p.items.find(x=>x.id==='cnn_fear_greed').sourceReview.blockers.includes('rights'),true);
 assert.equal(p.items.find(x=>x.id==='institutional_buying').sourceReview,null);assert.ok(HOLD_SOURCE_REVIEW.institutional_buying.blockers.includes('definition'));
 assert.throws(()=>assertNotPendingOfficialCollection('vxn'));
 assert.match(markdownPlan(p),/원천 검토 2026-12-27/);
});
test('device/account readiness checklist provides blank future evidence, not a live run or completed review',()=>{
 const p=reviewPlan(ledger);assert.equal(p.preflight.length,12);
 assert.equal(new Set(p.preflight.map(x=>x.id)).size,12);
 for(const x of p.preflight){assert.equal(x.state,'D08 승인 · 실검증 미실시');assert.equal(x.result,null);assert.equal(x.evidence,null);}
 assert.equal(p.personalAccountVerificationHold,44);assert.equal(p.realEnvironmentVerificationHold,59);assert.equal(p.comparisonFields,354);
 assert.match(markdownPlan(p),/실제 사용환경·계정 준비 체크/);assert.match(markdownPlan(p),/로그아웃·계정 변경/);
});
test('four issuer holdings candidates are separate from seventeen indicator collection holds and never activated',()=>{
 const p=reviewPlan(ledger),etfs=p.items.filter(i=>i.etfSourceReview);
 assert.equal(p.sourceReviewCount,17);assert.equal(p.etfSourceReviewCount,4);
 assert.deepEqual(etfs.map(x=>x.etfSourceReview.ticker).sort(),['DIA','QQQ','SOXX','SPY']);
 for(const x of etfs){const e=x.etfSourceReview;assert.equal(e.status,'hold');assert.equal(e.checkedOn,'2026-12-27');assert.ok(e.url.startsWith('https://')&&e.terms.startsWith('https://'));assert.match(e.historyRestriction,/일간\/오늘 구성/);assert.equal(x.sourceReview,null);assert.equal(x.sideBySide.review,'미실시');}
 assert.match(markdownPlan(p),/ETF 원천 후보 검토 2026-12-27/);
 assert.equal(p.realEnvironmentVerificationHold,59);assert.equal(p.officialCollectionHold,17);
});

const d08=JSON.parse(readFileSync(new URL('../docs/phase15-d08-evidence-20261228.json',import.meta.url),'utf8'));
test('B101 actual evidence transcription exposes 59 exact partial-evidence rows while all 354 acceptance fields stay blank',()=>{
 const p=reviewPlan(ledger,{d08Evidence:d08});
 assert.equal(p.total,59);assert.equal(p.comparisonFields,354);assert.equal(p.officialCollectionHold,17);
 assert.deepEqual(p.d08ObservedSummary,{total:59,criteria:6,slots:354,slotsWithEvidence:213,bothPresence:57,investlabPresence:59,dateLabels:{match:32,different:14,notComparable:1},numberDisplay:{match:9,different:3,notComparable:2,notChecked:33},longCharts:{present:32,absent:15},ownerIndicators:{partial:19,nonpartial:23,public:5},finalParityAccepted:0,slotsWithoutEvidence:141});
 const observed=id=>p.items.find(x=>x.id===id).d08Observed;
 assert.equal(observed('cdx_ig').checks.history_reference.code,'investlab-segmented-cdx-long-chart');
 assert.equal(observed('cdx_hy').numericDisplay.code,'display-different');
 assert.equal(observed('fed_target_range').checks.storage.code,'owner-nonpartial-restore');
 assert.equal(observed('fed_target_range').dateLabel.code,'different');
 assert.equal(observed('watchlist').checks.storage.code,'watchlist-reversible-save-restore');
 assert.equal(observed('contracts_table').checks.value_source.code,'contract-quarter-labels-price-cells-missing');
 assert.equal(observed('heatmap_qqq').checks.history_reference.code,'tracker-tabs-present-composition-unchecked');
 assert.equal(observed('update_status').checks.presence.code,'investlab-present-tracker-unconfirmed');
 assert.equal(observed('nasdaq100_growth_margin').dateLabel.code,'not-comparable');
 assert.ok(p.items.every(x=>x.d08Observed.status==='부분 실증 근거 · 수용 미판정'&&x.sideBySide.review==='미실시'&&x.checks.every(c=>c.review==='실대조 미실시'&&c.trackerEvidence===null&&c.investlabEvidence===null)));
 assert.match(markdownPlan(p),/부분 근거 포함 213칸, 근거 없음 141칸 · 완전 수용 0\/59/);
 assert.match(markdownPlan(p),/원본 가격 숫자 11셀 미연결/);
 assert.match(markdownPlan(p),/수용 점수나 354칸 실대조 완료 수가 아니다/);
});
test('B101 immutable transcription rejects omitted/foreign IDs, injected data, count-preserving coordinate swaps and acceptance claims',()=>{
 for(const mutate of [
  e=>e.items.pop(),
  e=>e.items[0].id=e.items[1].id,
  e=>e.items[0].id='gold',
  e=>e.items[0].rawValue='123',
  e=>e.items[0].storage='owner-verified-rls',
  e=>e.items.find(x=>x.id==='cdx_ig').history_reference='investlab-long-chart-present',
  e=>{const a=e.items.find(x=>x.id==='sp500'),b=e.items.find(x=>x.id==='btc');[a.numericDisplay,b.numericDisplay]=[b.numericDisplay,a.numericDisplay];},
  e=>e.finalParityAccepted=59,
  e=>e.transcriptionOnly=false,
  e=>e.testedSha='0'.repeat(40)
 ]){const data=structuredClone(d08);mutate(data);assert.throws(()=>reviewPlan(ledger,{d08Evidence:data}),/D08 실제 기록 전사 계약 불일치/);}
});
const b104=JSON.parse(readFileSync(new URL('../docs/phase15-d08-comparison-20261228-b104.json',import.meta.url),'utf8'));
test('B104 supplemental evidence covers exactly 47 numeric candidates and 59 update rows without acceptance promotion',()=>{
 const p=reviewPlan(ledger,{d08Evidence:d08,d08Comparison:b104});
 assert.equal(p.d08ObservedSummary.slotsWithEvidence,213);assert.equal(p.d08ComparisonSummary.finalParityAccepted,0);
 assert.deepEqual(p.d08ComparisonSummary.newNumeric,{'exact-display-match':9,'display-different':5,'rounded-display-compatible':10,'not-comparable':7,'partial-forecast-fields-compared':2});
 assert.deepEqual(p.d08ComparisonSummary.allNumeric,{'exact-display-match':11,'display-different':7,'rounded-display-compatible':11,'not-comparable':7,'partial-forecast-fields-compared':2,'display-match':9});
 assert.deepEqual(p.d08ComparisonSummary.allDates,{'label-match':31,different:15,'not-comparable':1});
 assert.ok(p.items.every(x=>x.d08Comparison.update&&x.checks.every(c=>c.review==='실대조 미실시')&&x.sideBySide.review==='미실시'));
 assert.equal(p.items.find(x=>x.id==='fear_greed').d08Comparison.date.result,'different');
 assert.match(markdownPlan(p),/추가 실제 부분 근거 \(B104/);
 for(const mutate of [x=>x.numeric.pop(),x=>x.numeric[0].rawValue=1,x=>x.acceptance=59,x=>x.update[0].daily=false]){
  const copy=structuredClone(b104);mutate(copy);assert.throws(()=>reviewPlan(ledger,{d08Evidence:d08,d08Comparison:copy}),/D08 실제 기록 전사 계약 불일치/);
 }
});
const b105=JSON.parse(readFileSync(new URL('../docs/phase15-d08-runtime-20261228-b105.json',import.meta.url),'utf8'));
test('B105 runtime covers all own interpretation/update rows without modifying earlier evidence or acceptance, and emits traceable residual lanes',()=>{
 const p=reviewPlan(ledger,{d08Evidence:d08,d08Comparison:b104,d08Runtime:b105});
 assert.equal(p.total,59);assert.equal(p.comparisonFields,354);assert.equal(p.officialCollectionHold,17);
 assert.equal(p.d08ObservedSummary.slotsWithEvidence,213);
 assert.deepEqual(p.d08RuntimeSummary.coverage,{presence:59,value_source:49,history_reference:53,interpretation:59,update:59,storage:49});
 assert.equal(p.d08RuntimeSummary.slotsWithEvidence,328);assert.equal(p.d08RuntimeSummary.slotsWithoutEvidence,26);
 assert.equal(p.d08RuntimeSummary.fullParityAccepted,0);assert.deepEqual(p.d08RuntimeSummary.supplementGold,{interpretation:true,update:true});
 assert.equal(p.d08RuntimeSummary.ownerRestore,42);assert.equal(p.d08RuntimeSummary.boardRestore,2);assert.equal(p.d08RuntimeSummary.watchlistCount,4);
 assert.ok(p.items.every(x=>x.d08Runtime.interpretation.verifiedOwnDisplay&&x.d08Runtime.update.crossCheck&&x.d08Runtime.formalAcceptance===false&&x.sideBySide.review==='미실시'&&x.checks.every(c=>c.review==='실대조 미실시'&&c.trackerEvidence===null&&c.investlabEvidence===null)));
 assert.equal(p.items.filter(x=>x.d08Runtime.update.dailyReview).length,47);
 assert.equal(p.items.filter(x=>x.d08Runtime.update.separateEvidence).length,12);
 const lane=id=>p.d08Residual.lanes.find(x=>x.id===id);
 assert.equal(lane('display-basis').count,16);assert.equal(lane('date-basis').count,16);
 assert.equal(lane('definition-confirmation').count,47);
 assert.equal(lane('long-history-gap').count,15);assert.equal(lane('direct-source-hold').count,17);
 assert.deepEqual(p.d08Residual.longHistoryRightsOverlap,lane('long-history-gap').ids);
 assert.deepEqual(p.d08Residual.heldWithExistingLongChart,['cdx_hy','cdx_ig']);
 assert.equal(lane('section-comparison').count,12);
 assert.deepEqual(['missing-value-evidence','missing-history-evidence','missing-storage-evidence'].map(id=>lane(id).count),[10,6,10]);
 assert.equal(lane('other-device-owner').count,44);
 assert.match(markdownPlan(p),/부분\/한쪽 화면 관찰 포함 328칸, 부분 근거 미기록 26칸/);
 assert.match(markdownPlan(p),/장기 차트 미표시와 직접 정기 보류 교집합 15개/);
 assert.match(markdownPlan(p),/완전 수용 0\/59/);
});
test('B105 exact runtime metadata is immutable; mutation, wrong evidence edition or acceptance injection fails closed',()=>{
 for(const mutate of [
  x=>x.interpretations.pop(),x=>x.updates[0].id='gold',x=>x.sectionGuidance[0].exact=false,
  x=>x.updates[0].safe=false,x=>x.updates[0].rawValue='123',
  x=>x.ownerRestore.connected=43,x=>x.formalAcceptance=59,x=>x.testedCommit='0'.repeat(40),
  x=>{const a=x.updates[0],b=x.updates[1];[a.id,b.id]=[b.id,a.id];}
 ]){
  const copy=structuredClone(b105);mutate(copy);
  assert.throws(()=>reviewPlan(ledger,{d08Evidence:d08,d08Comparison:b104,d08Runtime:copy}),/D08 실제 기록 전사 계약 불일치/);
 }
 assert.throws(()=>reviewPlan(ledger,{d08Evidence:d08,d08Runtime:b105}),/D08 실제 기록 전사 계약 불일치/);
});

test('B107 residual lanes carry exact item-specific actionable coordinates without changing evidence or acceptance',()=>{
 const p=reviewPlan(ledger,{d08Evidence:d08,d08Comparison:b104,d08Runtime:b105});
 const lane=id=>p.d08Residual.lanes.find(x=>x.id===id);
 for(const [id,count] of [['display-basis',16],['date-basis',16],['long-history-gap',15],['section-comparison',12]]){
  const l=lane(id);assert.equal(l.itemActions.length,count);
  assert.deepEqual(l.itemActions.map(a=>a.id),l.ids);
  assert.ok(l.itemActions.every(a=>a.basis&&a.next&&a.state==='미해결 · 신규 원천/수용 승인 아님'));
 }
 assert.equal(lane('display-basis').itemActions.find(x=>x.id==='tga').basis,'h41-weekly-source-lineage');
 assert.match(lane('display-basis').itemActions.find(x=>x.id==='dram_price').next,/USD 칩 현물/);
 assert.match(lane('date-basis').itemActions.find(x=>x.id==='nasdaq100_growth_margin').next,/TTM/);
 assert.match(lane('long-history-gap').itemActions.find(x=>x.id==='vix').next,/전체 재수집 금지/);
 assert.match(lane('section-comparison').itemActions.find(x=>x.id==='contracts_table').next,/11개 미연결/);
 assert.match(lane('section-comparison').itemActions.find(x=>x.id==='heatmap_soxx').next,/SOX와 구별/);
 assert.match(markdownPlan(p),/\x60tga\x60: h41-weekly-source-lineage/);
 assert.equal(p.comparisonFields,354);assert.equal(p.d08RuntimeSummary.fullParityAccepted,0);
 assert.ok(p.items.every(x=>x.checks.every(c=>c.review==='실대조 미실시'&&c.trackerEvidence===null&&c.investlabEvidence===null)));
});

test('B108 read-only display recheck is separate evidence, covers all residual lanes and preserves 354 undecided fields',()=>{
 const p=reviewPlan(ledger,{d08Evidence:d08,d08Comparison:b104,d08Runtime:b105}),s=p.d08TrackerRecheckSummary;
 assert.equal(s.numeric,16);assert.equal(s.dates,16);assert.equal(s.history,15);assert.equal(s.sections,12);
 assert.equal(s.etfTabs,4);assert.equal(s.contractRangeCells,11);assert.equal(s.contractUnannouncedCells,1);
 assert.deepEqual(s.chartCounts,{'expanded-only':7,'chart-visible':7,placeholder:1});
 assert.equal(s.formalSlots,354);assert.equal(s.formalAcceptance,0);assert.equal(s.newObservationsStored,0);
 assert.equal(s.independentFetchSuccessVerified,false);assert.equal(s.sourceRawCopied,false);
 const get=id=>p.items.find(x=>x.id===id).d08TrackerRecheck;
 assert.equal(get('bank_reserves').numeric.code,'different-same-label-date');
 assert.equal(get('srf').numeric.code,'definition-gap');assert.match(get('fear_greed').date,/관측일 다름/);
 assert.equal(get('hbm_price').history.code,'placeholder');assert.match(get('heatmap_soxx').section,/33 중 상위 25/);
 assert.match(get('contracts_table').section,/11 수치 범위와 1 미공표/);
 assert.equal(p.items.filter(x=>x.d08TrackerRecheck).length,42);
 assert.ok(p.items.every(x=>x.checks.length===6&&x.checks.every(c=>c.review==='실대조 미실시'&&c.trackerEvidence===null&&c.investlabEvidence===null)));
 assert.equal(p.d08RuntimeSummary.slotsWithEvidence,328);assert.equal(p.d08RuntimeSummary.fullParityAccepted,0);
 assert.match(markdownPlan(p),/B108 실제 트래커 읽기 전용 재대조/);
});
