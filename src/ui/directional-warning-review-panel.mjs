import {reviewDirectionalWarningCohort} from '../analysis/phase2-warning-review.mjs';
import {reviewDirectionalForecastCandidate} from '../analysis/shared-directional-forecast-candidate.mjs';
const $=id=>document.getElementById(id),line=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n;};
const pct=v=>v===null?'미확인':(100*v).toFixed(1)+'%',num=v=>v===null?'미확인':v.toFixed(2);
const statuses={paired:'공통 평가 포함',overlap:'계획 기간 중복','baseline-unavailable':'기준자료 미확보',pending:'기간 미종료','missing-observation':'종가 누락','missing-issue':'예측 누락','reference-mismatch':'기준 종가 불일치'};
const reasons={'historical-simulation':'과거 모의예측','not-pre-window':'관측 기간 시작 전 기록이 아님','stale-issue':'오래된 발행 기록','incomplete-model-or-baseline':'모델 또는 기준 종가 불완전'};
let packet=null,epoch=0;
function clear(){epoch++;packet=null;$('dwMetrics').replaceChildren();$('dwAudit').replaceChildren();$('dwCandidate').replaceChildren();$('dwPreview').disabled=true;$('dwStatus').textContent='방향별 연구자료 미연결 · 실제 평가 0건';for(const id of ['dwAnchor','dwRationale','dwCounter','dwInvalidation'])$(id).value='';}
$('dwConsent').onchange=()=>{clear();$('dwFile').value='';$('dwFile').disabled=!$('dwConsent').checked;};
$('dwClear').onclick=()=>{$('dwConsent').checked=false;$('dwConsent').onchange();};
$('dwFile').onchange=async()=>{clear();const g=epoch;try{const f=$('dwFile').files[0];if(!f||f.size>8000000||!$('dwConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(g!==epoch||!$('dwConsent').checked)return;const r=reviewDirectionalWarningCohort(p,{asOf:new Date().toISOString(),consent:true});packet=p;
 $('dwStatus').textContent=r.ticker+' · '+(r.direction==='up'?'급등':'급락')+' · '+(r.mode==='historical-simulation'?'과거 모의':'발행 선언')+' · '+r.horizon+' 관측일 · 기준 종가 대비 '+(r.direction==='up'?'+':'−')+r.movePct+'% · 공통 '+r.pairedCount+'/'+r.plannedCount+'건 · 기준 충족 '+r.eventCount+'건 · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족')+' · 실제 평가 0건';
 for(const m of r.metrics){const a=line($('dwMetrics'),'article','');line(a,'h3',m.modelId+' · '+m.version);line(a,'p','포착 '+m.tp+' / 미탐 '+m.fn+' / 오경보 '+m.fp+' / 기준 미충족·미경보 '+m.tn+'건');line(a,'p','포착률 '+pct(m.recall)+' · 미탐률 '+pct(m.missRate)+' · 적중률 '+pct(m.precision)+' · 비충족 구간 오경보율 '+pct(m.falsePositiveRate)+' · 전체 경보 중 오경보 '+pct(m.falseDiscoveryRate));line(a,'p','평균 선행 관측일 '+num(m.meanLeadSessions)+' · Brier '+num(m.brier));}
 for(const a of r.audit.slice(0,100))line($('dwAudit'),'p',a.anchor+' → '+a.end+' · '+statuses[a.status]+(a.firstHitDate?' · 최초 충족 '+a.firstHitDate:''));
 if(r.audit.length>100)line($('dwAudit'),'p','최초 100개 계획 표시');
 $('dwAnchor').value=p.plan.windows.at(-1)?.anchor??'';$('dwPreview').disabled=false;
 }catch(e){if(g===epoch)$('dwStatus').textContent='등록 보류: '+e.message;}};
for(const id of ['dwAnchor','dwRationale','dwCounter','dwInvalidation'])$(id).addEventListener('input',()=>$('dwCandidate').replaceChildren());
$('dwPreview').onclick=()=>{const root=$('dwCandidate');root.replaceChildren();try{if(!packet||!$('dwConsent').checked)throw Error('자료 이용조건 확인');const r=reviewDirectionalForecastCandidate(packet,{asOf:new Date().toISOString(),anchor:$('dwAnchor').value,consent:true,context:{rationale:$('dwRationale').value,counterEvidence:$('dwCounter').value,invalidation:$('dwInvalidation').value}});line(root,'p',r.status==='review-candidate'?'발행 선언 검토 후보 · 실제 경보 아님':'검토 보류 · '+reasons[r.reason]);line(root,'p',r.ticker+' · '+r.direction+' · '+r.anchor+' · '+r.targetFrom+' ~ '+r.targetTo+' · 기준 변동폭 '+r.eventMovePct+'%');for(const m of r.declaredModelResults)line(root,'p',m.modelId+' '+m.modelVersion+' · 선언 확률 '+pct(m.declaredProbability)+' · '+(m.thresholdMet?'연구 기준 충족':'연구 기준 미충족'));line(root,'p','근거: '+r.context.rationale+' · 반대: '+r.context.counterEvidence+' · 무효화: '+r.context.invalidation);line(root,'p','실제 확률·예상 범위 미확인 · 팝업·이메일·모델 반영 없음');}catch(e){line(root,'p',e.message);}};
clear();
