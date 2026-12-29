import {validateD08Evidence,validateD08Comparison,validateD08Runtime} from './phase15-d08-evidence.mjs';
import {d08ResidualQueue} from './phase15-d08-residual.mjs';
import {trackerRecheck} from './phase15-d08-tracker-recheck.mjs';
import {priorityBatch,priorityBatchMarkdown} from './phase15-priority-batch.mjs';
import {TRACKER_FACT_RECEIPTS} from '../src/market/phase15-tracker-fact-receipts.mjs';
// Local developer-only worksheet generator. Reads the official-progress ledger and registry;
// never loads market observations, touches an account, changes a verdict or publishes a site.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {INDICATORS,SECTIONS,PERIODS} from '../src/market/phase15-registry.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {collectionPlan} from '../src/market/phase15-recurring-policy.mjs';
import {officialHold} from '../src/market/phase15-collection-policy.mjs';
import {OFFICIAL_GAP_KEYS,OFFICIAL_GAP_IDS} from '../src/market/phase15-official-gap-keys.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {BOARD_M2_RECEIPTS} from '../src/market/phase15-m2-receipts.mjs';
import {etfSourceReview} from './phase15-etf-source-review.mjs';
import {holdSourceReview} from '../src/market/phase15-hold-source-review.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

export const CHECKS=Object.freeze([
 ['presence','화면에 항목 존재'],
 ['value_source','현재값·기준일·출처'],
 ['history_reference','이력·지원 기간·그래프·참조선·구간 (원본에 이력 존재 시)'],
 ['interpretation','해석 문구·브리핑'],
 ['update','갱신 주기·실패·지연'],
 ['storage','단일 수집/저장 경로·기존 저장본 재사용·이력 복원']
].map(([id,label])=>Object.freeze({id,label})));
const checklist='https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-25-tracker-parity-checklist-20261225.md';
const inventory=[...INDICATORS.filter(x=>x.group!=='supplement').map(x=>({...x,anchor:'indicator-'+x.id})),...SECTIONS.map(x=>({...x,anchor:x.id==='update_status'?'phase15Updates':x.id}))];
const scope=id=>id==='vxn'?'오프라인 연구 한정':id==='vix'?'Yahoo Finance ^VIX 개인 일별 수집 · 공용 원표 별도':(id==='hy_spread'||id==='margin_debt')?'자동수집·DB 저장 권리 제한':officialHold(id)?officialHold(id).reason:collectionPlan(id).reason;
// D08 2026-12-28 07:53 KST: approved scope, but these are outstanding evidence requirements, not acceptance results.
// The recorded acceptance cells stay blank; no collector, login or actual UI request is made.
const privateAccountIds=new Set(['fed_assets','fed_treasuries','bank_reserves','tga','m2','us2y','fed_target_range','cpi_headline','cpi_core','ppi_headline','ppi_core','fear_greed','pce_headline','pce_core','sofr','on_rrp','srf','btc','nasdaq100_forward_pe','margin_debt','dram_price','nand_price','watchlist','fed_briefing',...CURATED_REPORT_RECEIPTS.map(r=>r.id),...TRACKER_FACT_RECEIPTS.map(r=>r.id),...RECURRING_RECEIPTS.map(r=>r.id)]);
function executionHolds(id){
 const holds=[{id:'real_environment',state:'D08 승인 · 미검증',reason:'실제 사용환경·형님 트래커 나란히 대조'}];
 if(privateAccountIds.has(id))holds.push({id:'personal_account',state:'D08 승인 · 미검증',reason:'실제 본인 인증·RLS·저장/복원 확인'});
 if(officialHold(id))holds.push({id:'official_collection',state:officialHold(id).state,reason:officialHold(id).reason});
 return holds;
}

