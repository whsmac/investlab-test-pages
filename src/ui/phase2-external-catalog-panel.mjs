import {seedBloomberg2027Catalog,reviewExternalScenarioCatalog} from '../analysis/phase2-external-scenario-catalog.mjs';
import {reviewExternalAcquisition} from '../analysis/phase2-external-acquisition.mjs';
import {parseResearchInstant as instant} from '../analysis/phase2-common-contracts.mjs';
const $=id=>document.getElementById(id),consent=$('ecConsent'),cut=$('ecAsOf'),file=$('ecFile'),root=$('ecResults'),status=$('ecStatus'),seed=$('ecSeed');
let epoch=0;
function add(parent,tag,text){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;}
function valid(){const t=instant(cut.value);return consent.checked&&t!==null&&t<=Date.now()}
function clear(message='자료 미연결'){++epoch;file.value='';root.replaceChildren();status.textContent=message;}
function controls(){cut.disabled=!consent.checked;file.disabled=!valid();seed.disabled=!valid();}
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
  for(const b of r.baselines)add(root,'p',b.year+'년 '+labels[b.metric]+' · '+(b.value===null?'수치 보류 (출처·정의·권리 확인 필요)':String(b.value)+'% (로컬 선언)'));
  const d=add(root,'details','');add(d,'summary','독립 위험 연구 분류 '+r.risks.length+'개');for(const x of r.risks)add(d,'p',x.label+' · '+x.domains.join(', ')+' · '+x.indicators.join(', ')+' · 영향 미검증');
 }else if(raw.format==='INVESTLAB_EXTERNAL_ACQUISITION_LOCAL_V1'){
  const r=reviewExternalAcquisition(raw,opts);status.textContent=classification[r.classification]+' · 실제 확보 0건 · 실제 알림 미가동';
  add(root,'p','연결 요청 '+r.rows.length+'건 · 미연결 문서 '+r.unlinkedDocuments.length+'건');
  for(const x of r.rows){const a=add(root,'article','');add(a,'h3',x.sourceName+' · '+x.requestId);add(a,'p',states[x.status]+' · '+(x.manualReviewCandidate?'수동 검토 후보':'수동 검토 후보 아님'));add(a,'p','발표일 '+x.publicationDate+' · 최근 기록 '+(x.lastAttemptAt??'없음'));add(a,'p','필요 자료: '+x.needed+' · 활용 목적: '+x.purpose);add(a,'p','실제 자료 및 이용권한 미검증 · '+(x.researchMetadataUnresolved?'연구자료 미해결':'입력 검토 상태'));if(x.lastFailureReason)add(a,'p','입력 실패 사유: '+x.lastFailureReason);const link=add(a,'a','원문 링크 (외부 사이트)');link.href=x.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';}
 }else throw Error('unsupported format');
}
function fail(){root.replaceChildren();file.value='';status.textContent='자료 읽기 실패 · 형식, 이용조건, 기준시각 또는 파일 크기를 확인하세요.';}
consent.addEventListener('change',()=>{if(!consent.checked)reset();else controls()});
cut.addEventListener('input',()=>{clear(valid()?'연구자료를 선택하세요':'유효한 과거 또는 현재 기준시각을 입력하세요');controls()});
$('ecClear').addEventListener('click',reset);
seed.addEventListener('click',()=>{clear();try{if(!valid())throw Error();render(seedBloomberg2027Catalog(),cut.value)}catch{fail()}});
file.addEventListener('change',async()=>{const id=++epoch,f=file.files[0],asOf=cut.value;root.replaceChildren();status.textContent='자료 검토 중';try{if(!valid()||!f||!f.size||f.size>2000000)throw Error();const raw=JSON.parse(await f.text());if(id!==epoch||!valid()||asOf!==cut.value)return;render(raw,asOf)}catch{if(id===epoch)fail()}});
function tab(){const hidden=!['comparison','collection'].includes($('institutionTab').value);$('institutionExternalCatalog').hidden=hidden;if(hidden)reset()}
$('institutionTab').addEventListener('change',()=>{reset();tab()});window.addEventListener('pagehide',reset);reset();tab();
