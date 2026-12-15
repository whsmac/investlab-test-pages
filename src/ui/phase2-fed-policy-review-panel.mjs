import {parseFedPolicyReviewTransfer,MAX_FED_POLICY_REVIEW_BYTES} from '../analysis/phase2-fed-policy-review-transfer.mjs';
const $=id=>document.getElementById(id);
const panel=$('fedPolicyReviewStudy'),details=panel.querySelector('details'),tab=panel.closest('[role=tabpanel]'),consent=$('fpReviewConsent'),file=$('fpReviewFile'),root=$('fpReviewOutput'),status=$('fpReviewStatus');
const add=(p,t,v='')=>{const e=document.createElement(t);e.textContent=v;p.append(e);return e;};
const factors={lookbackDays:'발언 참조기간 (일)',minScoreChange:'최소 성향 변화 (점)',minPersistenceDays:'최소 지속기간 (일)',maxSyncDays:'동시 변화 허용 시차 (일)',minMembers:'최소 위원 수 (명)',minCoveragePct:'최소 자료 충족률 (%)'};
const labels={pending:'연구창 미완료',included:'포함','multiple-decisions':'복수 정책 결정','no-declared-decision':'정책 결정 누락','decision-unavailable':'정책 결정 가용성 미확인','mixed-policy-range':'금리 범위 변화 상충','insufficient-cohort-coverage':'위원 자료 부족','opposing-cohort-changes':'위원 집단 방향 상충','unconfirmed-or-unsynchronized-change':'지속성·동시성 미충족'};
const pct=n=>n===null?'산출 불가':(100*n).toFixed(1)+'%';
const delta=n=>n===null?'산출 불가':(n>0?'+':'')+(100*n).toFixed(1)+'%p';
let epoch=0;
function clear(message='자료 미연결'){++epoch;file.value='';root.replaceChildren();status.textContent=message;file.disabled=!consent.checked||tab.hidden||!details.open;}
function reset(){consent.checked=false;clear();}
function coverage(p,counts){for(const [k,n] of Object.entries(counts))add(p,'p',labels[k]+' '+n+'건');}
function metrics(p,title,m){
 const d=add(p,'details');add(d,'summary',title);
 for(const [k,label] of [['easing','완화'],['tightening','긴축']]){
  const x=m[k];add(d,'h4',label);
  add(d,'p','적중 '+x.tp+' · 오경보 '+x.fp+' · 미탐 '+x.fn+' · 정상 '+x.tn+'건');
  add(d,'p','정밀도 '+pct(x.precision)+' · 재현율 '+pct(x.recall)+' · 오경보율 '+pct(x.falsePositiveRate));
 }
}
function render(r){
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
consent.addEventListener('change',()=>{if(!consent.checked)reset();else clear('집계 JSON을 선택하세요');});
$('fpReviewClear').addEventListener('click',reset);
file.addEventListener('change',async()=>{const f=file.files[0];clear('자료 검토 중');const n=epoch;try{
 if(!consent.checked||tab.hidden||!details.open||!f||!f.size||f.size>MAX_FED_POLICY_REVIEW_BYTES)throw Error('invalid');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
 if(n!==epoch||!consent.checked||tab.hidden||!details.open)return;
 render(parseFedPolicyReviewTransfer(text,{consent:true}));
 }catch{if(n===epoch){root.replaceChildren();status.textContent='표시 보류: 자료 형식, 집계 수치 또는 파일 크기를 확인하세요.';}}
});
new MutationObserver(records=>{if(tab.hidden||records.some(r=>r.oldValue===null))reset();}).observe(tab,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
new MutationObserver(records=>{if(!details.open||records.some(r=>r.oldValue!==null))reset();}).observe(details,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
window.addEventListener('pagehide',reset);reset();