// Future sessions only; no actual browser, login, DB or user interaction here.
const readinessChecks=Object.freeze([
 ['capture_context','공통 기준일·KST/ET/거래일, 동일 판본, 브랜치 SHA와 실제 실행 URL(비배포 승인 환경)을 먼저 고정'],
 ['desktop_mobile','Mac/Windows 및 iPad/iPhone에서 화면 폭·글자·터치·스크롤·회전·6개 기간 버튼·탭 이동 점검'],
 ['tracker_identity','트래커 실제 원천 제공자·정확 시리즈/단위/산식·공표 주기·접힌 기준선을 확인; 다른 원천/판본은 불일치로 기록'],
 ['all_periods','1일/1주/1개월/6개월/1년/3년 중 가능한 기간만 쌍으로 비교; 비거래일·정정판·결측/짧은 이력에 근거 없는 값 표시 금지'],
 ['update_failure','기준일·수집시각·공표일 분리; 성공/변경 없음/실패/지연/정의 변경/일부 확인 및 마지막 정상 보존'],
 ['anonymous','로그인 전 개인 관측·판본·관심목록 미노출, 공개 데이터와 보류 안내만'],
 ['owner_read','개인 보관 지표 본인 인증 뒤 exact-key 읽기/원본 이전판 복원/누락 보존; 관리자 SELECT 결과를 사용자 RLS로 대체 금지'],
 ['owner_isolation','별도 승인된 테스트 계정 또는 증거로 타인 읽기 차단 확인; 실제 계정 생성·권한 변경 금지, 환경 없으면 보류'],
 ['session_exit','로그아웃·계정 변경·비동기 조회 중 이탈·탭 이동 때 개인 자료 즉시 해제; 늦게 도착한 응답으로 재표시 금지'],
 ['watchlist','통합원장 기존 관심목록 편집/재진입 후 1.5 읽기 전용 표시 일치 · 본인 계정 실검증 미실시'],
 ['sanitized_evidence','결과 기록은 항목 ID·기준일·출처 URL·판본 식별·성공/실패 사유만; 개인값/계정 ID/토큰/스크린샷은 GitHub 금지'],
 ['reviewer','실제 트래커·개인 사용환경에서 Hansuk 확인 전 수용 판정 금지; 금지 원천은 웹 값 대조/저장 시도 금지']
]);
export const preflightPlan=()=>readinessChecks.map(([id,task])=>({id,task,state:'D08 승인 · 실검증 미실시',result:null,evidence:null}));
const publicRoot='https://whsmac.github.io/investlab-test-pages/';
const knownSources=new Map([
 ['sp500',[publicRoot+'data/market-index-benchmarks.json']],['nasdaq100',[publicRoot+'data/market-index-benchmarks.json']],
 ['us10y',[publicRoot+'data/market-trends-public-review.json']],['wti',[publicRoot+'data/market-trends-public-review.json']],
 ['gold',[publicRoot+'data/market-trends-public-review.json']],
 ['usdkrw',[publicRoot+'data/portfolio-public-history.json',publicRoot+'data/recent-usdkrw-history.json']],
 ['fed_target_range',['https://www.federalreserve.gov/newsevents/pressreleases/monetary20230920a.htm']]
]);
const requiredReads=['data/market-trends-public-review.json','data/market-index-benchmarks.json','data/portfolio-public-history.json','data/recent-usdkrw-history.json','docs/phase2/fomc-source-samples-20261215.json'];
// Existing read-only receipt, not a source authorization, a live status or a reviewer decision.
function existingPrechecks(evidence){
 const byId=new Map();if(evidence===null)return byId;
 const a=evidence?.existingPublishedArtifact,ref='https://github.com/whsmac/investlab-test-pages/actions/runs/';
 const checked=Date.parse(evidence?.checkedAt);
 if(evidence?.format!=='INVESTLAB_PHASE15_EXISTING_PUBLISHED_SMOKE_V1'||!validDay(evidence.evidenceDateKst)||!Number.isFinite(checked)||
   !Number.isSafeInteger(a?.runId)||!Number.isSafeInteger(a?.artifactId)||a?.runUrl!==ref+a.runId||a?.artifactUrl!==ref+a.runId+'/artifacts/'+a.artifactId||
   !Number.isFinite(Date.parse(a.createdAt))||Date.parse(a.createdAt)>checked||evidence.marketObservationValuesStored!==false||evidence.newCollection!==false||evidence.databaseWrites!==0||evidence.finalParityAccepted!==0||
   evidence.indicatorCount!==48||evidence.sectionCount!==11||evidence.statusCount!==60||![10,30,32].includes(evidence.officialHolds)||
   !evidence.inputReads||Object.keys(evidence.inputReads).length!==requiredReads.length||requiredReads.some(p=>evidence.inputReads[p]!==1)||
   !Array.isArray(evidence.records)||evidence.records.length!==knownSources.size)throw Error('기존 게시본 표시 증거 계약 오류');
 const meta={checkedAt:evidence.checkedAt,evidenceDateKst:evidence.evidenceDateKst,artifactUrl:a.artifactUrl,kind:'실제 기존 게시판의 합성 DOM 표시 근거 · 실대조 미실시',collectionTimeVerified:false};
 const seen=new Set();
 for(const r of evidence.records){
  if(!knownSources.has(r?.id)||seen.has(r.id)||!knownSources.get(r.id).includes(r.sourceUrl)||!validDay(r.asOf)||r.asOf>evidence.checkedAt.slice(0,10)||r.displayed!==true||
  !['정상','지연','부분 자료'].includes(r.readStatus)||!Array.isArray(r.periods)||r.periods.length!==PERIODS.length||
  PERIODS.some(p=>r.periods.filter(v=>v.period===p.id).length!==1)||r.periods.some(p=>typeof p.changeDisplayed!=='boolean'||typeof p.chartDisplayed!=='boolean'||p.baseline!==null&&(!validDay(p.baseline)||p.baseline>r.asOf)))throw Error('기존 게시본 관측 표시 근거 오류');
  seen.add(r.id);
  if(r.id==='gold')continue; // not in official denominator
  const changes=r.periods.filter(p=>p.changeDisplayed).length,charts=r.periods.filter(p=>p.chartDisplayed).length;
  byId.set(r.id,{...meta,asOf:r.asOf,sourceUrl:r.sourceUrl,readStatus:r.readStatus,periods:r.periods.map(p=>({period:p.period,changeDisplayed:p.changeDisplayed,chartDisplayed:p.chartDisplayed,baseline:p.baseline})),checks:{
   presence:'실제 보관본 합성 DOM 카드 확인',
   value_source:'보관 관측값·기준일·출처 링크 표시 확인 (값 대조 아님)',
   history_reference:'차트 '+charts+'/6 · 변화 '+changes+'/6 표시 (트래커 참조선 미대조)',
   update:'보관본 읽기 '+r.readStatus+' · 실제 수집 기록 미확인',
   storage:'기존 게시본 1회 읽기 · 실제 저장/복원 수용 미실시'
  }});
 }
 const summary=evidence.partialMarketSummary;
 if(summary&&validDay(summary.current)&&validDay(summary.baseline)&&summary.baseline<summary.current&&summary.current<=evidence.checkedAt.slice(0,10)){
  byId.set('market_summary',{...meta,asOf:summary.current,baseline:summary.baseline,checks:{presence:'기존 종가 요약 영역 확인',interpretation:'기존 지수 종가 부분 요약 표시 · 뉴스/원인 미대조'}});
 }
 byId.set('update_status',{...meta,checks:{presence:'60개 상태 행 표시(보조 금 포함)',update:evidence.officialHolds+'개 당시 공식 보류 및 읽기/수집 기록 분리 표시 · 실제 이벤트 미확인'}});
 return byId;
}
// Prior storage validation is neither a displayed value nor the current user's RLS test.
function existingM2Storage(e){
 if(e===null)return null;
 const v=e?.previousEvidence;
 if(e?.format!=='INVESTLAB_PHASE15_EXISTING_M2_STORAGE_V1'||e.id!=='m2'||
    !validDay(e.metadataCheckedOn)||!validDay(e.priorVerifiedOn)||e.priorVerifiedOn>e.metadataCheckedOn||
    e.priorVerificationUrl!==BOARD_M2_RECEIPTS[0].receipt||
    e.metadataMatched!==true||e.documentCount!==BOARD_M2_RECEIPTS.length||e.ownerCount!==1||e.revision!==1||
    e.lastStoredReleaseDate!==BOARD_M2_RECEIPTS.at(-1).releaseDate||e.lastStoredReleaseDate>e.priorVerifiedOn||
    e.newCollection!==false||e.databaseWrites!==0||e.ownerIdentifiersStored!==false||e.observationValuesStored!==false||
    e.actualOwnerRlsVerified!==false||e.actualPhase15DisplayVerified!==false||e.finalParityAccepted!==0||
    !v||Object.values(v).some(n=>!Number.isSafeInteger(n)||n<0)||
    v.releaseCount!==37||v.observationMonths!==53||v.storedRows!==629||v.firstOccurrences!==v.observationMonths||
    v.revised+v.unchanged+v.firstOccurrences!==v.storedRows)throw Error('기존 M2 저장 근거 계약 오류');
 return {metadataCheckedOn:e.metadataCheckedOn,priorVerifiedOn:e.priorVerifiedOn,sourceUrl:e.priorVerificationUrl,
    lastStoredReleaseDate:e.lastStoredReleaseDate,documentCount:e.documentCount,
    actualOwnerRlsVerified:false,actualPhase15DisplayVerified:false,
    note:'기존 저장 문서 2건 식별 확인 · 이전 저장 검증 발표판 '+v.releaseCount+'개 / 관측월 '+v.observationMonths+'개 / 행 '+v.storedRows+'개 · 본인 RLS 및 1.5 실화면 미검증'};
}
// Batch 06's already verified identity manifest; only metadata, not a fresh read of TEST.
const recordedStorageProof=Object.freeze({
 h41:'https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-937-939-fed-observations-20261221.md',
 treasury:'https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-926-927-treasury-history-private-intake-20261221.md'
});
function earlierArchiveStorage(){
 const result=new Map();
 for(const id of ['fed_assets','bank_reserves','tga','us2y']){
  const k=ARCHIVE_KEYS.filter(x=>x.id===id).sort((a,b)=>a.first.localeCompare(b.first));
  const treasury=id==='us2y',count=k.reduce((n,x)=>n+x.count,0);
  if(k.length!==(treasury?8:id==='bank_reserves'?2:1)||count!==(treasury?6242:1252)||
   k.some((x,i)=>x.revision!==1||!validDay(x.first)||!validDay(x.last)||x.first>x.last||i&&x.first<=k[i-1].last))throw Error('기존 개인 보관 식별 근거 불일치');
  const gaps=treasury?[{after:k[6].last,before:k[7].first,reason:'2024~2025 명목 원천 저장 공백'}]:[];
  result.set(id,{metadataCheckedOn:'2026-12-26',priorVerifiedOn:'2026-12-21',sourceUrl:treasury?recordedStorageProof.treasury:recordedStorageProof.h41,
   documentCount:k.length,sourceRowCount:count,sourceCoverage:{first:k[0].first,last:k.at(-1).last,gaps},
   actualOwnerRlsVerified:false,actualPhase15DisplayVerified:false,
   note:'기존 '+k.length+'문서 / '+count.toLocaleString('ko-KR')+' 원천 행 · '+(treasury?'2 Yr 유효값·최종 유효일 미확인, 2024~2025 보관 공백':'수요일 USD 백만 잔액')+' · 본인 RLS 및 1.5 실화면 미검증'});
 }
 return result;
}
export function reviewPlan(markdown,{publishedSmoke=null,m2Storage=null,includeEarlierPrivateStorage=false,includeOfficialGapStorage=false,includeRecurringStorage=false,d08Evidence=null,d08Comparison=null,d08Runtime=null}={}){
 const runtime=d08Runtime===null?null:validateD08Runtime(d08Runtime,d08Evidence,d08Comparison);
 const comparison=d08Comparison===null?null:validateD08Comparison(d08Comparison,d08Evidence);
 const d08=d08Evidence===null?null:validateD08Evidence(d08Evidence);
 const prechecks=existingPrechecks(publishedSmoke),privateStorage=includeEarlierPrivateStorage?earlierArchiveStorage():new Map(),m2=existingM2Storage(m2Storage);
 const officialStorage=new Map(),recurringStorage=new Map();
 if(includeRecurringStorage){
  for(const id of new Set(RECURRING_RECEIPTS.map(k=>k.id))){
   const keys=RECURRING_RECEIPTS.filter(k=>k.id===id);if(keys.some(k=>k.recurring!==true||!validDay(k.retrievedOn)||!Number.isInteger(k.count)||k.count<1||!Number.isInteger(k.missing)||k.missing<0||k.missing>k.count))throw Error('정기 저장 검증 기록 오류');
   recurringStorage.set(id,{verifiedOn:keys.at(-1).retrievedOn,documentCount:keys.length,rows:keys.reduce((n,k)=>n+k.count,0),missing:keys.reduce((n,k)=>n+k.missing,0),sources:[...new Set(keys.map(k=>k.url))],actualOwnerRlsVerified:false,actualPhase15DisplayVerified:false,note:'정기수집 경로 실제 저장/readback '+keys.length+'문서 / '+keys.reduce((n,k)=>n+k.count,0)+' 보관행(수정판 포함) · 본인 실계정 대조 미실시',receipt:'docs/phase15-recurring-collection-20261227.md'});
  }
 }
 if(includeOfficialGapStorage){
  if(OFFICIAL_GAP_KEYS.length!==18||OFFICIAL_GAP_IDS.length!==9||OFFICIAL_GAP_KEYS.reduce((n,k)=>n+k.count,0)!==940)throw Error('1회 저장 근거 불일치');
  for(const id of OFFICIAL_GAP_IDS){const keys=OFFICIAL_GAP_KEYS.filter(k=>k.id===id);officialStorage.set(id,{verifiedOn:'2026-12-27',documentCount:keys.length,rows:keys.reduce((n,k)=>n+k.count,0),missing:keys.reduce((n,k)=>n+k.missing,0),sources:[...new Set(keys.map(k=>k.url))],actualOwnerRlsVerified:false,actualPhase15DisplayVerified:false,note:'1회 보강 실제 저장/readback '+keys.length+'문서 / '+keys.reduce((n,k)=>n+k.count,0)+'행 · 본인 실계정 대조 미실시',receipt:'docs/phase15-official-gap-intake-20261227.md'});}
 }
 if(m2)privateStorage.set('m2',m2);
 if(typeof markdown!=='string')throw Error('패리티 진행 대장 필요');
 const records=new Map();
 for(const line of markdown.split(/\r?\n/)){
  if(!line.startsWith('|'))continue;
  const match=line.match(/^\|\s*(.*?)\s*\(`([a-z0-9_]+)`\)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*$/);
  if(!match)continue;
  const [,label,id,state,blocker,verdict]=match;
  if(records.has(id))throw Error('대장 항목 중복 '+id);
  if(!state||!blocker||!verdict)throw Error('대장 필드 누락 '+id);
  records.set(id,{label,state,blocker,verdict});
 }
 if(records.size!==inventory.length||inventory.some(x=>!records.has(x.id)))throw Error('확정 59개와 대장 불일치');
 const items=inventory.map(x=>{
  const row=records.get(x.id),hold=officialHold(x.id),priority=row.state==='기존 공용 읽기'?1:row.state==='과거 표본 읽기'||row.state.startsWith('본인 조건부 읽기')?2:3;
  return {id:x.id,label:x.label,anchor:x.anchor,priority,recordedState:row.state,recordedVerdict:row.verdict,remaining:row.blocker,scope:scope(x.id),
   collectionHold:!!hold,collectionPlan:x.group?collectionPlan(x.id):null,sourceReview:holdSourceReview(x.id),etfSourceReview:etfSourceReview(x.id),executionHolds:executionHolds(x.id).map(h=>runtime&&['real_environment','personal_account'].includes(h.id)?{...h,state:'D08 승인 · 부분 실증/잔여 확인'}:h),precheck:prechecks.get(x.id)||null,privateStoragePrecheck:privateStorage.get(x.id)||null,officialStoragePrecheck:officialStorage.get(x.id)||null,recurringStoragePrecheck:recurringStorage.get(x.id)||null,
   // These start blank on every generated plan. No synthetic or inferred result is carried
   // into acceptance, even though every item is registered in the source inventory.
   checks:CHECKS.map(c=>({id:c.id,label:c.label,review:'실대조 미실시',asOf:null,trackerEvidence:null,investlabEvidence:null,source:null,notes:null})),
   sideBySide:{review:'미실시',date:null,reviewer:null},d08Observed:d08?.byId.get(x.id)||null,d08Comparison:comparison?.byId.get(x.id)||null,d08Runtime:runtime?.byId.get(x.id)||null};
 }).sort((a,b)=>a.priority-b.priority);
 const residual=runtime?d08ResidualQueue(items):null, recheck=residual?trackerRecheck(residual):null;
 if(recheck)for(const item of items)item.d08TrackerRecheck=recheck.byId.get(item.id)||null;
 return {checklist,d08TrackerRecheckSummary:recheck?.summary||null,d08ObservedSummary:d08?.summary||null,d08ComparisonSummary:comparison?.summary||null,d08RuntimeSummary:runtime?.summary||null,d08Residual:residual,total:items.length,officialCollectionHold:items.filter(i=>i.collectionHold).length,personalAccountVerificationHold:items.filter(i=>i.executionHolds.some(h=>h.id==='personal_account')).length,realEnvironmentVerificationHold:items.filter(i=>i.executionHolds.some(h=>h.id==='real_environment')).length,criteria:CHECKS.length,comparisonFields:items.length*CHECKS.length,sourceReviewCount:items.filter(i=>i.sourceReview).length,etfSourceReviewCount:items.filter(i=>i.etfSourceReview).length,preflight:preflightPlan(),recurringStoragePrechecks:items.filter(i=>i.recurringStoragePrecheck).length,officialStoragePrechecks:items.filter(i=>i.officialStoragePrecheck).length,existingPublishedPrechecks:items.filter(i=>i.precheck).length,existingPrivateStoragePrechecks:items.filter(i=>i.privateStoragePrecheck).length,
  warning:'대장 현재 상태를 읽는 검토표. 합성 테스트·등록·권리 제한·후보 자료는 수용 판정이 아니다. 실제 트래커와 InvestLab 대조 및 원천·저장 증거 전 완료로 표시하지 않는다. 제한 원천 신규 수집 금지. 개인 정보·원문·자격증명을 GitHub에 저장하지 않는다.',items};
}
function D08ObservedLine(e,escape){
 if(!e)return '미실시';
 return [...Object.entries(e.checks).filter(([,v])=>v.code!=='not-checked').map(([k,v])=>k+': '+v.note),
  ...(e.dateLabel?[e.dateLabel.note]:[]),...(e.numericDisplay?[e.numericDisplay.note]:[])].map(escape).join(' · ');
}
export function markdownPlan(plan){
 const escape=s=>String(s).replaceAll('|','\\|').replaceAll('\n',' ');
 const headings=CHECKS.map(c=>c.label);
 const d08=plan.d08ObservedSummary;
 const observed=d08?['## 기존 실제 부분 근거 (B99~B101 · 전사, 새 실행/수용 아님)','',
  '59개 × 6기준 = '+d08.slots+'칸 · 부분 근거 포함 '+d08.slotsWithEvidence+'칸, 근거 없음 '+d08.slotsWithoutEvidence+'칸 · 완전 수용 '+d08.finalParityAccepted+'/59.',
  '양쪽 존재 '+d08.bothPresence+'/59 · 기준일 표시 일치/차이/비교불가 '+d08.dateLabels.match+'/'+d08.dateLabels.different+'/'+d08.dateLabels.notComparable+' · 숫자 후보 일치/차이/비교불가/미대조 '+d08.numberDisplay.match+'/'+d08.numberDisplay.different+'/'+d08.numberDisplay.notComparable+'/'+d08.numberDisplay.notChecked+'.',
  '실제 1년·3년 차트 '+d08.longCharts.present+'/47 · 본인 연결 '+(d08.ownerIndicators.partial+d08.ownerIndicators.nonpartial)+'/42 (일부 '+d08.ownerIndicators.partial+').',
  '다음 표의 부분 근거에는 불일치·관측 부재·부분복원도 포함된다. 수용 점수나 354칸 실대조 완료 수가 아니다.','',
  ...plan.items.map(x=>'- '+escape(x.label)+' (`'+x.id+'`): '+D08ObservedLine(x.d08Observed,escape)),'']:[];
 const c=plan.d08ComparisonSummary;
 const supplement=c?['## 추가 실제 부분 근거 (B104 · 수용 아님)','',
  '미대조 33개 및 기존 5개 재확인. 이전 9개 포함 47개 표시 후보 기록, 원천·정의 동일성 미판정.',
  '수치 후보 '+Object.entries(c.allNumeric).map(([k,v])=>k+' '+v).join(' / ')+' · 날짜 '+Object.entries(c.allDates).map(([k,v])=>k+' '+v).join(' / ')+'.',
  '지표 상세 '+c.indicatorDetails+'개 (일반 설명 '+c.genericInterpretation+'개) · 갱신 대장 '+c.ledgerRows+'행 (일일점검 '+c.dailyRows+'행) · Board 선택 보관 '+c.briefingRestored+'건 · 수용 0/59.',
  ...plan.items.map(x=>{const e=x.d08Comparison;return '- '+escape(x.label)+' (`'+x.id+'`): '+escape([e.numeric?e.numeric.comparison+' · '+e.numeric.basis+' · '+e.numeric.edition:null,e.date?e.date.result+' · '+e.date.edition:null,e.interpretation?(e.interpretation.hasGeneric?'일반 설명 관찰':'개별 설명 관찰'):null,e.update?'갱신 대장 행 관찰 · '+(e.update.daily?'일일 점검 근거 표시':'일일 점검 근거 미표시'):null].filter(Boolean).join(' · '));}), '']:[];
 const r=plan.d08RuntimeSummary;
 const runtime=r?['## B105 실제 수정판 검증과 현재 부분 근거 범위','',
  '해석·브리핑 '+r.ownInterpretation+'/59, 개별 갱신 '+r.ownUpdate+'/59 자체 화면 검증 · 보조 금 별도. 본인 42/42, Board 2/2, 기존 관심종목 4개 읽기 전용 확인.',
  '59×6='+r.slots+' 판정칸 중 부분/한쪽 화면 관찰 포함 '+r.slotsWithEvidence+'칸, 부분 근거 미기록 '+r.slotsWithoutEvidence+'칸. B102 당시 '+r.previousSlotsWithEvidence+'칸 보존. 완전 수용 0/59.',
  '기준별 부분 근거: '+Object.entries(r.coverage).map(([k,v])=>k+' '+v+'/59').join(' · ')+'.',
  '신규 원천 수집, 실제 갱신 성공 또는 원본 해석/정의 일치로 환산하지 않는다. 실제 다른 기기·계정 및 권리 문제 별도.','',
  '## 남은 실행 의존성 (중복 가능 · 새 권리/수용 아님)','',
  '장기 차트 미표시와 직접 정기 보류 교집합 '+plan.d08Residual.longHistoryRightsOverlap.length+'개 · 보류 중 기존 장기 차트 존재 '+plan.d08Residual.heldWithExistingLongChart.length+'개(별도 승인 대안·공백/제한 보존). 원천 확보 전 화면 결함으로 간주하지 않는다.',
  ...plan.d08Residual.lanes.flatMap(l=>['- '+escape(l.id)+' '+l.count+'개 ['+escape(l.gate)+']: '+escape(l.task)+' — '+l.ids.map(id=>'`'+id+'`').join(', '),...(l.itemActions||[]).map(a=>'  - `'+a.id+'`: '+escape(a.basis)+' — '+escape(a.next))]),'']:[];
 const recheck=plan.d08TrackerRecheckSummary;
 const actualRecheck=recheck?['## B108 실제 트래커 읽기 전용 재대조 (수용 아님)','',
  '수치/정의/전망 '+recheck.numeric+'개 · 기준일 '+recheck.dates+'개 · 장기 이력 잔여 '+recheck.history+'개 · 부가 화면 '+recheck.sections+'개. ETF 실제 선택 '+recheck.etfTabs+'/4. 계약 범위 '+recheck.contractRangeCells+'개 및 미공표 '+recheck.contractUnannouncedCells+'개 구조 확인.',
  '원본 장기 이력 표시 관찰 '+Object.entries(recheck.chartCounts).map(([k,v])=>k+' '+v).join(' / ')+'. 원표/지원 기간 검증 아님.',
  recheck.note,'',...plan.items.filter(x=>x.d08TrackerRecheck).map(x=>{const v=x.d08TrackerRecheck;return '- `'+x.id+'`: '+escape([v.numeric?.note,v.date,v.history?.note,v.section].filter(Boolean).join(' · '));}),'']:[];
 const out=['# 1.5단계 실대조 검토표 (로컬 생성)','',plan.warning,'','미검증/원천 보류(중복 포함, 수용 결과 아님): 공식 신규 수집 '+plan.officialCollectionHold+'개 추가 수집 보류 / 실제 개인 계정 '+plan.personalAccountVerificationHold+'개 / 실제 환경·나란히 대조 '+plan.realEnvironmentVerificationHold+'개.','','확정 체크리스트: '+plan.checklist,'',
  ...observed,...supplement,...runtime,...actualRecheck,r?'## 실제 사용환경·계정 공식 수용 체크(D08 승인 · 미판정)':'## 실제 사용환경·계정 준비 체크(D08 승인 · 실검증 미실시)','',...plan.preflight.map(x=>'- [ ] '+x.task+' — '+(r?'공식 수용 미판정 · 위 부분 실증 및 잔여 근거 참조':x.state)),'','## 항목별 나란히 비교','',
  '| 항목 (화면 위치) | 대장 상태·판정 | '+headings.join(' | ')+' | 나란히 검토 | 권리/잔여 |',
  '|---|---|'+headings.map(()=>'---|').join('')+'---|---|'];
 for(const x of plan.items)out.push('| '+escape(x.label)+' (`'+x.anchor+'`) | '+escape(x.recordedState+' / '+x.recordedVerdict)+' | '+CHECKS.map(c=>escape((r?'수용 미판정':'미실시')+(x.precheck?.checks[c.id]?' · 사전 근거: '+x.precheck.checks[c.id]:'')+(c.id==='storage'&&x.privateStoragePrecheck?' · 별도 저장 근거: '+x.privateStoragePrecheck.note:'')+(c.id==='storage'&&x.officialStoragePrecheck?' · 1회 저장 근거: '+x.officialStoragePrecheck.note:'')+(c.id==='storage'&&x.recurringStoragePrecheck?' · 정기 경로 저장 근거: '+x.recurringStoragePrecheck.note:''))).join(' | ')+(r?' | 승인 · 부분 실증/수용 미판정 | ':' | 승인 · 실대조 미실시 | ')+escape(x.executionHolds.map(h=>h.state+' — '+h.reason).join(' · ')+' · '+x.scope+' · '+x.remaining+(x.sourceReview?' · 원천 검토 '+x.sourceReview.checkedOn+' · '+x.sourceReview.candidate+' · '+x.sourceReview.definition+' · '+x.sourceReview.rights+' · 필요: '+x.sourceReview.needed+' · '+x.sourceReview.links.join(', '):'')+(x.etfSourceReview?' · ETF 원천 후보 검토 '+x.etfSourceReview.checkedOn+' · '+x.etfSourceReview.issuer+' · '+x.etfSourceReview.holdings+' · '+x.etfSourceReview.rights+' · '+x.etfSourceReview.needs+' · '+x.etfSourceReview.url+' · '+x.etfSourceReview.terms+' · '+x.etfSourceReview.historyRestriction+' · '+x.etfSourceReview.historicalCandidate:'')+(x.precheck?' · 사전 근거 '+x.precheck.evidenceDateKst+(x.precheck.asOf?' / 관측 '+x.precheck.asOf:'')+' / '+(x.precheck.sourceUrl||x.precheck.artifactUrl):'')+(x.privateStoragePrecheck?' · 저장 식별 확인 '+x.privateStoragePrecheck.metadataCheckedOn+' / 이전 검증 '+x.privateStoragePrecheck.priorVerifiedOn+' / '+x.privateStoragePrecheck.sourceUrl:'')+(x.officialStoragePrecheck?' · 1회 저장 '+x.officialStoragePrecheck.verifiedOn+' / '+x.officialStoragePrecheck.receipt+' / '+x.officialStoragePrecheck.sources.join(', '):'')+(x.recurringStoragePrecheck?' · 정기 경로 저장 '+x.recurringStoragePrecheck.verifiedOn+' / '+x.recurringStoragePrecheck.receipt+' / '+x.recurringStoragePrecheck.sources.join(', '):''))+' |');
 return out.join('\n')+'\n';
}
export function loadCurrentReviewPlan(){
 return reviewPlan(readFileSync(new URL('../docs/phase15-parity-progress-20261226.md',import.meta.url),'utf8'),{publishedSmoke:JSON.parse(readFileSync(new URL('../docs/phase15-existing-published-smoke-20261227.json',import.meta.url),'utf8')),m2Storage:JSON.parse(readFileSync(new URL('../docs/phase15-existing-m2-storage-20261227.json',import.meta.url),'utf8')),includeEarlierPrivateStorage:true,includeOfficialGapStorage:true,includeRecurringStorage:true,d08Evidence:JSON.parse(readFileSync(new URL('../docs/phase15-d08-evidence-20261228.json',import.meta.url),'utf8')),d08Comparison:JSON.parse(readFileSync(new URL('../docs/phase15-d08-comparison-20261228-b104.json',import.meta.url),'utf8')),d08Runtime:JSON.parse(readFileSync(new URL('../docs/phase15-d08-runtime-20261228-b105.json',import.meta.url),'utf8'))});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const plan=loadCurrentReviewPlan();
 process.stdout.write(process.argv.includes('--priority-json')?JSON.stringify(priorityBatch(plan),null,2)+'\n':process.argv.includes('--priority')?priorityBatchMarkdown(priorityBatch(plan)):process.argv.includes('--json')?JSON.stringify(plan,null,2)+'\n':markdownPlan(plan));
}
