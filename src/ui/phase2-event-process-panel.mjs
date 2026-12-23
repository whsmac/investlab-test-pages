import {researchIndexLabel} from './phase2-research-display.mjs';
import {reviewRecoveryEvidence} from "../analysis/phase2-event-notebook.mjs";
let recoveryRows=[];
import {processHistoryRange,reviewEventProcess,PROCESS_STAGES,compareEventProcessRevisions,readEventProcessHistory,exportEventProcessHistory,MAX_PROCESS_VERSIONS,prepareProcessStageRevision} from '../analysis/phase2-event-process.mjs';
import {linkProcessSnapshot} from './phase2-event-notebook-panel.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
let event=null,epoch=0,history=[],pending=null,selectedIndex=null;
const MAX_VERSIONS=MAX_PROCESS_VERSIONS;
for(const [id,label] of PROCESS_STAGES){const o=add($('epStageChoice'),'option',label);o.value=id;}
function stageAllowed(){return !!event&&$('epConsent').checked&&history.length>0&&history.length<MAX_VERSIONS;}
function loadStageEditor(){const base=history.at(-1),stage=$('epStageChoice').value;const root=$('epStageEvidence');root.replaceChildren();$('epStageNote').value='';$('epStageState').value='unknown';$('epStageBase').textContent=base?'수정 기준: 최신 기록 v'+history.length+' · 표시 중인 과거 기록과 별도':'이전 연구를 먼저 불러오세요.';if(!base)return;const s=base.packet.stages[stage];if(!s)return;$('epStageState').value=s.status;$('epStageNote').value=s.note??'';for(const e of base.packet.evidence){const label=add(root,'label');label.className='check';const input=add(label,'input');input.type='checkbox';input.value=e.id;input.dataset.processStageEvidence=e.id;input.checked=s.evidenceIds.includes(e.id);add(label,'span',e.id+' · '+({'supports':'지지','contradicts':'반대','context':'맥락'}[e.stance])+' · '+e.observedDate+' · '+e.claim);}if(!base.packet.evidence.length)add(root,'p','연결할 기존 근거 없음');}
function invalidateStagePreview(){++epoch;pending=null;$('epRevisionOutput').replaceChildren();$('epRevisionStatus').textContent='수정 내용 비교 후 기록을 추가하세요.';controls();}
$('epStageChoice').onchange=()=>{invalidateStagePreview();loadStageEditor();};$('epStageState').onchange=invalidateStagePreview;$('epStageNote').oninput=invalidateStagePreview;$('epStageEvidence').onchange=invalidateStagePreview;
$('epStagePreview').onclick=()=>{if(!stageAllowed())return;invalidateStagePreview();try{const base=history.at(-1),asOf=new Date().toISOString();pending=prepareProcessStageRevision(base.packet,$('epStageChoice').value,{status:$('epStageState').value,note:$('epStageNote').value.trim()||null,evidenceIds:[...$('epStageEvidence').querySelectorAll('input:checked')].map(e=>e.value)},{event,consent:true,previousAsOf:base.asOf,asOf});drawDiff(pending.diff);$('epRevisionStatus').textContent=pending.diff.reviewRequired?'선택 단계 수정 비교 완료 · 아직 기록 추가하지 않음':'내용 변경 없음 · 기록 추가 불필요';controls();}catch(e){pending=null;$('epRevisionStatus').textContent='비교 보류: '+e.message+' · 기존 기록 유지';controls();}};
function controls(){const allowed=!!event&&$('epConsent').checked;$('epFile').disabled=!allowed||history.length>0;$('epRevisionFile').disabled=!allowed||!history.length||history.length>=MAX_VERSIONS;$('epRevisionKeep').disabled=!allowed||!pending||!pending.diff.reviewRequired||history.length>=MAX_VERSIONS;$('epNotebookLink').disabled=!allowed||selectedIndex===null;$('epHistoryExport').disabled=!allowed||!history.length;$('epHistoryImport').disabled=!allowed||history.length>0;$('epStageFields').disabled=!stageAllowed();$('epStagePreview').disabled=!stageAllowed();}
function clear(){++epoch;history=[];pending=null;selectedIndex=null;$('epNotebookStatus').textContent='';$('epHistoryStatus').textContent='백업 미연결';for(const id of ['epFile','epRevisionFile','epHistoryImport'])$(id).value='';for(const id of ['epOutput','epRevisionOutput','epHistory'])$(id).replaceChildren();$('epRevisionStatus').textContent='이전 연구를 먼저 불러오세요.';$('epStatus').textContent=event?'사건 '+event.id+' · 근거 미연결':'사건 미선택';loadStageEditor();controls();}
export function setProcessEvent(e,rows=[]){recoveryRows=e?rows:[];event=e?{id:e.id,ticker:e.ticker,date:e.date}:null;$('epConsent').checked=false;$('epConsent').disabled=!event;clear();}
function drawEvidenceQuality(root,q){const box=add(root,'div');box.className='claim';box.dataset.processEvidenceQuality='true';add(box,'h4','근거 중복·개정 후보 검사');add(box,'p','입력 '+q.declaredCount+'건 · 동일 선언 제외 '+q.distinctDeclaredCount+'건 · 중복 선언 '+q.duplicateCount+'건 · 동일 버전 상이 기록 '+q.sameVersionVariantCount+'건 · 개정 후보 '+q.editionCandidateCount+'건 · 단계 미연결 '+q.unreferencedCount+'건');add(box,'p','동일 URL·분야·지표·관측일 기준의 선언 비교입니다. 개정 순서·원본 동일성·독립성은 미검증이며 기존 근거/반론과 연구 집계를 자동 변경하지 않습니다.');for(const x of q.rows.filter(v=>v.status!=='distinct-declaration'||!v.stageIds.length).slice(0,20)){const p=add(box,'p',x.id+' · '+({'exact-declared-duplicate':'동일 선언 중복 후보','same-version-variant':'동일 버전 상이 기록','edition-candidate':'개정 후보','distinct-declaration':'별도 선언'}[x.status])+(x.duplicate?' · 대표 선언 '+x.canonicalId:'')+(x.sameVersionVariantIds.length?' · 동일 버전 '+x.sameVersionVariantIds.join(', '):'')+(x.otherVersionCandidateIds.length?' · 다른 버전 '+x.otherVersionCandidateIds.join(', '):'')+(!x.stageIds.length?' · 단계 미연결':''));p.dataset.evidenceQualityId=x.id;}if(q.rows.filter(v=>v.status!=='distinct-declaration'||!v.stageIds.length).length>20)add(box,'p','검토 후보 최대 20건 표시');}
function drawStageTiming(root,t){
 const box=add(root,'div');box.className='claim';box.dataset.processPriorTiming='true';
 add(box,'h4','사전 단계 관측일·가용일 비교');
 add(box,'p','입력된 사건 전 가용 선언만 대상입니다. 관측일은 가용일과 다르며 선행기간은 UTC 달력일 기준; 단계 간 중복 근거는 전체 집계에서 한 번만 계산합니다. 실제 최초 위험징후 미확인.');
 const display=(label,v)=>v?label+' '+v.id+' · 관측 '+v.observedDate+' (사건 전 '+v.observedLeadDays+'일) · 가용 '+v.availableAt+' (사건 전 '+v.availableLeadDays+'일)':label+' 미확인';
 for(const s of [{id:'overall',...t.overall},...t.stages]){const row=add(box,'section');row.dataset.processTimingStage=s.id;add(row,'h5',s.id==='overall'?'사전 3단계 전체':new Map(PROCESS_STAGES).get(s.id));add(row,'p','지지 '+s.supportCount+'건 · 반대 '+s.contraryCount+'건 · 가용 미확인 '+s.missingAvailability+'건 · 당일/이후 '+s.sameDayOrLater+'건');add(row,'p',display('가장 이른 지지 관측',s.firstObserved));add(row,'p',display('가장 이른 지지 가용',s.firstAvailable));add(row,'p',display('가장 이른 반대 가용',s.firstContrary));}
 const group=add(box,'section');
 group.dataset.processTimingDomains='true';
 const active=t.domains.filter(d=>d.firstAvailable);
 add(group,'h5','분야별 최초 징후 후보 · 사건 전 가용 '+active.length+'/16개 분야');
 add(group,'p','가장 먼저 이용할 수 있었던 지지 근거 순입니다. 같은 출처·판본·지표·관측일의 기록이 다르면 해당 기록을 비교에서 뺍니다. 분야 간 시차가 원인 관계를 의미하지는 않습니다.');
 const empty=[];
 for(const d of t.domains){
  if(!d.firstAvailable&&!d.firstContrary&&!d.withheld&&!d.missingAvailability&&!d.sameDayOrLater){
   empty.push(d.label);continue;
  }
  const row=add(group,'section');row.dataset.processTimingDomain=d.id;
  add(row,'h6',d.label);
  add(row,'p',display('첫 지지 관측',d.firstObserved));
  add(row,'p',display('첫 지지 가용',d.firstAvailable));
  if(d.firstAvailable){
   add(row,'p','첫 가용 근거의 관측일부터 가용일까지 '+d.publicationLagDays+'일');
   if(d.firstIds.length>1)add(row,'p','같은 시각 최초 가용 근거 '+d.firstIds.join(', '));
  }
  if(d.firstContrary)add(row,'p',display('첫 반대 가용',d.firstContrary));
  add(row,'p','동일 판본 상이 기록 제외 '+d.withheld+'건 · 가용 미확인 '+d.missingAvailability+'건 · 당일/이후 '+d.sameDayOrLater+'건');
 }
 if(empty.length)add(group,'p','비교할 지지·반대 근거 없음 · '+empty.join(', '));
}
function drawFactorRoles(root,r){
 const box=add(root,'div');box.className='claim';box.dataset.processFactorRoles='true';
 const labels={antecedent:'사전 구조적 취약성·이상징후·복합 위험',trigger:'직접 촉발 요인',spread:'위험 확산 요인',recovery:'안정·회복 요인'};
 const statuses={hypothesis:'검토 가설',unknown:'미확인','not-applicable':'미적용 가설'};
 add(box,'h4','위험 요인별 근거 구분');
 add(box,'p','사용자가 지정한 역할입니다. 관측일·가용일은 사건일 기준이며 가설을 실제 인과관계나 고정된 발생 순서로 확정하지 않습니다. 동일 선언은 역할별 한 번, 전체에서도 한 번 집계합니다.');
 add(box,'p','연결된 고유 선언 '+r.distinctLinkedDeclarations+'건 · 복수 역할 연결 '+r.reusedAcrossRoles.length+'건');
 for(const v of r.roles){const row=add(box,'section');row.dataset.processFactorRole=v.id;add(row,'h5',labels[v.id]);add(row,'p',v.stages.map(s=>new Map(PROCESS_STAGES).get(s.id)+' '+statuses[s.status]).join(' · '));add(row,'p','지지 '+v.stances.supports+'건 · 반대 '+v.stances.contradicts+'건 · 맥락 '+v.stances.context+'건');add(row,'p','관측일 전 '+v.dateCounts.before+' / 당일 '+v.dateCounts.sameDay+' / 이후 '+v.dateCounts.after+' · 가용 선언 전 '+v.availabilityCounts.prior+' / 당일·이후 '+v.availabilityCounts.sameDayOrLater+' / 미확인 '+v.availabilityCounts.unknown);add(row,'p','연결 위험분야 '+(v.domainIds.join(', ')||'미확인'));}
 for(const g of r.reusedAcrossRoles.slice(0,20)){const row=add(box,'p','동일 선언 '+g.canonicalId+' · '+g.roleIds.map(id=>labels[id]).join(' / ')+' · 연결 ID '+g.linkedIds.join(', ')+' (독립 근거 아님)');row.dataset.processFactorReuse=g.canonicalId;}
 if(r.reusedAcrossRoles.length>20)add(box,'p','복수 역할 연결 최대 20건 표시 · 단계별 원래 근거는 전체 유지');
}
function draw(r){const root=$('epOutput');root.replaceChildren();add(root,'p',researchIndexLabel(r.event.ticker)+' · '+r.event.date+' · '+({unknown:'유형 미확인','gradual-hypothesis':'점진적 위험 가설','sudden-hypothesis':'돌발사건 가설'}[r.caseType]));add(root,'p',r.earliest?'입력된 사전 지지 근거 중 최초 가용일 '+r.earliest.availableAt+' · 사건일 전 '+r.leadCalendarDays+' 달력일 · '+r.earliest.id:'입력된 사전 지지 근거 없음 (실제 위험 부재 아님)');const v=r.priorReview;add(root,'p','사전 기준 '+v.cutoffAt+' (사건일 UTC 자정 이전) · 사전 단계 고유 근거 '+v.distinctEvidenceCount+'건');add(root,'p','사전 가용 선언: 지지 '+v.supports+'건 · 반대 '+v.contradicts+'건 · 맥락 '+v.context+'건 / 가용 미확인 '+v.missingAvailability+'건 · 당일 또는 이후 '+v.sameDayOrLater+'건');add(root,'p','사전 근거의 선언 URL '+v.declaredUrlCount+'개 · URL/버전 '+v.declaredUrlVersionCount+'개 · 지지·반대 혼재 URL '+v.mixedStanceUrlCount+'개 (독립 출처 수 또는 인과 검증 아님)');drawStageTiming(root,r.priorTiming);drawPriorSequence(root,r.priorSequence);drawRecovery(root,reviewRecoveryEvidence(r,recoveryRows));drawFactorRoles(root,r.factorRoles);drawEvidenceQuality(root,r.evidenceQuality);for(const s of r.stages){const d=add(root,'details');d.open=true;add(d,'summary',s.label+' · '+({hypothesis:'검토 가설',unknown:'미확인','not-applicable':'미적용 가설'}[s.status]));if(s.note)add(d,'p',s.note);for(const e of s.evidence){const box=add(d,'div');add(box,'p',e.id+' · '+e.domainId+' / '+(e.indicatorId??'분야 근거')+' · '+({supports:'지지',contradicts:'반대',context:'맥락'}[e.stance])+' · '+(e.declaredPrior?'사전 가용 선언':'사전 가용 미확인/사후'));add(box,'p',e.claim);add(box,'p','관측 '+e.observedDate+' · 공개 '+e.publishedAt+' · 가용 '+(e.availableAt??'미확인')+' · 버전 '+e.sourceVersion);const a=add(box,'a','사용자 선언 원문 출처');a.href=e.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}$('epStatus').textContent='6단계 입력 가설 검토 · 원문·가용시각·인과 독립 검증 전 · 실제 최초 징후 및 예측 아님';}
function showVersion(i){const v=history[i];if(!v||!$('epConsent').checked)return;selectedIndex=i;$('epNotebookStatus').textContent='연결 대상: 심층연구 v'+(i+1);controls();draw(v.review);$('epStatus').textContent+=' · 기록 v'+(i+1)+' / 최신 비교 기준 v'+history.length+' · '+(v.restored?'백업 선언 기록 ':'현재 탭 등록 ')+v.asOf;}
function renderHistory(){loadStageEditor();const root=$('epHistory');root.replaceChildren();history.forEach((v,i)=>{const d=add(root,'div');const b=add(d,'button','기록 v'+(i+1)+' 보기'+(i===history.length-1?' (최신 비교 기준)':''));b.type='button';b.className='secondary';b.onclick=()=>showVersion(i);add(d,'p',(v.restored?'복원된 선언 시각 ':'현재 탭 등록 ')+v.asOf+(v.diff?' · 신규 근거 '+v.diff.added.length+'건 · 변경 단계 '+v.diff.changedStages.length+'개':' · 최초 입력'));});appendRange(root);}
function drawDiff(r){const root=$('epRevisionOutput');root.replaceChildren();add(root,'p','이전 '+r.previousAsOf+' → 새 입력 '+r.asOf+' · '+(r.reviewRequired?'재검토 필요':'내용 변경 없음'));add(root,'p','신규 근거 '+r.added.length+'건 · 변경 단계 '+r.changedStages.length+'개'+(r.caseTypeChanged?' · 사건 유형 가설 변경':''));const labels=new Map(PROCESS_STAGES);if(r.changedStages.length)add(root,'p','변경 단계: '+r.changedStages.map(x=>labels.get(x)).join(' · '));for(const e of r.added)add(root,'p',e.id+' · '+({supports:'지지',contradicts:'반대',context:'맥락'}[e.stance])+' · '+e.domainId+' · 버전 '+e.sourceVersion+' · 가용 '+(e.availableAt??'미확인')+' · '+(e.declaredPreEvent?'사건 전 가용 선언':'사건 전 가용 미확인/사후')+' · 이전 연구에서 확인되지 않은 신규 입력');drawReviewCandidate(root,r.reviewCandidate);drawEvidenceQuality(root,r.evidenceQuality);if(r.evidenceQuality.newDuplicateCount)add(root,'p','신규 입력 중 동일 선언 중복 '+r.evidenceQuality.newDuplicateCount+'건 · 기존 기록과 구분');const a=r.previousReview,b=r.currentReview;add(root,'p','사전 단계 가용 선언: 지지 '+a.supports+' → '+b.supports+'건 · 반대 '+a.contradicts+' → '+b.contradicts+'건 · 맥락 '+a.context+' → '+b.context+'건');add(root,'p','독립 원문 검증·자동 재분석·모델 반영·실제 경보 없음');}
$('epConsent').onchange=clear;$('epClear').onclick=()=>{$('epConsent').checked=false;clear();};
$('epFile').onchange=async()=>{const f=$('epFile').files[0],n=++epoch;$('epFile').value='';try{if(!f||f.size>1000000||!event||!$('epConsent').checked||history.length)throw Error('사건과 파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!event||!$('epConsent').checked||history.length)return;const asOf=new Date().toISOString(),review=reviewEventProcess(p,{event,consent:true,asOf});history=[{packet:p,asOf,review,diff:null}];renderHistory();showVersion(0);$('epRevisionStatus').textContent='새 근거를 포함한 전체 연구 JSON을 선택하세요.';controls();}catch(e){if(n===epoch)$('epStatus').textContent='검토 보류: '+e.message;}};
$('epRevisionFile').onchange=async()=>{const f=$('epRevisionFile').files[0],n=++epoch,base=history.at(-1);$('epRevisionFile').value='';pending=null;loadStageEditor();$('epRevisionOutput').replaceChildren();controls();try{if(!f||f.size>1000000||!base||!event||!$('epConsent').checked||history.length>=MAX_VERSIONS)throw Error('기존 기록·새 파일 및 이용조건 확인');const packet=JSON.parse(await f.text());if(n!==epoch||!event||!$('epConsent').checked||history.at(-1)!==base)return;const asOf=new Date().toISOString(),diff=compareEventProcessRevisions(base.packet,packet,{event,consent:true,previousAsOf:base.asOf,asOf});const review=reviewEventProcess(packet,{event,consent:true,asOf});pending={packet,asOf,review,diff};drawDiff(diff);$('epRevisionStatus').textContent=diff.reviewRequired?'재검토 후보 비교 완료 · 아직 기록 추가하지 않음':'내용 변경 없음 · 기록 추가 불필요';controls();}catch(e){if(n===epoch)$('epRevisionStatus').textContent='비교 보류: '+e.message+' · 기존 기록 유지';}};
$('epRevisionKeep').onclick=()=>{if(!pending||!pending.diff.reviewRequired||!$('epConsent').checked||history.length>=MAX_VERSIONS)return;history.push(pending);pending=null;renderHistory();showVersion(history.length-1);$('epRevisionStatus').textContent='현재 탭에 비교 기록 추가 · 실제 검증 승인 아님'+(history.length===MAX_VERSIONS?' · 기록 한도 도달':'');controls();};
$('epNotebookLink').onclick=()=>{try{const v=history[selectedIndex];if(!v||!event||!$('epConsent').checked)throw Error('연구 버전 및 이용조건 확인');const id=linkProcessSnapshot(event,{version:selectedIndex+1,asOf:v.asOf,packet:v.packet});$('epNotebookStatus').textContent='연구노트 '+id+'에 심층연구 v'+(selectedIndex+1)+' 연결 · 서버 저장 없음';}catch(e){$('epNotebookStatus').textContent='연결 보류: '+e.message;}};
$('epHistoryExport').onclick=()=>{
 try{if(!event||!$('epConsent').checked||!history.length)throw Error('연구 기록 및 이용조건 확인');const raw=exportEventProcessHistory(history,{event,consent:true,asOf:new Date().toISOString()});const blob=new Blob([JSON.stringify(raw,null,2)],{type:'application/json'});if(blob.size>10000000)throw Error('백업 파일 10MB 한도');const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='INVESTLAB-local-event-process-history.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);$('epHistoryStatus').textContent='개인 기기에 JSON 백업 요청 · 실제 저장 위치 확인 필요';}catch(e){$('epHistoryStatus').textContent='백업 보류: '+e.message;}
};
$('epHistoryImport').onchange=async()=>{
 const f=$('epHistoryImport').files[0],n=++epoch;$('epHistoryImport').value='';
 try{if(!f||f.size>10000000||!event||!$('epConsent').checked||history.length)throw Error('빈 연구 기록·사건 및 이용조건 확인');const raw=JSON.parse(await f.text());if(n!==epoch||!event||!$('epConsent').checked||history.length)return;
 const result=readEventProcessHistory(raw,{event,consent:true,asOf:new Date().toISOString()});
 history=result.history;pending=null;renderHistory();showVersion(history.length-1);$('epRevisionStatus').textContent='새 근거를 포함한 전체 연구 JSON을 선택하세요.';$('epHistoryStatus').textContent='백업 '+history.length+'개 기록 복원 · 선언 시각/원본 독립 검증 전';controls();
 }catch(e){if(n===epoch)$('epHistoryStatus').textContent='복원 보류: '+e.message+' · 기존 기록 유지';}
};
setProcessEvent(null);

function drawReviewCandidate(root,r){
 const box=add(root,'div');box.className='claim';box.dataset.processReviewCandidate=r.status;
 const labels={'research-review-candidate':'기존 연구 재검토 후보','record-quality-review':'자료 정리·연결 검토 후보','no-change':'재검토 변경 없음'};
 add(box,'h4',labels[r.status]);
 const reasons={'case-hypothesis-change':'사건 유형 가설 변경','new-linked-counterevidence':'신규 연결 반론','counterevidence-reference-removed':'기존 반론의 단계 연결 해제','stage-hypothesis-or-evidence-change':'단계 가설 또는 근거 변경','linked-version-review':'연결 개정/상이 기록 검토','new-linked-evidence':'신규 연결 근거','duplicate-declaration':'중복 선언','unlinked-evidence':'단계 미연결 근거','equivalent-reference-change':'동일 선언의 연결 방식 변경'};
 add(box,'p',r.reasons.length?r.reasons.map(k=>reasons[k]).join(' · '):'내용 변화 없음');
 for(const s of r.stageChanges)add(box,'p',new Map(PROCESS_STAGES).get(s.id)+' · '+(s.semanticChange?'가설/근거 변경':'동일 선언 연결 변경')+' · 연결 추가 '+s.addedReferenceIds.length+'건 / 해제 '+s.removedReferenceIds.length+'건');
 add(box,'p','신규 연결 반론 '+r.newlyLinkedContrary.length+'건 · 반론 연결 해제 '+r.removedCounterRefs.length+'건. 기존 근거 원본은 보존됩니다.');
 const stageLabels=new Map(PROCESS_STAGES);
 for(const [label,refs] of [['반론 연결',r.addedCounterRefs],['반론 해제',r.removedCounterRefs]]){
  for(const ref of refs)add(box,'p',label+' · '+stageLabels.get(ref.stageId)+' · '+ref.evidenceId);
 }
 add(box,'p','같은 내용·출처·버전·시각의 반론은 한 건으로 세고, 단계별 연결 변경은 따로 표시합니다.');
 add(box,'p','입력 파일 기준 자동 후보 분류만 수행합니다. 연구 완료/재개·모델·경보 자동 변경 없음.');
}
function drawPriorSequence(root,x){
 const box=add(root,'section');box.id='epPriorSequence';
 add(box,'h4','사건 전 근거가 쌓인 순서');
 add(box,'p','정확히 같은 선언은 한 번만 셉니다. 가용 시각이 같으면 함께 반영하며 한 근거가 여러 단계에 연결될 수 있습니다. 실제 단계 진행이나 인과를 확정하지 않습니다.');
 if(!x.timeline.length){add(box,'p','사건 전에 가용한 근거 미확인');return;}
 const choice=add(add(box,'label','검토할 가용 시각(UTC) '),'select');
 choice.style.cssText='min-height:44px;max-width:100%';
 for(const [i,t] of x.timeline.entries())choice.add(new Option(t.at,String(i)));
 const out=add(box,'div');out.setAttribute('role','status');
 const names=new Map(PROCESS_STAGES);
 const display=ids=>ids.map(id=>names.get(id)).join(' · ')||'없음';
 choice.onchange=()=>{
  const t=x.timeline[choice.selectedIndex],c=t.counts;
  out.replaceChildren();
  add(out,'p','이 시각 추가 · 지지 '+c.supports+'건 · 반대 '+c.contradicts+'건 · 맥락 '+c.context+'건 · 여러 단계 공유 '+t.shared+'건');
  add(out,'p','누적 지지 단계 · '+display(t.supported));
  add(out,'p','누적 반대 단계 · '+display(t.opposed));
  add(out,'p','지지와 반대가 모두 있는 단계 · '+display(t.conflict));
 };
 choice.onchange();
}


function drawRecovery(root,x){
 const box=add(root,'section');box.id='epRecoveryEvidence';box.style.overflowWrap='anywhere';
 add(box,'h4','사건 종가 회복과 근거 가용일');
 const state={insufficient:'후속 관측 부족','no-threshold-decline':'3% 이상 하락 미관측','not-recovered':'관측 구간 내 미회복','recovered-at-end':'마지막 종가 기준 회복','recovered-then-below':'최초 회복 후 마지막 종가 재하회'};
 add(box,'p',state[x.status]+' · 후속 '+x.observations+'/60개 · '+(x.through??'기준일 미확인')+'까지');
 if(x.decline)add(box,'p','사건 종가 대비 3% 이상 첫 하락 '+x.decline+' · 사건 종가 이상 첫 회복 '+(x.recovery??'미관측'));
 add(box,'p','중복 제외 '+x.items.length+'건 · 회복 단계만 '+x.exclusive+'건 · UTC 날짜 기준 사후 비교로 당일 선후와 인과관계는 미확인');
 const role={antecedent:'사전',trigger:'촉발',spread:'확산'};
 const label={unknown:'가용일 미상','no-window':'가격 구간 없음',outside:'관측 종료 후',prior:'사건 전',event:'사건 당일','before-drop':'하락 기준 도달 전',drop:'하락 기준 도달일',pending:'하락 후 회복 미관측',between:'하락 후 회복 전',same:'회복 당일',after:'회복 후'};
 for(const item of x.items)add(box,'p',[item.ids.join(' / '),({supports:'지지',contradicts:'반대',context:'참고'})[item.stance],item.date,label[item.timing],item.otherRoles.length?item.otherRoles.map(k=>role[k]).join('·')+' 근거 재사용':'회복 단계만'].filter(Boolean).join(' · '));
}

function appendRange(root){
 if(history.length<2)return;
 const panel=add(root,'details','');panel.dataset.processRange='local';
 add(panel,'summary','연구 기록 구간 비교');
 function pick(label,start,end){
  const s=add(add(panel,'label',label+' '),'select','');
  for(let n=start;n<=end;n++)add(s,'option','v'+n).value=String(n);
  s.onchange=refresh;return s;
 }
 const from=pick('시작 기록',1,history.length-1),to=pick('종료 기록',2,history.length);
 to.value=String(history.length);
 const out=add(panel,'div','');out.setAttribute('aria-live','polite');
 const names=new Map(PROCESS_STAGES);
 const state={hypothesis:'가설',unknown:'미확인','not-applicable':'미적용'};
 function refresh(){
  out.replaceChildren();
  if(!$('epConsent').checked||!root.contains(panel))return;
  for(const option of to.options)option.disabled=Number(option.value)<=Number(from.value);
  if(Number(to.value)<=Number(from.value))to.value=String(Number(from.value)+1);
  const x=processHistoryRange(history,Number(from.value),Number(to.value));
  add(out,'p','v'+x.from+' → v'+x.to+' · 사건 유형 변경 '+x.typeChanges+'회'+(x.typeRestored?' · 시작 유형으로 복귀':''));
  for(const s of x.stages)add(out,'p',names.get(s.id)+' · 내용 변경 '+s.edits+'회 · 동일 근거 연결만 변경 '+s.linkOnly+'회'+(s.restored?' · 시작 상태로 복귀':''));
  for(const step of x.steps){
   const row=add(out,'details','');
   add(row,'summary','v'+step.version+' · 추가 근거 '+step.added+'건 · 변경 단계 '+step.changes.length+'개');
   add(row,'p',step.asOf+(step.caseTypeChanged?' · 사건 유형 변경':''));
   for(const change of step.changes){
    add(row,'h5',names.get(change.id));
    add(row,'p','이전 '+state[change.oldStatus]+' · '+(change.oldNote??'내용 없음'));
    add(row,'p','변경 '+state[change.newStatus]+' · '+(change.newNote??'내용 없음'));
    if(change.addedIds.length)add(row,'p','연결 '+change.addedIds.join(', '));
    if(change.removedIds.length)add(row,'p','해제 '+change.removedIds.join(', '));
   }
  }
 }
 panel.ontoggle=()=>{if(panel.open&&!out.childElementCount)refresh();};
}

