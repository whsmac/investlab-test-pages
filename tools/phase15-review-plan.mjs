// Local developer-only worksheet generator. Reads the official-progress ledger and registry;
// never loads market observations, touches an account, changes a verdict or publishes a site.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {INDICATORS,SECTIONS,PERIODS} from '../src/market/phase15-registry.mjs';
import {officialHold} from '../src/market/phase15-collection-policy.mjs';
import {BOARD_M2_RECEIPTS} from '../src/market/phase15-m2-receipts.mjs';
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
const scope=id=>['vix','vxn'].includes(id)?'오프라인 연구 한정':(id==='hy_spread'||id==='margin_debt')?'자동수집·DB 저장 권리 제한':officialHold(id)?'신규 누락자료 수집 Hansuk 결정 대기':'기존 승인·원천 권리 범위만';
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
   evidence.indicatorCount!==48||evidence.sectionCount!==11||evidence.statusCount!==60||evidence.officialHolds!==10||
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
 byId.set('update_status',{...meta,checks:{presence:'60개 상태 행 표시(보조 금 포함)',update:'10개 공식 보류 및 읽기/수집 기록 분리 표시 · 실제 이벤트 미확인'}});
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
export function reviewPlan(markdown,{publishedSmoke=null,m2Storage=null}={}){
 const prechecks=existingPrechecks(publishedSmoke),privateStorage=existingM2Storage(m2Storage);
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
   collectionHold:!!hold,precheck:prechecks.get(x.id)||null,privateStoragePrecheck:x.id==='m2'?privateStorage:null,
   // These start blank on every generated plan. No synthetic or inferred result is carried
   // into acceptance, even though every item is registered in the source inventory.
   checks:CHECKS.map(c=>({id:c.id,label:c.label,review:'실대조 미실시',asOf:null,trackerEvidence:null,investlabEvidence:null,source:null,notes:null})),
   sideBySide:{review:'미실시',date:null,reviewer:null}};
 }).sort((a,b)=>a.priority-b.priority);
 return {checklist,total:items.length,officialCollectionHold:items.filter(i=>i.collectionHold).length,criteria:CHECKS.length,comparisonFields:items.length*CHECKS.length,existingPublishedPrechecks:items.filter(i=>i.precheck).length,existingPrivateStoragePrechecks:items.filter(i=>i.privateStoragePrecheck).length,
  warning:'대장 현재 상태를 읽는 검토표. 합성 테스트·등록·권리 제한·후보 자료는 수용 판정이 아니다. 실제 트래커와 InvestLab 대조 및 원천·저장 증거 전 완료로 표시하지 않는다. 제한 원천 신규 수집 금지. 개인 정보·원문·자격증명을 GitHub에 저장하지 않는다.',items};
}
export function markdownPlan(plan){
 const escape=s=>String(s).replaceAll('|','\\|').replaceAll('\n',' ');
 const headings=CHECKS.map(c=>c.label);
 const out=['# 1.5단계 실대조 검토표 (로컬 생성)','',plan.warning,'','확정 체크리스트: '+plan.checklist,'',
  '| 항목 (화면 위치) | 대장 상태·판정 | '+headings.join(' | ')+' | 나란히 검토 | 권리/잔여 |',
  '|---|---|'+headings.map(()=>'---|').join('')+'---|---|'];
 for(const x of plan.items)out.push('| '+escape(x.label)+' (`'+x.anchor+'`) | '+escape(x.recordedState+' / '+x.recordedVerdict)+' | '+CHECKS.map(c=>escape('미실시'+(x.precheck?.checks[c.id]?' · 사전 근거: '+x.precheck.checks[c.id]:'')+(c.id==='storage'&&x.privateStoragePrecheck?' · 별도 저장 근거: '+x.privateStoragePrecheck.note:''))).join(' | ')+' | 미실시 | '+escape(x.scope+' · '+x.remaining+(x.precheck?' · 사전 근거 '+x.precheck.evidenceDateKst+(x.precheck.asOf?' / 관측 '+x.precheck.asOf:'')+' / '+(x.precheck.sourceUrl||x.precheck.artifactUrl):'')+(x.privateStoragePrecheck?' · 저장 식별 확인 '+x.privateStoragePrecheck.metadataCheckedOn+' / 이전 검증 '+x.privateStoragePrecheck.priorVerifiedOn+' / '+x.privateStoragePrecheck.sourceUrl:''))+' |');
 return out.join('\n')+'\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const plan=reviewPlan(readFileSync(new URL('../docs/phase15-parity-progress-20261226.md',import.meta.url),'utf8'),{publishedSmoke:JSON.parse(readFileSync(new URL('../docs/phase15-existing-published-smoke-20261227.json',import.meta.url),'utf8')),m2Storage:JSON.parse(readFileSync(new URL('../docs/phase15-existing-m2-storage-20261227.json',import.meta.url),'utf8'))});
 process.stdout.write(process.argv.includes('--json')?JSON.stringify(plan,null,2)+'\n':markdownPlan(plan));
}
