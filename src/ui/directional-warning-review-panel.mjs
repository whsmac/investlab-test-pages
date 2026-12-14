import {reviewDirectionalWarningCohort} from '../analysis/phase2-warning-review.mjs';
import {reviewDirectionalForecastCandidate} from '../analysis/shared-directional-forecast-candidate.mjs';
import {createDirectionalTracking} from '../analysis/shared-directional-tracking.mjs';
import {compareDirectionalRule,compareWarningModelVersions,MODEL_VERSION_REVIEW_FORMAT} from '../analysis/shared-directional-rule-review.mjs';
const $=id=>document.getElementById(id),line=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n;};
const pct=v=>v===null?'미확인':(100*v).toFixed(1)+'%',num=v=>v===null?'미확인':v.toFixed(2);
const statuses={paired:'공통 평가 포함',overlap:'계획 기간 중복','baseline-unavailable':'기준자료 미확보',pending:'기간 미종료','missing-observation':'종가 누락','missing-issue':'예측 누락','reference-mismatch':'기준 종가 불일치'};
const reasons={'historical-simulation':'과거 모의예측','not-pre-window':'관측 기간 시작 전 기록이 아님','stale-issue':'오래된 발행 기록','incomplete-model-or-baseline':'모델 또는 기준 종가 불완전'};
let packet=null,epoch=0,ruleEpoch=0;
function resetRule(clearFile=true){ruleEpoch++;if(clearFile)$('drFile').value='';$('drFile').disabled=!packet||!$('dwConsent').checked;$('drRun').disabled=!packet||!$('dwConsent').checked||!$('drFile').files.length;$('drResults').replaceChildren();$('drStatus').textContent='변경 검토 미연결 · 기존 기준 유지';}
const context=()=>({rationale:$('dwRationale').value,counterEvidence:$('dwCounter').value,invalidation:$('dwInvalidation').value});
function invalidateCandidate(){$('dwCandidate').replaceChildren();$('dwTrackSave').disabled=true;}
function clear(){epoch++;packet=null;resetRule();$('dwMetrics').replaceChildren();$('dwAudit').replaceChildren();invalidateCandidate();$('dwPreview').disabled=true;$('dwStatus').textContent='방향별 연구자료 미연결 · 실제 평가 0건';for(const id of ['dwAnchor','dwRationale','dwCounter','dwInvalidation'])$(id).value='';}
$('dwConsent').onchange=()=>{clear();$('dwFile').value='';$('dwFile').disabled=!$('dwConsent').checked;};
$('dwClear').onclick=()=>{$('dwConsent').checked=false;$('dwConsent').onchange();};
$('dwFile').onchange=async()=>{clear();const g=epoch;try{const f=$('dwFile').files[0];if(!f||f.size>8000000||!$('dwConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(g!==epoch||!$('dwConsent').checked)return;const r=reviewDirectionalWarningCohort(p,{asOf:new Date().toISOString(),consent:true});packet=p;resetRule();
 $('dwStatus').textContent=r.ticker+' · '+(r.direction==='up'?'급등':'급락')+' · '+(r.mode==='historical-simulation'?'과거 모의':'발행 선언')+' · '+r.horizon+' 관측일 · 기준 종가 대비 '+(r.direction==='up'?'+':'−')+r.movePct+'% · 공통 '+r.pairedCount+'/'+r.plannedCount+'건 · 기준 충족 '+r.eventCount+'건 · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족')+' · 실제 평가 0건';
 for(const m of r.metrics){const a=line($('dwMetrics'),'article','');line(a,'h3',m.modelId+' · '+m.version);line(a,'p','포착 '+m.tp+' / 미탐 '+m.fn+' / 오경보 '+m.fp+' / 기준 미충족·미경보 '+m.tn+'건');line(a,'p','포착률 '+pct(m.recall)+' · 미탐률 '+pct(m.missRate)+' · 적중률 '+pct(m.precision)+' · 비충족 구간 오경보율 '+pct(m.falsePositiveRate)+' · 전체 경보 중 오경보 '+pct(m.falseDiscoveryRate));line(a,'p','평균 선행 관측일 '+num(m.meanLeadSessions)+' · Brier '+num(m.brier));}
 for(const a of r.audit.slice(0,100))line($('dwAudit'),'p',a.anchor+' → '+a.end+' · '+statuses[a.status]+(a.firstHitDate?' · 최초 충족 '+a.firstHitDate:''));
 if(r.audit.length>100)line($('dwAudit'),'p','최초 100개 계획 표시');
 $('dwAnchor').value=p.plan.windows.at(-1)?.anchor??'';$('dwPreview').disabled=false;
 }catch(e){if(g===epoch)$('dwStatus').textContent='등록 보류: '+e.message;}};
for(const id of ['dwAnchor','dwRationale','dwCounter','dwInvalidation'])$(id).addEventListener('input',invalidateCandidate);
$('dwPreview').onclick=()=>{const root=$('dwCandidate');invalidateCandidate();try{if(!packet||!$('dwConsent').checked)throw Error('자료 이용조건 확인');const r=reviewDirectionalForecastCandidate(packet,{asOf:new Date().toISOString(),anchor:$('dwAnchor').value,consent:true,context:{rationale:$('dwRationale').value,counterEvidence:$('dwCounter').value,invalidation:$('dwInvalidation').value}});line(root,'p',r.status==='review-candidate'?'발행 선언 검토 후보 · 실제 경보 아님':'검토 보류 · '+reasons[r.reason]);line(root,'p',r.ticker+' · '+r.direction+' · '+r.anchor+' · '+r.targetFrom+' ~ '+r.targetTo+' · 기준 변동폭 '+r.eventMovePct+'%');for(const m of r.declaredModelResults)line(root,'p',m.modelId+' '+m.modelVersion+' · 선언 확률 '+pct(m.declaredProbability)+' · '+(m.thresholdMet?'연구 기준 충족':'연구 기준 미충족'));line(root,'p','근거: '+r.context.rationale+' · 반대: '+r.context.counterEvidence+' · 무효화: '+r.context.invalidation);line(root,'p','실제 확률·예상 범위 미확인 · 팝업·이메일·모델 반영 없음');$('dwTrackSave').disabled=r.status!=='review-candidate';}catch(e){line(root,'p',e.message);}};
$('dwTrackSave').onclick=()=>{try{if(!packet||!$('dwConsent').checked)throw Error('자료 이용조건 확인');const s=createDirectionalTracking(packet,{anchor:$('dwAnchor').value,recordedAt:new Date().toISOString(),context:context(),consent:true});const u=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-tracking-'+s.packet.plan.ticker+'-'+s.anchor+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);line($('dwCandidate'),'p','사전 추적 파일 저장 요청 완료 · 독립 검증 전');}catch(e){invalidateCandidate();line($('dwCandidate'),'p',e.message);}};
$('drFile').onchange=()=>resetRule(false);
$('drClear').onclick=()=>resetRule();
$('drRun').onclick=async()=>{resetRule(false);const g=ruleEpoch;try{const f=$('drFile').files[0];if(!packet||!$('dwConsent').checked||!f||f.size>16000)throw Error('방향별 연구자료 및 변경 검토 계획 확인');$('drRun').disabled=true;const p=JSON.parse(await f.text());if(g!==ruleEpoch||!packet||!$('dwConsent').checked)return;if(p.format===MODEL_VERSION_REVIEW_FORMAT){
 const r=compareWarningModelVersions(packet,p,{asOf:new Date().toISOString(),consent:true}),root=$('drResults');
 $('drStatus').textContent='버전 비교 · 검증 공통 '+r.evaluation.pairedCount+'/'+r.evaluation.plannedCount+'건 · '+(r.descriptiveGate?'기술 검토 가능':'표본/검증 조건 부족')+' · 실제 적용 없음';
 line(root,'h3','원본 '+r.originalVersion.id+' '+r.originalVersion.version+' → 후보 '+r.candidateVersion.id+' '+r.candidateVersion.version);
 line(root,'p','개발 '+p.developmentFrom+' ~ '+p.developmentThrough+' · 후보 고정 '+p.frozenAt+' · 별도 검증 '+p.evaluationFrom+' ~ '+p.evaluationTo);
 for(const [label,v] of [['개발 표본',r.development],['별도 검증 표본',r.evaluation]]){
  const el=line(root,'article','');line(el,'h4',label+' · 공통 '+v.pairedCount+'/'+v.plannedCount+'건 · 사건 '+v.eventCount+' / 대조 '+v.nonEventCount);
  for(const [name,k] of [['포착률','recall'],['미탐률','missRate'],['오경보율','falsePositiveRate']])line(el,'p',name+' '+pct(v.before[k])+' → '+pct(v.after[k]));
  line(el,'p','Brier '+num(v.before.brier)+' → '+num(v.after.brier)+' · 동일 선언 입력 해시가 아닌 표본 제외');
  for(const a of v.audit.slice(0,100))line(el,'p',a.anchor+' · '+(statuses[a.status]??(a.status==='different-input'?'입력 해시 불일치':a.status)));
 }
 line(root,'p','개선 가설: '+p.rationale);line(root,'p','원본/후보 해시 및 검증 기간은 선언값입니다. 독립 표본·실제 성능·승인 미검증 · 자동 적용 금지');
 const save=line(root,'button','연구계획 JSON 저장');save.type='button';save.onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(r.plan)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-model-review-'+p.researchId+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 return;
 }const r=compareDirectionalRule(packet,p,{asOf:new Date().toISOString(),consent:true});$('drStatus').textContent='공통 '+r.pairedCount+'/'+r.plannedCount+'건 · '+(r.minimumSampleMet?'기술통계 비교':'표본 부족')+' · 기존 기준 '+pct(r.appliedThreshold)+' 유지';const root=$('drResults');line(root,'p','비교 기간 '+r.plan.evaluationFrom+' ~ '+r.plan.evaluationTo+' · 변경 후보 '+pct(r.proposedThreshold)+' · 실제 적용 없음');for(const m of r.comparisons){const a=line(root,'article','');line(a,'h4',m.modelId+' · '+m.version);for(const [label,k] of [['포착률','recall'],['미탐률','missRate'],['적중률','precision'],['오경보율','falsePositiveRate']])line(a,'p',label+' '+pct(m.before[k])+' → '+pct(m.after[k]));}line(root,'p','검토 근거: '+r.plan.rationale);line(root,'p','사전 등록·독립 표본·승인 미확인 · 모델 및 경보 기준 변경 없음');}catch(e){if(g===ruleEpoch)$('drStatus').textContent='검토 보류: '+e.message;}finally{if(g===ruleEpoch)$('drRun').disabled=false;}};

clear();
