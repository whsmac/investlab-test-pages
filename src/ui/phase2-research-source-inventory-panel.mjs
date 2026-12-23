import {researchIndexLabel} from './phase2-research-display.mjs';
import {nextTffCheck,scheduleSource} from '../analysis/phase2-tff-review.mjs';
function showSourcePolicy(root){
 const box=add(root,'details');
 add(box,'summary','미국 지표 5개 · 수집 범위와 다음 공표 예정일');
 add(box,'p','2026-12-21 확인 · M2는 연준 H.6 월간 발표, 기관 수급은 CFTC ES·NQ 선물의 자산운용사 포지션을 확인합니다. 선물 포지션은 현물 순매수와 다릅니다.');
 const status=add(box,'p');
 function refresh(){
  const slot=nextTffCheck(new Date().toISOString());
  status.textContent=slot?'CFTC 다음 공표 예정 · 한국 '+slot.koreaTime+(slot.holidayDelay?' (휴일 조정)':'')+' · 실제 공개 여부는 별도 확인':'CFTC 공표 예정일은 공식 일정에서 확인하세요.';
 }
 box.ontoggle=refresh;refresh();
 const link=add(box,'a','CFTC 공식 공표 일정');link.href=scheduleSource;link.target='_blank';link.rel='noopener noreferrer';
 add(box,'p','하이일드 스프레드와 마진부채는 출처의 자동 수집·저장 허용 범위 확인 전까지 보류합니다. VIX는 개인 비상업 오프라인 연구에 한정합니다.');
}
import {mountM2Archive} from './phase2-m2-archive-panel.mjs';
import {reviewResearchSourceInventory,INVENTORY_AS_OF} from '../analysis/phase2-research-source-inventory.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const period={'all-bounds-cover':'기록 범위 포함','partial-or-mixed':'일부 범위 또는 복수 계열 차이','outside':'기록 범위 밖','no-record':'과거 검사 기록 없음','bounds-cover':'기록 범위 포함','partial-overlap':'일부 범위 겹침'};
const action={'recover-and-reaudit':'기존 제공 경로와 범위 확인','confirm-exact-source-and-rights':'정확한 출처 및 이용권한 확인','define-source-and-method':'출처·산정 방법 정의'};
import {fedCoverageReview} from '../analysis/phase2-fed-coverage.mjs';
function showFedCoverage(root){
 const report=fedCoverageReview();
 const box=add(root,'details');
 add(box,'summary','연준 통계 '+report.series.length+'개 계열 · 유효 '+report.available.toLocaleString('ko-KR')+'건 · 결측 '+report.missing.toLocaleString('ko-KR')+'건');
 add(box,'p','미 연방준비제도이사회 자료 · '+report.asOf+' 저장 확인 · 전체 보관 기간 기준(조회 필터 미적용)');
 add(box,'p','공표 시점 미확인 · 과거 예측과 모델 입력에서 제외');
 const study=add(box,'details');
 add(study,'summary','최근 3년 주간 변화율 상관관계');
 add(study,'p','2023-12-21 ~ 2026-12-21 중 두 계열 모두 수요일과 7일 전 값이 있는 주만 비교했습니다. 공표 시점과 인과관계는 확인되지 않았습니다.');
 add(study,'p','연준 총자산과 지급준비금 · 154주 · 0.047');
 add(study,'p','미 재무부 일반계정과 지급준비금 · 154주 · −0.626');
 add(study,'p','상업은행 예금과 신용 · 153주 · 0.366');
 for(const x of report.series) add(box,'p',x.label+' · '+x.first+' ~ '+x.last+' · '+x.count.toLocaleString('ko-KR')+'행 · 결측 '+x.missing+'건');
}
function render(){const root=$('riRows');root.replaceChildren();$('riIndex').replaceChildren();$('riDomains').replaceChildren();$('riRecoveryRows').replaceChildren();
 try{
 const r=reviewResearchSourceInventory({from:$('riFrom').value,to:$('riTo').value});
 $('riSummary').textContent='핵심지표 '+r.indicatorCount+'개 · 과거 검사 이력 '+r.priorCount+'개 · 검사 이력 미확인 '+r.noPriorCount+'개 · 기존 목록 검증 '+r.actualVerifiedCount+'개';
 const rec=r.recovery,counts=rec.counts;
 $('riRecoveryStatus').textContent='기존 원본 후보 '+counts.priorFiles+'개 · 작업 세션 재검사 '+counts.sessionReauditedFiles+'개 · 이번 검색 미발견 '+counts.notLocatedFiles+'개 · 독립 검증 '+counts.independentlyVerifiedIndicators+'개';
 const reuse=add($('riRecoveryRows'),'div');
 reuse.id='riReusePolicy';
 add(reuse,'h4','1단계 자료 우선 사용');
 add(reuse,'p','수집 완료·진행 중·게시 대기 항목은 기간과 필드를 기존 기록에서 확인하고 원래 경로를 그대로 사용합니다. 1단계 자료를 다시 검증하지 않습니다.');
 add(reuse,'p','실제로 부족한 구간과 필드만 승인 범위 안에서 다룹니다. 범위가 불명확하면 해당 수집을 보류합니다. 아래는 과거 조사 기록입니다.');
 showSourcePolicy($('riRecoveryRows'));
 showFedCoverage($('riRecoveryRows'));
 for(const x of rec.files){const d=add($('riRecoveryRows'),'details');add(d,'summary',x.name+' · '+(x.audit?'세션 원본 재검사':'이번 검색 미발견'));add(d,'p',x.indicatorIds.join(' · ')+' · '+x.source);if(x.audit){add(d,'p',x.audit.first+' ~ '+x.audit.last+' · '+x.audit.rows+'행 · 종가 이상 '+x.audit.closeMissingOrInvalid+' · OHLC 표시 '+x.audit.ohlcFlagged);add(d,'p','2000년 이후 '+x.audit.scope2000.rows+'행 · OHLC 표시 '+x.audit.scope2000.ohlcFlagged+' · SHA-256 계산 완료');add(d,'p','기존 검사 기록 · 1단계 자료는 추가 검증 없이 기존 경로 재사용');}else add(d,'p','기존 경로를 먼저 확인하세요. 파일을 찾지 못한 것만으로 수집을 시작하지 않습니다.');}
 add($('riRecoveryRows'),'p','별도 자료 확보계획 '+counts.additionalIndicators+'개 지표 · 기존 파일 미발견은 부재 확정이 아님 · 이 화면에서는 수집하지 않음');
 const filter=$('riFilter').value,domain=$('riDomain').value;
 $('riExtractSummary').textContent='공식 웹표 추출본 '+r.officialExtract.indicatorCount+'개 지표 · '+r.officialExtract.totalRows+'행 · 수치 '+r.officialExtract.numeric+'건 · 결측 '+r.officialExtract.missing+'건 · 원본 인증 0개 · 실질금리 원자료 불일치 '+r.officialExtract.reconciliation.conflictDates.length+'일';
 $('riPlanStatus').textContent='확보 계획 '+r.acquisition.plans.length+'개 · 기존 검토 직접 경로 '+r.acquisition.counts.direct+'개 · 등록 코드 '+r.acquisition.counts.exactCode+'개 · 빈티지 후보 '+r.acquisition.counts.vintage+'개 · 정기 확인 작업 2개(2026-12-21 기준)';
 const rows=r.priority.map(x=>r.indicators.find(i=>i.id===x.id)).filter(x=>(filter==='all'||x.state===filter)&&(domain==='all'||x.domainId===domain));
 for(const i of rows){const d=add(root,'details');add(d,'summary',i.id+' · '+i.label+' · '+(i.state==='prior-audit'?'과거 검사 이력':'이력 미확인'));add(d,'p',i.source+' · '+i.frequency+' · '+period[i.period]);add(d,'p','다음 작업: '+action[i.next]);const ex=r.officialExtract.rows.find(x=>x.indicatorId===i.id);if(ex)add(d,'p','118차 웹표 추출본 '+ex.first+' ~ '+ex.last+' · '+ex.rows+'행 · '+(ex.span==='outside'?'선택 범위 밖':'기간 경계 겹침 · 완전성 미확인')+' · 원본/최초공개 검증 전');if(ex?.conflictDates.length)add(d,'p','선택 기간 내 원자료 불일치 '+ex.conflictDates.length+'일 · 연구 적용 보류');for(const x of i.prior)add(d,'p',x.series+' · '+x.first+' ~ '+x.last+' · '+x.observations+'행 · 결측 '+x.missing+' · 품질표시 '+x.qualityFlagged);for(const x of i.candidates)add(d,'p',x.name+' · '+(x.location==='library_metadata_only'?'파일 메타정보만 확인':'과거 검사 이력만 확인'));if(i.sourcePage){const l=add(d,'a','등록 출처 정의');l.href=i.sourcePage;l.target='_blank';l.rel='noopener noreferrer';}const p=r.acquisition.plans.find(x=>x.indicatorId===i.id);add(d,'p','확보 계획: '+p.definitionCheck+' · '+p.refreshRule);if(p.officialRightsCandidate)add(d,'p','공식 원출처 우선 검토: '+p.officialRightsCandidate.provider+' · 개별 자료 확인 전 · FRED/ALFRED 권한과 별개');if(p.dependencies.length)add(d,'p','필요 구성자료: '+p.dependencies.join(' · '));if(p.supplementalPrior)add(d,'p','별도 과거 연구기록 '+p.supplementalPrior.first+' ~ '+p.supplementalPrior.last+' · 현재 원본 재검증 전');for(const [url,label] of [[p.directPage,'기존 검토 직접 출처'],[p.vintagePage,'과거 발표본 수동 확보 후보']])if(url){const l=add(d,'a',label);l.href=url;l.target='_blank';l.rel='noopener noreferrer';}add(d,'p','수동 대안: '+p.manualFallback+' · 1단계 중복 제외 후 승인된 부족분만 검토');}
 for(const i of r.indices){const d=add($('riIndex'),'details');add(d,'summary',researchIndexLabel(i.ticker)+' · 과거 검사 / 복원 이력');add(d,'p','기존 원본 검사 범위(연구 대상 기간과 별개) '+i.priorAudit.first+' ~ '+i.priorAudit.last+' · '+period[i.priorAuditSpan]);add(d,'p','복원 자료 '+i.recovered.first+' ~ '+i.recovered.last+' · '+i.recovered.count+'개 관측일 · '+period[i.recoveredSpan]);add(d,'p','현재 원본·권한·거래일·영구 백업 미확인');}
 for(const d of r.domains)add($('riDomains'),'p',d.label+' · 과거 검사 '+d.priorAudit+'/'+d.total+' · 이력 미확인 '+d.noPriorAudit);
 $('riStatus').textContent='표시 '+rows.length+'개 · 기록 기준일 '+r.snapshotDate+' · 날짜 범위는 완전성 증명이 아님';
 }catch(e){$('riSummary').textContent='';$('riExtractSummary').textContent='';$('riPlanStatus').textContent='';$('riRecoveryStatus').textContent='';$('riStatus').textContent=e.message;}
}
$('riTo').value=INVENTORY_AS_OF;const base=reviewResearchSourceInventory();for(const d of base.domains){const o=add($('riDomain'),'option',d.label);o.value=d.id;}
for(const id of ['riFrom','riTo','riFilter','riDomain'])$(id).onchange=render;
$('riRecent').onclick=()=>{$('riFrom').value='2023-12-15';$('riTo').value=INVENTORY_AS_OF;render();};$('riDefault').onclick=()=>{$('riFrom').value='2000-01-01';$('riTo').value=INVENTORY_AS_OF;render();};render();

const m2Root=document.createElement('div');
$('riRecoveryRows').after(m2Root);
mountM2Archive(m2Root,add);
