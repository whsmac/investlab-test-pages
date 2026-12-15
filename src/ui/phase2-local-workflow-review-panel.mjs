// Explicit local file review only. No upload, storage, auto-reopen or publication.
import {reviewStructuralWorkflow} from '../analysis/phase2-structural-workflow-review.mjs';
import {reviewEventRereviewQueue} from '../analysis/phase2-event-rereview-queue.mjs';
const $=id=>document.getElementById(id),root=$('localWorkflowReview'),consent=$('lwrConsent'),mode=$('lwrMode'),file=$('lwrFile'),run=$('lwrRun'),status=$('lwrStatus'),output=$('lwrOutput');
let epoch=0;
const add=(p,t,s)=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n};
const states={'unregistered':'미등록 후보','process-missing':'심층연구 누락','followup-missing':'후속 관측 누락','followup-partial':'후속 관측 일부','observation-window-complete':'관측기간 충족 (미검증)','completed-local':'로컬 완료 선언','historical-identity-only':'이전 후보 이력','not-in-replay':'현재 발굴 기록과 미연결','identity-or-chronology-mismatch':'식별 또는 시점 불일치','process-before-discovery':'발굴 이전 연구시점','followup-source-or-vintage-mismatch':'후속 출처 또는 자료 버전 불일치','blocked':'연결 또는 입력 확인 필요','counterevidence-review':'반대 근거 재검토','substantive-review':'내용 재검토','record-quality-review':'기록 품질 검토','no-change':'변경 없음'};
const reasons={'event-mismatch':'사건 식별 불일치','missing-or-stale-base':'기준 연구 버전 누락 또는 변경','proposal-chronology-mismatch':'제안 시각 순서 불일치','competing-proposals':'동일 연구에 복수 제안','workflow-link-review':'기존 발굴·연구 연결 재검토','invalid-revision-or-original-changed':'잘못된 개정 또는 기존 근거 변경','case-hypothesis-change':'사건 유형 가설 변경','new-linked-counterevidence':'신규 연결 반론','counterevidence-reference-removed':'기존 반론의 단계 연결 해제','stage-hypothesis-or-evidence-change':'단계 가설 또는 근거 변경','linked-version-review':'연결 개정/상이 기록 검토','new-linked-evidence':'신규 연결 근거','duplicate-declaration':'중복 선언','unlinked-evidence':'단계 미연결 근거','equivalent-reference-change':'동일 선언의 연결 방식 변경'};
const actions={'resolve-link-or-input':'연결·입력 오류 해결 후 재검토','retain-original':'기존 연구 유지','explicit-reopen-and-review':'새 근거와 이유를 확인한 뒤 명시적 재개','explicit-review':'기존 연구와 새 근거 직접 비교'};
const stages={structure:'시장 구조',early:'사전 징후',compound:'복합 조건',trigger:'촉발',spread:'확산',recovery:'회복'};
function showRereviewReason(root,x){
 root.dataset.rereviewProposal=x.id;
 add(root,'p','제안 '+x.id+' · 사건 '+x.eventId);
 add(root,'p','기준 심층연구 노트 v'+x.baseProcessNotebookVersion+' / 현재 심층연구 노트 '+(x.currentProcessNotebookVersion===null?'미연결':'v'+x.currentProcessNotebookVersion)+' / 현재 연구 노트 '+(x.currentNotebookVersion===null?'미연결':'v'+x.currentNotebookVersion));
 add(root,'p','제안 기준시각 '+x.proposedAsOf+' · 신규 입력 접수 선언 '+x.receivedAt);
 add(root,'p','판단 근거: '+(x.reasons.map(k=>reasons[k]??'별도 검토 필요').join(' · ')||'변경 없음'));
 add(root,'p','다음 작업: '+(actions[x.nextAction]??'직접 검토 필요'));
 if(x.changedStages.length)add(root,'p','변경 단계: '+x.changedStages.map(k=>stages[k]??k).join(' · '));
 for(const e of x.added){const p=add(root,'p','신규 입력 '+e.id+' · '+({supports:'지지',contradicts:'반대',context:'맥락'}[e.stance]??'미확인')+' · '+(e.linked?'단계 연결':'단계 미연결')+' · '+(e.declaredPreEvent?'사전 가용 선언 (사후 입력)':'사전 가용 미확인/사후')+' · 기존 예측 근거 아님');p.dataset.rereviewEvidence=e.id;}
 if(x.newlyLinkedContrary?.length)add(root,'p','신규 연결 반론 ID: '+x.newlyLinkedContrary.join(', '));
 if(x.removedCounterRefs?.length)add(root,'p','연결 해제 반론: '+x.removedCounterRefs.map(e=>e.evidenceId+' ('+(stages[e.stageId]??e.stageId)+')').join(', '));
 add(root,'p','기존 연구 및 이전 판단 보존 · 자동 재개·변경 없음');
}
function sync(){mode.disabled=file.disabled=!consent.checked;run.disabled=!consent.checked||!file.files.length;}
function clear(message='자료 미연결'){++epoch;output.replaceChildren();status.textContent=message;sync()}
function reset(){consent.checked=false;file.value='';clear()}
const current=g=>g===epoch&&consent.checked&&root.open&&$('evtTab1').getAttribute('aria-selected')==='true';
consent.onchange=()=>{file.value='';clear()};mode.onchange=()=>{file.value='';clear('검토 종류 변경 · 파일 다시 선택')};file.onchange=()=>clear('파일 선택 · 검토 실행 필요');
$('lwrClear').onclick=reset;
root.addEventListener('toggle',()=>{if(!root.open)reset()});
for(const id of ['evtTab2','evtTab3','evtTab4'])$(id).addEventListener('click',reset);
const tabObserver=new MutationObserver(()=>{if($('evtTab1').getAttribute('aria-selected')!=='true')reset()});
tabObserver.observe($('evtTab1'),{attributes:true,attributeFilter:['aria-selected']});
window.addEventListener('pagehide',reset);
run.onclick=async()=>{clear();const g=epoch,f=file.files[0],selected=mode.value;try{
 if(!current(g)||!f||!f.size||f.size>2000000)throw Error('file');
 run.disabled=true;status.textContent='기기 내 검토 중';const p=JSON.parse(await f.text());if(!current(g))return;
 const options={consent:true,asOf:new Date().toISOString()};
 const r=selected==='workflow'?await reviewStructuralWorkflow(p,options):await reviewEventRereviewQueue(p,options);
 if(!current(g))return;
 const rows=selected==='workflow'?r.tasks:r.queue;
 status.textContent=(r.classification==='synthetic'?'합성자료 (기능 검증용)':'사용자 제공 미검증 자료')+' · 검토 후보 '+rows.length+'건 · 실제 경보 아님';
 for(const [k,v] of Object.entries(r.counts))add(output,'p',(states[k]??'기타 검토 상태')+' '+v+'건');
 for(const x of rows.slice(0,50)){const a=add(output,'article','');add(a,'h4',x.researchId??'미등록 연구');add(a,'p',selected==='workflow'?(x.qualificationDate??'미확인')+' · '+(states[x.status]??'검토 필요')+' · 연구 상태 '+(x.notebookStatus==='completed'?'완료 선언':x.notebookStatus==='active'?'진행 중':'미확인'):(states[x.priority]??'검토 필요')+' · '+(x.nextAction==='explicit-reopen-and-review'?'명시적 연구 재개 검토':'자동 반영 없음'));if(selected==='rereview')showRereviewReason(a,x);}
 if(rows.length>50)add(output,'p','미표시 '+(rows.length-50)+'건');
 add(output,'p','기존 연구 변경 없음 · 실제 원본·가용시점 미검증 · 자동 연구·모델·경보 반영 없음');
 }catch{if(current(g)){output.replaceChildren();status.textContent='검토 보류 · 파일 형식, 자료 시점 및 이용조건 확인';}}finally{if(current(g))sync();}};
reset();
