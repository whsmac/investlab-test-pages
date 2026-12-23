import {sepClaimArchive,reopenSepClaims} from '../analysis/sep-claim-archive.mjs';
import {sepBandHistory} from '../analysis/phase2-stored-sep-distribution.mjs';
import {reviewFedMemberHistory,fedStanceIntervals} from '../analysis/phase2-fed-member-history.mjs';
import {parseFedPolicyReviewTransfer,MAX_FED_POLICY_REVIEW_BYTES} from '../analysis/phase2-fed-policy-review-transfer.mjs';
import {parseResearchInstant} from '../analysis/phase2-common-contracts.mjs';
const $=id=>document.getElementById(id),add=(p,t,v='')=>{const e=document.createElement(t);e.textContent=v;p.append(e);return e;};
const panel=$('institutionFedStudy'),details=panel.querySelector('details'),tab=$('institutionTab'),consent=$('fedConsent'),file=$('fedFile'),root=$('fedOutput'),status=$('fedStatus'),mode=$('fedMode'),cutoff=$('fedAsOf');
const factors={lookbackDays:'발언 참조기간 (일)',minScoreChange:'최소 성향 변화 (점)',minPersistenceDays:'최소 지속기간 (일)',maxSyncDays:'동시 변화 허용 시차 (일)',minMembers:'최소 위원 수 (명)',minCoveragePct:'최소 자료 충족률 (%)'};
const labels={pending:'연구창 미완료',included:'포함','multiple-decisions':'복수 정책 결정','no-declared-decision':'정책 결정 누락','decision-unavailable':'정책 결정 가용성 미확인','mixed-policy-range':'금리 범위 변화 상충','insufficient-cohort-coverage':'위원 자료 부족','opposing-cohort-changes':'위원 집단 방향 상충','unconfirmed-or-unsynchronized-change':'지속성·동시성 미충족'};
const pct=n=>n===null?'산출 불가':(100*n).toFixed(1)+'%';
const delta=n=>n===null?'산출 불가':(n>0?'+':'')+(100*n).toFixed(1)+'%p';

function coverage(p,counts){for(const [k,n] of Object.entries(counts))add(p,'p',labels[k]+' '+n+'건');}
function metrics(p,title,m){
 const d=add(p,'details');add(d,'summary',title);
 for(const [k,label] of [['easing','완화'],['tightening','긴축']]){
  const x=m[k];add(d,'h4',label);
  add(d,'p','적중 '+x.tp+' · 오경보 '+x.fp+' · 미탐 '+x.fn+' · 정상 '+x.tn+'건');
  add(d,'p','정밀도 '+pct(x.precision)+' · 재현율 '+pct(x.recall)+' · 오경보율 '+pct(x.falsePositiveRate));
 }
}
function renderAggregate(r){
 add(root,'p',(r.classification==='synthetic'?'합성 예시 자료':'사용자 제공 미검증 자료')+' · 원본 인증 및 실제 예측성과 미검증');
 add(root,'p','개인 로컬 전용 · 공동 공개 및 모델·경보 적용 금지');
 add(root,'p','연구 기준시각 '+r.asOf+' · 전체 계획 '+r.plannedCount+'건 · 기준 포함 '+r.baselineIncludedCount+'건 · 제외 '+(r.plannedCount-r.baselineIncludedCount)+'건');
 const base=add(root,'details');add(base,'summary','기준 자료 제외·포함 현황');coverage(base,r.baselineCoverage);
 metrics(root,'기준 전체 포함 표본 성과',r.baselineAllIncludedMetrics);
 for(const v of r.variants){
  const a=add(root,'article');add(a,'h3',factors[v.factor]+' : '+v.baselineValue+' → '+v.variantValue);
  const o=v.overlap;add(a,'p','공통 비교표본 '+o.both+'건 · 기준만 '+o.baselineOnly+'건 · 변경 기준만 '+o.variantOnly+'건 · 양쪽 제외 '+o.neither+'건');
  add(a,'p','변경 기준 전체 포함 '+v.variantIncludedCount+'건 · 공통표본 내 판정 변경 '+v.pairedSignalChanges+'건');
  const d=add(a,'details');add(d,'summary','변경 기준 자료 제외·포함 현황');coverage(d,v.variantCoverage);
  metrics(a,'변경 기준 전체 포함 표본 성과',v.variantAllIncludedMetrics);
  metrics(a,'동일 공통표본: 기준 성과',v.pairedBaselineMetrics);
  metrics(a,'동일 공통표본: 변경 기준 성과',v.pairedVariantMetrics);
  for(const [k,label] of [['easing','완화'],['tightening','긴축']]){
   const m=v.pairedMetricDeltas[k];add(a,'p',label+' 공통표본 차이: 정밀도 '+delta(m.precision)+' · 재현율 '+delta(m.recall)+' · 오경보율 '+delta(m.falsePositiveRate));
  }
 }
 status.textContent='개인 로컬 집계 표시 · 형식 검사만 통과 · 실증 미검증';
}

