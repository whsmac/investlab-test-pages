import {reviewExternalOutlookHistory} from '../analysis/phase2-external-outlook-history.mjs';
import {reviewExternalRiskLink} from '../analysis/phase2-external-risk-link.mjs';
import {catalogOverlap,seedBloomberg2027Catalog,reviewExternalScenarioCatalog} from '../analysis/phase2-external-scenario-catalog.mjs';
import {reviewExternalAcquisition} from '../analysis/phase2-external-acquisition.mjs';
import {parseResearchInstant as instant} from '../analysis/phase2-common-contracts.mjs';
const $=id=>document.getElementById(id),consent=$('ecConsent'),cut=$('ecAsOf'),file=$('ecFile'),root=$('ecResults'),status=$('ecStatus'),seed=$('ecSeed');
const section=$('institutionExternalCatalog'),panel=section.querySelector(':scope > details');
const active=()=>!section.hidden&&panel.open;
let epoch=0;
function add(parent,tag,text){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;}
function valid(){const t=instant(cut.value);return active()&&consent.checked&&t!==null&&t<=Date.now()}
function clear(message='자료 미연결'){++epoch;file.value='';root.replaceChildren();status.textContent=message;}
function controls(){cut.disabled=!active()||!consent.checked;file.disabled=!valid();seed.disabled=!valid();}
function reset(){consent.checked=false;cut.value='';clear();controls();}
const classification={'discovery-metadata-only':'기존 출처 등록 기록','synthetic':'합성자료 (기능 검증용)','user-supplied-unverified':'사용자 제공 미검증 자료'};
const labels={'world-growth':'세계 경제성장률','year-end-inflation':'연말 물가상승률'};
const states={'not-checked':'미점검','retry-pending':'재시도 필요','repeated-failure':'반복 실패','rights-blocked':'권리 제한','no-new-release':'신규 발표 없음 (입력 기록)','review-pending':'등록 검토 대기','rejected':'반려','link-reviewed-only':'링크만 검토','metadata-reviewed-locally':'메타데이터 로컬 검토'};
function render(raw,asOf){
 const opts={consent:true,asOf};
 if(raw.format==='INVESTLAB_EXTERNAL_SCENARIO_CATALOG_LOCAL_V1'){
  const r=reviewExternalScenarioCatalog(raw,opts);status.textContent=classification[r.classification]+' · 독립 검증 0건 · 자동수집 미가동';
  add(root,'p','출처 등록 '+r.documents.length+'건 · 기본 전망 '+r.baselines.length+'개 · 위험 연구 '+r.risks.length+'개');
  for(const d of r.documents){const a=add(root,'article','');add(a,'h3',d.id+' · '+d.sourceId);add(a,'p','발표일 '+d.publicationDate+' · 정확한 시각 '+(d.publicationInstant??'미확인'));add(a,'p',d.access==='original-unavailable'?'원문 접근 실패 기록 · 원문/재게재 동일성 미검증':'원문 접근 가능 선언 · 독립 검증 전');add(a,'p','재게재 후보 '+d.candidateLinks.length+'개 · 실제 확보 아님');const link=add(a,'a','원문 링크 (외부 사이트)');link.href=d.originalUrl;link.target='_blank';link.rel='noopener noreferrer';}
  for(const doc of r.documents){
   const m=catalogOverlap(r,doc.id),area=add(root,'details','');
   area.dataset.catalogOverlap=doc.id;
   add(area,'summary',doc.id+' · 지표 연결 '+m.mappings+'건 · 고유 지표 '+m.uniqueIndicators+'개');
   add(area,'p','등록일 '+doc.recordedDate+' · 수치 보류 '+m.withheld+'/'+m.baselineCount+'개 · 재게재 후보는 독립 근거에 포함하지 않습니다.');
   add(area,'p','여러 경로에 연결된 지표입니다. 실제 관측이나 충격 발생 건수를 뜻하지 않습니다.');
   for(const x of m.shared)add(area,'p',x.id+' · '+x.labels.join(' / '));
   for(const url of doc.candidateLinks){
    const link=add(add(area,'p',''),'a',new URL(url).hostname+' · 재게재 후보 (미확인)');
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
  for(const b of r.baselines)add(root,'p',b.year+'년 '+labels[b.metric]+' · '+(b.value===null?'수치 보류 (출처·정의·권리 확인 필요)':String(b.value)+'% (로컬 선언)'));
  const d=add(root,'details','');add(d,'summary','독립 위험 연구 분류 '+r.risks.length+'개');for(const x of r.risks)add(d,'p',x.label+' · '+x.domains.join(', ')+' · '+x.indicators.join(', ')+' · 영향 미검증');
 }else if(raw.format==='INVESTLAB_EXTERNAL_ACQUISITION_LOCAL_V1'){
  const r=reviewExternalAcquisition(raw,opts);status.textContent=classification[r.classification]+' · 실제 확보 0건 · 실제 알림 미가동';
  add(root,'p','연결 요청 '+r.rows.length+'건 · 미연결 문서 '+r.unlinkedDocuments.length+'건');
  for(const x of r.rows){const a=add(root,'article','');add(a,'h3',x.sourceName+' · '+x.requestId);add(a,'p',states[x.status]+' · '+(x.manualReviewCandidate?'수동 검토 후보':'수동 검토 후보 아님'));add(a,'p','발표일 '+x.publicationDate+' · 최근 기록 '+(x.lastAttemptAt??'없음'));add(a,'p','필요 자료: '+x.needed+' · 활용 목적: '+x.purpose);add(a,'p','실제 자료 및 이용권한 미검증 · '+(x.researchMetadataUnresolved?'연구자료 미해결':'입력 검토 상태'));showFollowUp(a,x);showSubmissionHistory(a,x.submissionHistory);if(x.lastFailureReason)add(a,'p','입력 실패 사유: '+x.lastFailureReason);const link=add(a,'a','원문 링크 (외부 사이트)');link.href=x.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';}
 }else if(raw.format==='INVESTLAB_EXTERNAL_OUTLOOK_LOCAL_V1'){
  const r=reviewExternalOutlookHistory(raw,opts);status.textContent=classification[r.classification]+' · 독립 검증 0건 · 실제 모델 미반영';
  add(root,'p','전망 이력 '+r.histories.length+'개 · 비교창 '+r.comparisons.length+'개 · 실제 평가 0건');
  const fmt=x=>x===null?'비교 불가':new Intl.NumberFormat('ko-KR',{maximumFractionDigits:6}).format(x);
  const sl={'local-declaration':'로컬 선언','rights-review':'이용권한 검토 필요','availability-review':'가용시각 검토 필요','ambiguous-publication':'동시 발표 상충'};
  const cl={'local-comparison-only':'로컬 비교','forecast-rights-or-availability-review':'전망 권리·가용시각 검토','forecast-source-identity-review':'복수 출처 동일성 검토 필요','no-release':'발표본 없음','first-edition-missing':'최초 발표본 누락','ambiguous-or-incomplete-editions':'발표본 계보 불완전','cutoff-not-before-first-release':'비교 기준시각 오류','first-release-unavailable':'최초 발표본 이용 불가','forecast-availability-unknown':'전망 가용시각 미확인','no-prior-forecast':'선행 전망 없음','ambiguous-forecast':'전망 상충'};
  showSeriesCoverage(root,r.seriesCoverage,cl);
  showSourceRegister(root,r.sourceRegister);
  showRevisionLeads(root,r.revisionLeads,fmt);
  for(const g of r.histories){const a=add(root,'article','');add(a,'h3',g.institution+' · '+g.seriesId+' · '+g.period+' · '+g.scenario);add(a,'p','원자료 단위: '+g.unit);
   for(const e of g.entries){const d=add(a,'details','');add(d,'summary',(e.role==='first-supplied'?'입력 최초':'입력 수정')+' · '+e.forecastId+' · '+sl[e.status]);add(d,'p','발표 '+e.publishedAt+' · 가용 '+(e.availableAt??'검토시각까지 미확인'));add(d,'p','전망 '+fmt(e.value)+' · 변경 '+fmt(e.change));if(e.assumptionCodes.length||e.removedAssumptions.length)add(d,'p','전제 '+(e.assumptionCodes.join(', ')||'없음')+' · 추가 '+(e.addedAssumptions.join(', ')||'없음')+' · 제외 '+(e.removedAssumptions.join(', ')||'없음'));for(const m of e.marketReaction){const labels={'before-observation-missing':'이전 종가 누락','after-observation-missing':'이후 종가 누락','anchor-close-time-tie':'전망 가용·종가 시각 동일','close-value-missing':'종가 결측','close-availability-unknown':'종가 가용시각 미확인','before-close-not-available-at-anchor':'기준시각 이전 종가 이용 불가','after-close-not-available-at-review':'검토시각 이후 종가 이용 불가','source-mismatch':'종가 출처 불일치','observation-gap-exceeds-seven-days':'관측 간격 7일 초과','non-finite-return':'계산 범위 오류'};add(d,'p',(m.ticker==='NDX'?'나스닥100':'S&P500')+' · '+(m.beforeDate??'미확인')+' ~ '+(m.afterDate??'미확인')+' · '+(m.returnPct===null?'비교 불가':fmt(m.returnPct)+'% (입력 종가 반응)')+' · 인과 미검증');add(d,'p','전망 입력 가용 기준 '+m.anchorAt+' · 이전/이후 간격 '+fmt(m.beforeGapHours)+' / '+fmt(m.afterGapHours)+'시간 · 거래일 연속성·종가 권리 미검증');add(d,'p','이전 종가 가용 '+(m.beforeAvailableAt??'미확인')+' · 이후 종가 가용 '+(m.afterAvailableAt??'미확인'));if(m.reviewReasons.length)add(d,'p','비교 제외: '+m.reviewReasons.map(k=>labels[k]??'검토 필요').join(' / '));}}
  }
  const c=add(root,'details','');add(c,'summary','최초·수정 발표 비교 및 제외 사유');c.dataset.outlookComparisons='local';
  const units={'percent':'%','index-points':'포인트','count':'건','currency':'통화 단위','annualized-percent':'연율 %'};
  for(const x of r.comparisons){
   const a=add(c,'article','');a.dataset.outlookWindow=x.windowId;
   add(a,'h3',x.windowId+' · '+(x.forecastId??'전망 없음')+' · '+(cl[x.status]??'검토 필요'));
   add(a,'p',x.institution+' · '+x.seriesId+' · '+x.period+' · '+x.scenario+' · 기준시각 '+x.cutoffAt);
   if(!x.forecast||!x.first){if(x.status==='forecast-source-identity-review')add(a,'p','기준시각 내 서로 다른 출처 '+x.candidateSourceCount+'개 · 동일 전망 계보 미검증');add(a,'p','비교 수치 보류 · 원문 독립 검증 전');continue;}
   const unit=units[x.unit]??x.unit,errorUnit=['percent','annualized-percent'].includes(x.unit)?'%p':unit;
   add(a,'p','선택 전망 '+fmt(x.forecast.value)+' '+unit+' · 출처 ID '+x.forecast.sourceId+' · 버전 '+x.forecast.sourceVersion);
   add(a,'p','전망 발표 '+x.forecast.publishedAt+' · 가용 '+x.forecast.availableAt);
   const release=(label,v)=>{add(a,'p',label+' '+fmt(v.value)+' '+unit+' · 발표본 '+v.releaseId+' / '+v.edition+'차 · 버전 '+v.sourceVersion);add(a,'p','발표 '+v.publishedAt+' · 가용 '+v.availableAt+' · 전망−실측 '+fmt(v.signedError)+' '+errorUnit+' · 절대오차 '+fmt(v.absoluteError)+' '+errorUnit);};
   if(x.releaseVersionIssue)add(a,'p',x.releaseVersionIssue==='conflict'?'동일 원문·버전의 실측값 상충 · 수정본 비교 보류':'동일 원문·버전 반복 · 별도 수정본 확인 필요');
   release('최초 발표',x.first);
   if(x.latestStatus==='revised'&&x.latest)release('최신 수정 발표',x.latest);
   else add(a,'p',x.latestStatus==='first-only'?'수정 발표본 미입력 · 최초 발표만 비교':'최신 발표 비교 불가 · 이전 값으로 대체하지 않음');
   showPremiseComparison(a,x.revision,fmt,errorUnit);
   const editions=x.revision?.editionSummary;
   if(editions)add(a,'p','최초·선택 전망 고정 · 통계 '+editions.count+'개 판 · 인접 판 오차 개선 방향 반전 '+editions.reversals+'회 · 동률 '+editions.ties+'회 (동률 전후는 반전 제외)');
   add(a,'p','로컬 입력 비교 · 발표본 이용권한 및 원문 독립 검증 전 · 실제 성과 아님');
  }
 }else if(raw.format==='INVESTLAB_EXTERNAL_RISK_LINK_LOCAL_V1'){
  const r=reviewExternalRiskLink(raw,opts);status.textContent=classification[r.classification]+' · 공식 관측자료 독립 검증 전 · 실제 위험점수 미산출';
  add(root,'p','등록 위험 '+r.registeredRiskCount+'개 · 연구 '+r.studiedRiskCount+'개 · 고유 관측 근거 '+r.uniqueEvidenceCount+'개 · 공유 근거 '+r.sharedEvidence.length+'개');
  const st={'not-studied':'미연구','incomplete-local-evidence':'입력 근거 부족','declared-conditions-reviewed':'선언 조건 검토'};
  const roles={leading:'선행',transmission:'전이',mitigation:'완화',counter:'반대'};
  if(r.reusedRegistration)add(root,'p',r.document.id+' · 기존 등록 재사용 · 원문 및 전망 수치 미확인');
  for(const shared of r.sharedEvidence){
   const d=add(root,'details','');d.dataset.sharedEvidence='true';
   add(d,'summary','한 관측 근거를 공유한 경로 '+shared.paths.length+'개 · 중복 합산 제외');
   for(const u of shared.uses)add(d,'p',u.label+' · '+u.indicatorId+' · '+roles[u.role]+' · '+({increasing:'증가',decreasing:'감소',unchanged:'유지'})[u.direction]+' 조건 '+(u.state==='match'?'일치':'불일치'));
  }
  const states={match:'일치',different:'불일치',unknown:'미확인'};
  for(const x of r.rows){const a=add(root,'details','');add(a,'summary',x.label+' · '+st[x.state]);add(a,'p','분야 '+x.domains.join(', ')+' · 지표 '+x.indicators.join(', '));if(x.hypothesis){add(a,'p','가설: '+x.hypothesis);add(a,'p','전이: '+x.transmission);add(a,'p','완화: '+x.mitigation);add(a,'p','긍정적 대안: '+x.positiveAlternative);}for(const c of x.conditions)add(a,'p',c.label+' · '+roles[c.role]+' · '+states[c.state]);if(x.conditions.length)add(a,'p','조건 '+x.conditions.length+'개 · 경로 고유 관측 근거 '+x.uniqueEvidenceCount+'개 (독립 실증 아님)');for(const v of x.reusedIndicators)add(a,'p','역할 중복 지표 '+v.indicatorId+' · '+v.roles.map(k=>roles[k]).join(' / ')+' · 별도 관측 근거로 중복 계산하지 않음');if(x.untestedIndicators.length)add(a,'p','미검토 지표: '+x.untestedIndicators.join(', '));add(a,'p','지수 영향·인과 미검증');}
 }else throw Error('unsupported format');
}
function fail(){root.replaceChildren();file.value='';status.textContent='자료 읽기 실패 · 형식, 이용조건, 기준시각 또는 파일 크기를 확인하세요.';}
consent.addEventListener('change',()=>{if(!consent.checked)reset();else controls()});
cut.addEventListener('input',()=>{clear(valid()?'연구자료를 선택하세요':'유효한 과거 또는 현재 기준시각을 입력하세요');controls()});
$('ecClear').addEventListener('click',reset);
seed.addEventListener('click',()=>{clear();try{if(!valid())throw Error();render(seedBloomberg2027Catalog(),cut.value);
 add(root,'p','기존 위험 경로 연구 JSON을 이 출처와 비교하려면 아래에서 선택하세요. 기존 등록 기록만 재사용하며 원문을 요청하지 않습니다.');
 const label=add(root,'label','SRC-23-004에 로컬 연구 연결 ');
 const input=add(label,'input','');input.type='file';input.accept='.json,application/json';input.id='ecRegisteredStudy';
 input.onchange=async()=>{
  if(!valid()||!input.isConnected)return;
  const id=++epoch,f=input.files[0],asOf=cut.value;
  input.value='';file.value='';
  try{
   if(!f||!f.size||f.size>2000000)throw Error();
   const bytes=await f.arrayBuffer();
   if(id!==epoch||!valid()||asOf!==cut.value||!input.isConnected)return;
   const study=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   root.replaceChildren();
   render({format:'INVESTLAB_EXTERNAL_RISK_LINK_LOCAL_V1',classification:'user-supplied-unverified',documentId:'SRC-23-004',study},asOf);
  }catch{if(id===epoch)fail()}
 }}catch{fail()}});
file.addEventListener('change',async()=>{const id=++epoch,f=file.files[0],asOf=cut.value;root.replaceChildren();status.textContent='자료 검토 중';try{if(!valid()||!f||!f.size||f.size>2000000)throw Error();const bytes=await f.arrayBuffer();if(id!==epoch||!valid()||asOf!==cut.value)return;const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));render(raw,asOf)}catch{if(id===epoch)fail()}});
function tab(){const hidden=!['comparison','collection'].includes($('institutionTab').value);section.hidden=hidden;if(hidden)reset()}
$('institutionTab').addEventListener('change',()=>{reset();tab()});new MutationObserver(records=>{if(!panel.open||records.some(r=>r.oldValue!==null))reset();else controls();}).observe(panel,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
window.addEventListener('pagehide',reset);reset();tab();


function showSeriesCoverage(parent,groups,labels){
 const box=add(parent,'details','');box.dataset.outlookCoverage='local';
 add(box,'summary','지표별 전망과 실측 연결 · '+groups.length+'개 계열');
 add(box,'p','동일한 출처·전망 ID·최초 발표 ID를 여러 번 비교해도 한 쌍으로 셉니다. 같은 대상 기간에 나온 서로 다른 전망은 별도입니다.');
 const frequencies={monthly:'월별',quarterly:'분기별',annual:'연간'};
 for(const g of groups){
  const s=g.definition,section=add(box,'section','');
  section.style.overflowWrap='anywhere';
  add(section,'h4',s.metric+' · '+s.id);
  add(section,'p',s.provider+' · '+frequencies[s.frequency]+' · '+s.basis+' · '+s.unit+' · '+s.seasonalAdjustment);
  add(section,'p','계획 '+g.planned+'건 · 연결 '+g.matched+'건 · 보류 '+(g.planned-g.matched)+'건');
  add(section,'p','고유 전망·실측 쌍 '+g.paired.length+'개 · 반복 비교 '+g.reused+'건 · 대상 기간 '+g.periods.length+'개 · 전망 출처 '+g.sourceIds.length+'개');
  add(section,'p','수정본 연결 '+g.revised+'개 · 최초만 발표 '+(g.paired.length-g.revised-g.unavailable)+'개 · 최신 비교 보류 '+g.unavailable+'개');
  for(const [status,n] of Object.entries(g.held))add(section,'p',(labels[status]??'검토 필요')+' '+n+'건');
  for(const pair of g.paired.filter(x=>x.windows.length>1))add(section,'p',pair.forecastId+' / '+pair.firstReleaseId+' · 반복 기준 '+pair.windows.join(', '));
 }
}

function showPremiseComparison(parent,r,fmt,unit){
 const labels={'ambiguous-initial':'최초 전망 동시 발표','initial-unavailable':'최초 전망 가용 지연','order-review':'최초·수정 전망의 가용 순서 확인 필요'};
 if(r.status!=='paired'){
  if(labels[r.status])add(parent,'p','전제 비교 보류 · '+labels[r.status]);
  return;
 }
 const box=add(parent,'section','');box.dataset.premiseComparison=r.state;
 box.style.overflowWrap='anywhere';
 add(box,'h4','입력 최초 전망과 선택 전망 비교');
 add(box,'p',r.initialId+' (버전 '+r.initialVersion+') → '+r.selectedId+' · 전망 변화 '+fmt(r.valueChange)+' '+unit);
 add(box,'p',r.state==='unspecified'?'양쪽 모두 전제 코드 미입력':r.state==='unchanged'?'입력 전제 동일':
  '추가 전제 '+(r.added.join(', ')||'없음')+' · 제외 전제 '+(r.removed.join(', ')||'없음'));
 const gain=n=>n===null?'비교 보류':n===0?'동일':fmt(Math.abs(n))+' '+unit+(n>0?' 감소':' 증가');
 add(box,'p','절대오차 변화 · 최초 실측 '+gain(r.firstGain)+' · 수정 실측 '+gain(r.revisedGain));
 if(r.reversed)add(box,'p','실측판에 따라 절대오차 개선·악화 방향이 바뀝니다.');
 const trail=r.trail;
 if(trail.status!=='compared'){
  const reason={delayed:'마감 당시 미확보',ambiguous:'동시 발표','order-review':'가용 순서 불일치',unavailable:'보류된 자료'};
  add(box,'p','중간 전망 비교 보류 · '+reason[trail.status]);
 }else if(trail.steps.length>1){
  const d=add(box,'details','');d.dataset.premiseTrail='local';
  add(d,'summary','연속 전망 '+trail.steps.length+'구간 · 전제 코드 변경 '+trail.changes+'회'+(trail.restored?' · 최초 전제로 복귀':''));
  add(d,'p','각 구간은 같은 실측판을 사용합니다. 코드를 입력하지 않은 경우 실제 전제의 제거 여부는 알 수 없습니다.');
  d.ontoggle=()=>{
   if(!d.open||d.childElementCount>2)return;
   for(const step of trail.steps){
   add(d,'p',step.from+' → '+step.to+' · 전망 변화 '+fmt(step.delta)+' '+unit);
   add(d,'p','코드 추가 '+(step.added.join(', ')||'없음')+' · 제외 '+(step.removed.join(', ')||'없음'));
   add(d,'p','절대오차 · 최초 실측 '+gain(step.firstGain)+' · 수정 실측 '+gain(step.revisedGain)+(step.reversed?' · 개선 방향 반전':''));
   }
  };
 }
 add(box,'p','전제 코드의 변화만으로 전망 수정 원인을 확정할 수 없습니다.');
}

function showSubmissionHistory(parent,history){
 if(!history.timeline.length)return;
 const box=add(parent,'details','');box.dataset.submissionHistory='local';
 const relation={initial:'최초 등록',repeat:'동일 참조 재제출','same-version-new-reference':'같은 버전의 다른 참조 또는 유형','different-version':'다른 버전 선언'};
 add(box,'summary','등록 '+history.timeline.length+'건 · 고유 버전 '+history.distinctVersions+'개 · 동일 참조 재제출 '+history.repeated+'건');
 add(box,'p','같은 문서의 버전·자료 참조·유형으로 구분합니다. 버전이 달라도 실제 원문 개정 여부는 미확인입니다.');
 const ol=add(box,'ol','');
 for(const x of history.timeline){
  const state=x.review==='pending'?'검토 대기':x.review==='rejected'?'반려':'검토 완료';
  const li=add(ol,'li',x.at+' · '+(x.origin==='auto-acquired'?'자동':'수동')+' · '+relation[x.relation]);
  li.style.overflowWrap='anywhere';
  add(li,'p',x.versionRef+' · '+(x.kind==='link-only'?'링크':'메타데이터')+' · '+state+(x.reviewedAt?' '+x.reviewedAt:''));
 }
}

function showSourceRegister(parent,groups){
 const box=add(parent,'details');box.dataset.outlookSources='local';
 box.style.overflowWrap='anywhere';
 add(box,'summary','전망 출처별 원문과 지표 · '+groups.length+'개 출처');
 add(box,'p','같은 출처에서 원문 주소와 버전이 모두 같은 전망을 묶었습니다. 보류 건은 원문 집계에서 제외합니다. 원문과 이용권한은 독립 검증 전입니다.');
 const cadence={daily:'매일',weekly:'매주',monthly:'매월',quarterly:'분기별',annual:'매년','on-release':'발표 시'};
 for(const g of groups){
  const row=add(box,'details');row.dataset.outlookSource=g.sourceId;
  add(row,'summary',g.name+' · '+g.sourceId+' · 원문 버전 '+g.documents.length+'개 · 보류 '+g.held+'건');
  add(row,'p','그룹 '+g.groupId+' · 입력 주기 '+cadence[g.cadence]);
  row.ontoggle=()=>{
   if(!row.open||row.childElementCount>2)return;
   for(const doc of g.documents){
    const item=add(row,'section');
    add(item,'h4',doc.series.join(' · ')+' / 버전 '+doc.version);
    add(item,'p',doc.sourceUrl);
    if(doc.publicationConflict)add(item,'p','같은 원문 버전에 발표 시각이 여러 개입니다. 원문 확인이 필요합니다.');
    add(item,'p','전망 '+doc.forecastIds.join(', '));
    add(item,'p','고유 전망·실측 쌍 '+doc.uniquePairs+'개 · 반복 비교 '+doc.reused+'건');
    add(item,'p',doc.windows.length?'연결된 비교창 '+doc.windows.join(', '):'연결된 비교창 없음');
   }
  };
 }
}

function showRevisionLeads(parent,review,fmt){
 const box=add(parent,'details');box.dataset.revisionLeads='local';
 box.style.overflowWrap='anywhere';
 add(box,'summary','전망 변경 시점과 오차 변화 · 대상 '+review.targets+'건');
 add(box,'p','기관·지표·시나리오·기간마다 마지막 비교창만 사용합니다. 앞선 창 '+review.superseded+'건 제외 · 단일 전망 '+review.single+'건 · 비교 보류 '+review.held+'건');
 add(box,'p','변경 전망을 이용할 수 있었던 시각부터 통계 최초 발표까지의 시간입니다. 절대오차 감소량이 양수이면 최초 전망보다 개선됐습니다. 입력 사례만 비교하며 예측력은 미검증입니다.');
 const units={percent:'%p','annualized-percent':'%p','index-points':'포인트',count:'건',currency:'통화 단위'};
 for(const g of review.groups){
  const panel=add(box,'details'),unit=units[g.unit];
  add(panel,'summary',g.sourceId+' · '+g.seriesId+' · '+g.scenario+' · '+g.rows.length+'건');
  for(const b of g.bands){
   if(!b.count)continue;
   add(panel,'h4',b.min+'시간 이상'+(b.max===null?'':' '+b.max+'시간 미만'));
   add(panel,'p','최초 통계 '+b.count+'건 · 개선 '+b.improved+'건 · 동률 '+b.tied+'건 · 악화 '+(b.count-b.improved-b.tied)+'건 · 평균 감소량 '+fmt(b.firstMean)+unit);
   add(panel,'p',b.common?'공통 표본 '+b.common+'건 · 평균 감소량 '+fmt(b.commonFirst)+unit+' → '+fmt(b.commonRevised)+unit+' (최초 → 수정 통계) · 방향 반전 '+b.reversals+'건':'수정 통계 공통 표본 없음');
  }
  for(const r of g.rows)add(panel,'p',r.period+' · 비교창 '+r.windowId+' · 전망 '+r.forecastId+' · '+fmt(r.leadHours)+'시간 전');
 }
}

function showFollowUp(parent,x){
 const f=x.followUp;
 const steps={
  'review-existing':'기존 제출본 검토 대기',
  'recheck-permission':'검토 이력 유지 · 현재 이용 범위 재확인 필요',
  'keep-reviewed':'기존 검토 이력 유지 · 권리 독립 검증 전',
  'check-metadata':'링크 검토 완료 · 기존 자료에서 판본과 이용 범위 확인 필요',
  'inspect-rejection':'반려 사유를 확인한 뒤 기존 제출본과 변경점 비교',
  'check-rights':'기존 출처의 이용 범위 확인 필요',
  'check-existing':'반복 실패 · 기존 제출 이력부터 확인',
  wait:'기존 등록 유지 · 추가 요청 없음'
 };
 const note=add(parent,'section','');note.dataset.followUp=f.nextStep;
 note.style.overflowWrap='anywhere';
 add(note,'h4',x.documentId+' · '+steps[f.nextStep]);
 add(note,'p','등록 링크 재요청 없음 · '+(f.activeVersion?'현재 제출 버전 '+f.activeVersion:'현재 검토할 제출 버전 없음'));
 const names={'metadata-retention':'메타데이터 보존',analysis:'분석'};
 if(f.missingScopes.length)add(note,'p','현재 유효한 권한 선언 미확인 · '+f.missingScopes.map(k=>names[k]).join(' / '));
 add(note,'p','동일 버전을 다시 요청하지 않습니다. 이 기록으로 자동 접근이나 원문 이용을 허용하지 않습니다.');
}