const names={'hawkish':'매파','neutral':'중립','dovish':'비둘기파','unclassified':'미분류','conflicting':'동시 성향 상충','declared':'선언 성향','speech':'연설','interview':'인터뷰','testimony':'증언','vote':'투표','support':'찬성','dissent-tighter':'더 긴축 선호 반대','dissent-easier':'더 완화 선호 반대','dissent-other':'기타 반대','not-recorded':'기록 없음','voter':'투표권 있음 (선언)','nonvoter':'투표권 없음 (선언)','unknown':'투표권 미확인'};
const label=x=>names[x]??'미확인',value=x=>x??'미확인';
let epoch=0;const valid=()=>{const t=parseResearchInstant(cutoff.value.trim());return t!==null&&t<=Date.now();};
function controls(){file.disabled=panel.hidden||!details.open||!consent.checked||!valid();}
function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';controls();}
function reset(){consent.checked=false;clear();}
function renderHistory(r){
 add(root,'p',(r.classification==='synthetic'?'합성 예시 자료':'사용자 제공 미검증 자료')+' · 기준 '+r.asOf+' · 선언 '+r.declaredCount+'건 · 가용 '+r.visibleCount+'건');
 add(root,'p','미래 '+r.excluded.future+'건 · 가용시각 미확인 '+r.excluded.unknownAvailability+'건 · 가용 지연 '+r.excluded.lateAvailability+'건');
 add(root,'p','발언·투표 분리 · 동시 상충 및 미분류는 이전 성향 연결을 끊습니다. 익명 SEP 개인 귀속 없음.');
 add(root,'p','매파는 양수, 비둘기파는 음수, 중립은 0점입니다. 발표 사이의 변화 속도와 같은 성향이 반복 관측된 기간을 표시합니다. 발언 사이의 성향은 미확인입니다.');
 const number=x=>x.toLocaleString('ko-KR',{maximumSignificantDigits:4});
 for(const m of r.members){const d=add(root,'details');add(d,'summary',m.records.at(-1).memberName+' ('+m.memberId+') · 발언 '+m.statementCount+'건 · 투표 '+m.voteCount+'건');add(d,'h4','선언 성향 이력');const intervals=fedStanceIntervals(m);
 for(const [index,h] of m.stanceHistory.entries()){add(d,'p',h.publishedAt+' · '+label(h.status)+' · '+label(h.priorStance)+' → '+label(h.stance)+' · 강도 '+value(h.strength)+' · 변화 '+(h.changed===true?'있음':h.changed===false?'없음':'미확인')+' · 근거 '+h.evidenceIds.join(', '));
  const a=intervals[index];
  if(!a)continue;
  if(a.delta!==null)add(d,'p','직전 대비 '+number(a.delta)+'점 · 발표 간격 '+number(a.days)+'일 · 하루 평균 '+number(a.perDay)+'점');
  add(d,'p','같은 성향 '+a.observations+'회 · '+(a.observations===1?'단일 관측':number(a.spanDays)+'일에 걸쳐 관측')+' · 계산 근거 가용 '+a.inputsAvailableAt);
 }
 add(d,'h4','개별 발언·투표 근거');for(const x of m.records){const a=add(d,'article');add(a,'p',x.id+' · '+label(x.kind)+' · '+x.office+' · '+label(x.votingStatus));add(a,'p','발표 '+x.publishedAt+' · 가용 '+x.availableAt);add(a,'p',x.kind==='vote'?'회의 '+x.meetingDate+' · 투표 '+label(x.vote):'성향 '+label(x.stance)+' · 강도 '+value(x.strength));add(a,'p','맥락 '+x.policyContext+' · 근거 '+x.rationale+' · 불확실성 '+x.uncertainty);add(a,'p','출처 선언 '+x.sourceVersion+' · '+x.sourceUrl);}}
 status.textContent='개인 로컬 이력 표시 · 실제 성향 및 선행성 미검증';
}
consent.addEventListener('change',clear);mode.addEventListener('change',reset);cutoff.addEventListener('input',clear);$('fedClear').addEventListener('click',reset);
file.addEventListener('change',async()=>{const f=file.files[0],cut=cutoff.value.trim(),selected=mode.value;clear();const n=epoch;try{if(!consent.checked||panel.hidden||!details.open||!valid()||!f||!f.size||f.size>(selected==='aggregate'?MAX_FED_POLICY_REVIEW_BYTES:4000000))throw Error('invalid');const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(n!==epoch||!consent.checked||panel.hidden||!details.open||selected!==mode.value||cut!==cutoff.value.trim())return;if(selected==='sep')renderSep(JSON.parse(text),cut);else if(selected==='history')renderHistory(reviewFedMemberHistory(JSON.parse(text),{consent:true,asOf:cut}));else{const r=parseFedPolicyReviewTransfer(text,{consent:true});if(parseResearchInstant(r.asOf)!==parseResearchInstant(cut))throw Error('aggregate cutoff mismatch');renderAggregate(r);}}catch{if(n===epoch){root.replaceChildren();status.textContent='표시 보류: 기준시각·자료 형식·이용조건을 확인하세요.';}}});
function syncTab(){panel.hidden=!['monetary','comparison','performance'].includes(tab.value);reset();}
tab.addEventListener('change',syncTab);
new MutationObserver(records=>{if(!details.open||records.some(r=>r.oldValue!==null))reset();else controls();}).observe(details,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
window.addEventListener('pagehide',reset);syncTab();

mode.add(new Option('점도표 · 2024년 말 금리 전망 분포','sep'));
const sepHelp=add(file.parentElement,'span','기존 sep-policy-samples-20261215.json 파일을 선택하세요.');
sepHelp.style.overflowWrap='anywhere';
function showSepHelp(){sepHelp.hidden=mode.value!=='sep';}
mode.addEventListener('change',showSepHelp);
showSepHelp();
function renderSep(packet,cut){
 const asOf=new Date(parseResearchInstant(cut)).toISOString().slice(0,10);
 const rows=sepBandHistory(packet,{asOf});
 const fmt=x=>x.toLocaleString('ko-KR',{maximumFractionDigits:2});
 const signed=x=>(x>0?'+':'')+fmt(x);
 const band=x=>x.join('~')+'bp';
 add(root,'h4','2024년 말 적정 정책금리 전망 · 익명 19개 점');
 add(root,'p','보관한 세 발표 중 UTC 기준일 전 자료만 표시합니다. 실제 최초 공개시각은 미확인입니다. 점을 위원별로 연결하거나 회의별 확률로 해석할 수 없습니다.');
 add(root,'p','각 발표의 중앙 구간을 기준으로 나눴습니다. 분산은 각 구간의 중간값에 인원수를 반영한 추정치입니다. 100bp는 1%p입니다.');
 if(!rows.length)add(root,'p','기준일 전에 볼 수 있는 발표가 없습니다.');
 for(const r of rows){
  const box=add(root,'section');box.dataset.sepRelease=r.releaseDate;
  add(box,'h4',r.releaseDate+' · 발표 중앙값 '+r.medianBp+'bp');
  add(box,'p','최하단 '+band(r.lowerBand)+' · 최상단 '+band(r.upperBand));
  add(box,'p','중앙 구간 '+band(r.medianBand)+' · 아래 '+r.below+'명 / 안 '+r.inside+'명 / 위 '+r.above+'명');
  add(box,'p','구간 중간값 기준 분산 '+fmt(r.midpointVarianceBp2)+'bp²');
  if(r.change)add(box,'p',r.change.from+' 대비 중앙값 '+signed(r.medianChangeBp)+'bp · 아래 '+signed(r.change.below)+'명 · 위 '+signed(r.change.above)+'명 · 분산 '+signed(r.change.varianceBp2)+'bp²');
 }
 if(rows.length)void attachSepArchive(packet,asOf);
 status.textContent='점도표 표시 · 보관된 발표 '+rows.length+'건 · 시장 내재금리 비교 미포함';
}

async function attachSepArchive(packet,asOf){
 const revision=epoch;
 const live=()=>revision===epoch&&consent.checked&&details.open&&!panel.hidden&&mode.value==='sep';
 let archive;
 try{archive=await sepClaimArchive(packet,{consent:consent.checked,asOf});}
 catch{
  if(live())add(root,'p','원본 판본 대조 불가 · 연구기록 저장과 사후 결과 연결 보류');
  return;
 }
 if(!live()||!archive.records.length)return;
 const section=add(root,'section','');section.id='sepClaimArchive';section.style.overflowWrap='anywhere';
 add(section,'h4','발표별 전망 근거와 사후 결과');
 add(section,'p','보관 자료와 대조한 사후 연구입니다. 당시의 사전 등록이나 원문 진위를 입증하지 않습니다. 적정 금리 전망과 실제 연말 목표 범위의 중간값 차이는 예측력 점수가 아닙니다.');
 function renderRecord(parent,{original:x,outcome,newOutcome}){
  const d=add(parent,'details','');
  add(d,'summary',x.releaseDate+' · '+x.targetYear+'년 말 전망 '+x.claim.basisPoints+'bp');
  add(d,'p','주장 · 연말 적정 정책금리 중앙값 '+x.claim.basisPoints+'bp · 표기 단위 '+x.claim.precisionBp+'bp');
  const [low,high,count]=x.evidence.medianBand;
  add(d,'p','근거 · '+x.evidence.participantCount+'명 중 중앙 구간 '+low+'~'+high+'bp에 '+count+'명');
  add(d,'p','검증상태 · 보관 판본 일치 · 최초 가용시각 미검증');
  add(d,'p',x.sourceId+' · '+x.sourceUrl);
  const observed=outcome??newOutcome;
  if(!outcome)add(d,'p','기록 기준일에 확인한 사후 결과 없음');
  if(!observed)return;
  add(d,'p',(newOutcome?'이후 확인한 사후 결과':'사후 결과')+' · '+observed.observedDate+' 목표 범위 '+observed.rangeBp.join('~')+'bp · 중간값 '+observed.midpointBp+'bp');
  add(d,'p','전망 중앙값 − 실제 중간값 '+observed.medianMinusMidpointBp+'bp · 시행일 '+observed.effectiveDate+' · 확인일 '+observed.reviewedOn);
  add(d,'p',observed.sourceUrl+' · '+observed.historyUrl);
 }
 for(const row of archive.records)renderRecord(section,row);
 const save=add(section,'button','발표별 연구기록 저장');save.type='button';
 save.onclick=()=>{
  if(!live()||!save.isConnected)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(archive,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='INVESTLAB-SEP-'+asOf+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const file=add(add(section,'label','저장한 연구기록 다시 대조 '),'input','');
 file.type='file';file.accept='.json,application/json';file.style.maxWidth='100%';
 const out=add(section,'div','');out.id='sepReopened';out.setAttribute('aria-live','polite');
 let token=0;
 file.onchange=async()=>{
  const n=++token,f=file.files[0];file.value='';out.replaceChildren();
  const valid=()=>n===token&&live()&&out.isConnected;
  if(!f||!valid())return;
  try{
   if(f.size>100000||!f.size)throw Error();
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(!valid())return;
   const result=await reopenSepClaims(JSON.parse(raw),packet,{consent:true,asOf});
   if(!valid())return;
   add(out,'p','저장 기준일 '+result.saved.asOf+' · 원래 기록 '+result.rows.length+'건 · 이후 결과 연결 '+result.rows.filter(x=>x.newOutcome).length+'건');
   for(const row of result.rows)renderRecord(out,row);
  }catch{if(valid())out.textContent='대조 보류 · 저장 판본과 조회 기준일을 확인하세요.';}
 };
}
