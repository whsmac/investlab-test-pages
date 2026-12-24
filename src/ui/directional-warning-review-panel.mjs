import {showWindowEvidence} from './warning-window-evidence.mjs';
import {showAuditList,showAuditRows} from './directional-audit-list.mjs';
import {openDirectionalReview} from './common-alert-review-panel.mjs';
import {showRates,showPairs} from './phase2-warning-summary.mjs';
import {researchModelLabel,researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';
import {directionalAnchorReview,compareWarningDirections,reviewDirectionalWarningCohort} from '../analysis/phase2-warning-review.mjs';
import {reviewDirectionalForecastCandidate} from '../analysis/shared-directional-forecast-candidate.mjs';
import {createDirectionalTracking} from '../analysis/shared-directional-tracking.mjs';
import {compareDirectionalRule,compareWarningModelVersions,MODEL_VERSION_REVIEW_FORMAT,createWarningModelVersionHistory,MODEL_VERSION_HISTORY_FORMAT,reviewWarningModelReadiness} from '../analysis/shared-directional-rule-review.mjs';
const $=id=>document.getElementById(id),line=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n;};
const pct=v=>v===null?'미확인':(100*v).toFixed(1)+'%',num=v=>v===null?'미확인':v.toFixed(2);
const statuses={paired:'공통 평가 포함',overlap:'계획 기간 중복','baseline-unavailable':'기준자료 미확보',pending:'기간 미종료','missing-observation':'종가 누락','missing-issue':'예측 누락','reference-mismatch':'기준 종가 불일치'};
const reasons={overlap:'앞선 계획 기간과 중복','historical-simulation':'과거 모의예측','not-pre-window':'관측 기간 시작 전 기록이 아님','stale-issue':'오래된 발행 기록','incomplete-model-or-baseline':'모델 또는 기준 종가 불완전'};
let packet=null,epoch=0,ruleEpoch=0;
const versionHistory=createWarningModelVersionHistory();
function downloadHistory(raw,name){const u=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function renderHistory(root){const section=line(root,'section','');section.id='drHistory';const list=versionHistory.list();line(section,'h4','모델 개선 로컬 연구이력');line(section,'p','보존 '+list.length+'건 · 원본 예측/관측 및 고정 계획 포함 · 서버 저장 없음');for(const h of list)line(section,'p','기록 '+h.version+' · '+h.asOf+' · 검증 공통 '+h.result.evaluation.pairedCount+'/'+h.result.evaluation.plannedCount+'건');const save=line(section,'button','연구이력 JSON 저장');save.type='button';save.disabled=!list.length;save.onclick=()=>downloadHistory(versionHistory.export({consent:true}),'INVESTLAB-model-history.json');line(section,'p','복원 시 별도 원본자료와 비교하고 성과를 재계산합니다. 전자서명 및 외부 진위 확인은 아닙니다.');}

function renderReadiness(root,plan){
 root.querySelector('#drReadiness')?.remove();
 const section=line(root,'section','');section.id='drReadiness';line(section,'h4','모델 변경 검토 체크리스트');
 try{
  const records=versionHistory.list(),raw=records.length?JSON.parse(versionHistory.export({consent:true})):null;
  // A saved older snapshot is not a match for a newly extended packet.
  let r;try{r=reviewWarningModelReadiness(packet,plan,{asOf:new Date().toISOString(),consent:true,history:raw});}catch{r=reviewWarningModelReadiness(packet,plan,{asOf:new Date().toISOString(),consent:true});}
  const names={'development-coverage':'개발 표본 확보','evaluation-coverage':'검증 표본 확보','sample-size':'최소 표본 (전체/사건/대조)','period-closed':'검증기간 종료','issued-mode':'발행 방식','performance':'성능 비교','history':'현재 원본과 일치한 연구이력','source-authenticity':'원본자료 진위','calendar':'거래일 검증','preregistration':'사전 등록 확인','holdout-independence':'독립 검증표본','model-artifact':'실제 모델 산출물 검증','authorized-approval':'권한 있는 변경 승인'};
  const states={'local-pass':'로컬 조건 충족',missing:'추가 확인 필요',review:'성과 재검토','declared-only':'선언값','external-unverified':'외부 검증 필요'};
  const perf={'incomplete':'성과 미확인','tradeoff-or-worse':'상충 또는 악화','descriptive-improvement':'기술적 개선 관측','unchanged':'변화 없음'};
  line(section,'p','판단: 기존 모델 유지 · '+perf[r.performance]+' · 실제 승인 없음');
  for(const c of r.checks)line(section,'p',names[c.id]+' · '+states[c.status]+(c.detail!==null?' · '+(perf[c.detail]??c.detail):''));
  for(const m of r.metrics)line(section,'p',({'recall':'포착률','false-positive-rate':'오경보율',brier:'Brier'})[m.id]+' · '+({improved:'개선',worsened:'악화',unchanged:'동일',unknown:'미확인'})[m.status]);
  for(const [k,n] of Object.entries(r.missingByStatus))line(section,'p','제외 '+(statuses[k]??(k==='different-input'?'입력 해시 불일치':k))+' '+n+'건');
  line(section,'p','로컬 조건 충족은 실제 적용 승인이 아닙니다. 모델 및 경보는 변경되지 않습니다.');
 }catch(e){line(section,'p','검토 보류: '+e.message);}
}
function resetRule(clearFile=true){ruleEpoch++;if(clearFile)$('drFile').value='';$('drFile').disabled=!packet||!$('dwConsent').checked;$('drRun').disabled=!packet||!$('dwConsent').checked||!$('drFile').files.length;$('drResults').replaceChildren();$('drStatus').textContent='변경 검토 미연결 · 기존 기준 유지';}
const rangeFields=['dwLow','dwHigh','dwUncertainty'];
const draftFields=['dwRationale','dwCounter','dwInvalidation',...rangeFields];
const drafts=new Map();
let draftAnchor='';
function resetDrafts(){
 drafts.clear();draftAnchor='';
 for(const id of draftFields)$(id).value='';
}
function switchDraft(){
 const next=$('dwAnchor').value;
 if(next===draftAnchor)return;
 const planned=date=>packet?.plan.windows.some(w=>w.anchor===date);
 if(draftAnchor&&planned(draftAnchor))drafts.set(draftAnchor,draftFields.map(id=>$(id).value));
 draftAnchor=next;
 const saved=drafts.get(next);
 draftFields.forEach((id,i)=>{$(id).value=saved?.[i]??'';});
 invalidateCandidate();
}
function context(){
 const base={rationale:$('dwRationale').value,counterEvidence:$('dwCounter').value,invalidation:$('dwInvalidation').value};
 if(rangeFields.some(id=>$(id).value.trim()||$(id).validity.badInput)){
  base.expectedMove={lowPct:$('dwLow').valueAsNumber,highPct:$('dwHigh').valueAsNumber,uncertainty:$('dwUncertainty').value.trim()};
 }
 return base;
}
let reviewDialog=null;
function invalidateCandidate(){
 if(reviewDialog?.open)reviewDialog.close();
 reviewDialog=null;
 $('dwCandidate').replaceChildren();$('dwTrackSave').disabled=true;
}
function attachLocalReview(root,preview){
 if(preview.status!=='review-candidate')return;
 const button=line(root,'button','공통 알림에서 연구 내용 확인');
 button.id='dwOpenReview';button.type='button';button.setAttribute('aria-haspopup','dialog');
 button.onclick=()=>{
  if(!button.isConnected||!packet||!$('dwConsent').checked)return;
  try{
   const r=reviewDirectionalForecastCandidate(packet,{anchor:$('dwAnchor').value,asOf:new Date().toISOString(),context:context(),consent:true});
   if(r.status!=='review-candidate'||r.anchor!==preview.anchor||JSON.stringify(r.context)!==JSON.stringify(preview.context))
    throw Error('입력 또는 검토 시점 변경 · 다시 검토하세요.');
   const move=r.context.expectedMove,up=r.direction==='up';
   const agreement={all:'모두 기준 충족',none:'모두 기준 미충족',split:'모델별 판단 엇갈림'};
   const lines=[
    researchIndexLabel(r.ticker)+' · '+(up?'급등':'급락')+' 연구 · 기준일 '+r.anchor,
    '대상 '+r.targetFrom+' ~ '+r.targetTo+' · '+researchObservationPeriod(r.horizon),
    '기간 중 종가 기준 '+(up?'+':'−')+r.eventMovePct+'% · 판정 경계 '+num(r.comparison.boundary)+' (예상 목표값 아님)',
    move?'기간 말 직접 입력 '+move.lowPct+'% ~ '+move.highPct+'% · 불확실성 '+move.uncertainty:'기간 말 예상 범위와 불확실성 미입력',
    '입력 마감 '+r.comparison.inputAvailableThrough+' · 발행 선언 '+r.issuedAt+' · 출처 '+r.comparison.sourceRef,
    '선언 기준 '+pct(r.decisionThreshold)+' · '+(agreement[r.comparison.agreement]??'입력 또는 기록 시점 차이로 공통 비교 보류'),
    ...r.declaredModelResults.map(m=>researchModelLabel(m.modelId)+' '+m.modelVersion+' · 선언 확률 '+pct(m.declaredProbability)+' · 기록 '+m.recordedAt),
    '근거 · '+r.context.rationale,'반대 근거 · '+r.context.counterEvidence,'무효화 조건 · '+r.context.invalidation,
    '검토 시각 '+r.reviewedAt+' · 신호·확률 독립 검증 전 · 실제 경보, 발송 및 모델 반영 없음'
   ];
   const dialog=openDirectionalReview(lines);
   reviewDialog=dialog;
   dialog?.addEventListener('close',()=>{if(reviewDialog===dialog)reviewDialog=null;},{once:true});
  }catch(e){invalidateCandidate();line(root,'p',e.message);}
 };
}
const opposite=document.createElement('details');
opposite.id='dwOpposite';$('dwMetrics').after(opposite);
line(opposite,'summary','급등과 급락을 같은 기간으로 비교');
line(opposite,'p','반대 방향의 로컬 경보 파일을 추가하세요. 같은 기간에 두 기준이 모두 충족될 수 있습니다. 한쪽 확률로 반대 방향을 추정하지 않습니다.');
const oppositeFile=line(line(opposite,'label','반대 방향 JSON'),'input','');
oppositeFile.id='dwOppositeFile';oppositeFile.type='file';oppositeFile.accept='.json,application/json';oppositeFile.disabled=true;
const oppositeClear=line(opposite,'button','추가 자료 해제');oppositeClear.type='button';
const oppositeResult=line(opposite,'div','');oppositeResult.id='dwOppositeResult';
let oppositeEpoch=0;
function clearOpposite(){
 oppositeEpoch++;oppositeFile.value='';oppositeFile.disabled=!packet||!$('dwConsent').checked;
 oppositeResult.replaceChildren();
}
oppositeClear.onclick=clearOpposite;
const jointLabels={up:'급등만',down:'급락만',both:'양쪽',neither:'없음'};
const rejection=x=>x.anchor+' · '+x.reason+' · 급등 '+(statuses[x.up]??'계획 없음')+' / 급락 '+(statuses[x.down]??'계획 없음');
function mountDirectionLookup(root,r,scope){
 const panel=line(root,'details','');
 panel.id='dwAnchorReview';
 line(panel,'summary','기준일별 급등·급락 모델 대조');
 const date=line(line(panel,'label','계획 기준일 '),'input','');
 date.type='date';date.style.cssText='min-height:48px;max-width:100%';
 const clear=line(panel,'button','조회일 해제');clear.type='button';
 const body=line(panel,'div','');body.setAttribute('role','status');
 function update(){
  body.replaceChildren();clear.disabled=!date.value;
  if(!date.value){line(body,'p','계획 기준일을 선택하세요. 전체 집계는 유지됩니다.');return;}
  const x=directionalAnchorReview(r,scope.value,date.value);
  if(x.state==='excluded'){
   const {plans,conflicts}=x.excluded;
   line(body,'p','공통 평가 제외 · '+rejection(x.excluded));
   const names={inputHash:'입력 식별값',inputAvailableThrough:'입력 마감',issuedAt:'발행 시각',recordedAt:'기록 시각',
    sourceRef:'출처',close:'종가',availableAt:'가용 시각'};
   for(const c of conflicts){
    if(c.session)line(body,'p','제'+c.session+' 관측일 · 급등 '+c.up+' / 급락 '+c.down);
    else line(body,'p',(c.date??researchModelLabel(c.modelId))+' · '+c.fields.map(k=>names[k]).join('·')+' 불일치');
   }
   for(const [key,title] of [['up','급등'],['down','급락']]){
    if(plans[key])showWindowEvidence(body,plans[key],title);
   }
   return;
  }
  if(x.state==='absent'){line(body,'p','이 기준일의 계획이 없습니다.');return;}
  if(x.state==='outside'){line(body,'p','발행·기록 일치 대상에서 제외된 기간입니다.');return;}
  const t=x.period;
  line(body,'p',t.anchor+' → '+t.end+' · '+({'at-issue':'발행·기록 일치',delayed:'지연 기록',simulation:'모의'})[t.timing]);
  line(body,'p','최초 충족일 · 급등 '+(t.up??'미충족')+' / 급락 '+(t.down??'미충족'));
  if(t.up&&t.down)line(body,'p',(t.up<t.down?'급등':'급락')+' 먼저 · 간격 '+x.models[0].gap+'관측일');
  for(const m of x.models){
   const row=line(body,'section','');
   line(row,'h4',researchModelLabel(m.id)+' · '+m.version);
   line(row,'p','경보 '+jointLabels[m.signal]+' → 관측 '+jointLabels[m.outcome]);
   line(row,'p','급등 '+pct(m.upProbability)+' (기준 '+pct(r[scope.value].up.threshold)+') · 급락 '+pct(m.downProbability)+' (기준 '+pct(r[scope.value].down.threshold)+')');
  }
 }
 date.onchange=update;
 clear.onclick=()=>{date.value='';update();};
 update();
 return update;
}
function drawDirections(r){
 const root=oppositeResult;root.replaceChildren();
 const scope=line(line(root,'label','비교 대상'),'select','');
 scope.id='dwTimingScope';scope.style.cssText='min-height:44px;max-width:100%;font-size:16px';
 scope.append(new Option('전체 공통 기간 '+r.all.n+'건','all'));
 if(r.mode==='declared-issued')scope.append(new Option('발행·기록 일치 '+r.atIssue.n+'건','atIssue'));
 const lookup=mountDirectionLookup(root,r,scope);
 const area=line(root,'section','');
 function draw(){
  lookup();area.replaceChildren();
  const s=r[scope.value];
  line(area,'p',researchIndexLabel(r.ticker)+' · '+researchObservationPeriod(r.horizon)+' · 전체 계획 '+r.planned+'건 중 선택 '+s.n+'건');
  line(area,'p','급등 '+s.up.events+'건 · 급락 '+s.down.events+'건 · 양쪽 충족 '+s.both+'건 · 양쪽 미충족 '+s.neither+'건');
  if(s.both)line(area,'p','둘 다 충족한 기간 중 급등 먼저 '+s.upFirst+'건 · 급락 먼저 '+(s.both-s.upFirst)+'건');
  for(const [name,side] of [['급등',s.up],['급락',s.down]]){
   const box=line(area,'section','');box.dataset.directionSummary=name;
   line(box,'h4',name+' '+side.movePct+'% 이상 · 경보 기준 '+pct(side.threshold));
   if(!side.minimumSampleMet)line(box,'p','표본 부족 · 실제 성과 판정 보류');
   if(!s.n)continue;
   for(const m of side.metrics){
    const row=line(box,'details','');
    line(row,'summary',researchModelLabel(m.modelId)+' · '+m.version+' · 포착 '+m.tp+' · 미탐 '+m.fn+' · 오경보 '+m.fp+'건');
    showRates(row,m,name);
   }
  }
  if(s.n)drawJointWarnings(area,s);
  const dates=line(area,'details','');
  line(dates,'summary','선택 기간별 최초 충족일 '+s.n+'건');
  showAuditList(dates,r.periods.filter(x=>scope.value==='all'||x.timing==='at-issue'),'최초 충족일',x=>x.anchor+' → '+x.end+' · 급등 '+(x.up??'미충족')+' · 급락 '+(x.down??'미충족'));
 }
 scope.onchange=draw;draw();
 const rejected=line(root,'details','');line(rejected,'summary','공통 평가 제외 '+r.excluded.length+'건');
 showAuditList(rejected,r.excluded,'양방향 평가 제외',rejection);
 line(root,'p','두 입력의 동일 기간만 비교합니다. 실제 거래일·발행 여부는 미검증이며 경보를 발송하지 않습니다.');
}
oppositeFile.onchange=async()=>{
 const f=oppositeFile.files[0],token=++oppositeEpoch;
 oppositeResult.textContent='자료 확인 중';
 try{
  if(!packet||!$('dwConsent').checked||!f||f.size>8000000)throw Error('두 파일의 이용조건과 크기를 확인하세요');
  const text=await f.text();if(token!==oppositeEpoch)return;
  drawDirections(compareWarningDirections(packet,JSON.parse(text),{consent:true,asOf:new Date().toISOString()}));
 }catch(e){if(token===oppositeEpoch)oppositeResult.textContent='양방향 비교 보류 · '+(e instanceof SyntaxError?'JSON 파일 확인':e.message);}
};
function clear(keepHistory=false){resetDrafts();epoch++;packet=null;clearOpposite();if(!keepHistory)versionHistory.reset();resetRule();$('dwMetrics').replaceChildren();$('dwAudit').replaceChildren();invalidateCandidate();$('dwPreview').disabled=true;$('dwStatus').textContent='방향별 연구자료 미연결 · 실제 평가 0건';$('dwAnchor').value='';}
$('dwConsent').onchange=()=>{clear();$('dwFile').value='';$('dwFile').disabled=!$('dwConsent').checked;};
$('dwClear').onclick=()=>{$('dwConsent').checked=false;$('dwConsent').onchange();};
$('dwFile').onchange=async()=>{clear(true);const g=epoch;try{const f=$('dwFile').files[0];if(!f||f.size>8000000||!$('dwConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(g!==epoch||!$('dwConsent').checked)return;const r=reviewDirectionalWarningCohort(p,{asOf:new Date().toISOString(),consent:true});if(!versionHistory.compatible(p,{consent:true,asOf:new Date().toISOString()}))versionHistory.reset();
 packet=p;clearOpposite();resetRule();
 $('dwStatus').textContent=researchIndexLabel(r.ticker)+' · '+(r.direction==='up'?'급등':'급락')+' · '+(r.mode==='historical-simulation'?'과거 모의':'발행 선언')+' · '+researchObservationPeriod(r.horizon)+' · 기준 종가 대비 '+(r.direction==='up'?'+':'−')+r.movePct+'% · 공통 '+r.pairedCount+'/'+r.plannedCount+'건 · 기준 충족 '+r.eventCount+'건 · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족')+' · 실제 평가 0건';
 showPairs($('dwMetrics'),r,'dwPairs');
 const event=r.direction==='up'?'급등':'급락';
 line($('dwMetrics'),'p','발행·기록 일치 '+r.timing.atIssue+'건 · 지연 기록 포함 '+r.timing.delayed+'건 · 모의 '+r.timing.simulation+'건');
 for(const [i,m] of r.metrics.entries()){
  const a=line($('dwMetrics'),'article','');
  line(a,'h3',researchModelLabel(m.modelId)+' · '+m.version);
  line(a,'p','포착 '+m.tp+' / 미탐 '+m.fn+' / 오경보 '+m.fp+' / 기준 미충족·미경보 '+m.tn+'건');
  showRates(a,m,event);
  line(a,'p','Brier '+num(m.brier));
  if(r.timing.delayed&&r.timing.atIssue){
   const strict=line(a,'details','');
   line(strict,'summary','모든 모델 발행·기록 일치 기간만 보기');
   showRates(strict,r.timing.metrics[i],event);
  }
 }
 showAuditRows($('dwAudit'),r.audit,'계획 표본',(page,a)=>{
  const entry=line(page,'details','');
  line(entry,'summary',a.anchor+' → '+a.end+' · '+statuses[a.status]+(a.firstHitDate?' · 최초 충족 '+a.firstHitDate:''));
  showWindowEvidence(entry,a,event);
 });
 $('dwAnchor').value=p.plan.windows.at(-1)?.anchor??'';switchDraft();$('dwPreview').disabled=false;
 }catch(e){if(g===epoch){versionHistory.reset();$('dwStatus').textContent='등록 보류: '+e.message;}}};
for(const event of ['input','change'])$('dwAnchor').addEventListener(event,switchDraft);
for(const id of draftFields)$(id).addEventListener('input',invalidateCandidate);
$('dwPreview').onclick=()=>{const root=$('dwCandidate');invalidateCandidate();try{if(!packet||!$('dwConsent').checked)throw Error('자료 이용조건 확인');const r=reviewDirectionalForecastCandidate(packet,{asOf:new Date().toISOString(),anchor:$('dwAnchor').value,consent:true,context:context()});line(root,'p',r.status==='review-candidate'?'발행 선언 검토 후보 · 실제 경보 아님':'검토 보류 · '+reasons[r.reason]);line(root,'p',researchIndexLabel(r.ticker)+' · '+(r.direction==='up'?'급등':'급락')+' · 기준일 '+r.anchor+' · '+r.targetFrom+' ~ '+r.targetTo+' · 기준 변동폭 '+r.eventMovePct+'%');
 if(r.coverage)showWindowEvidence(root,{coverage:r.coverage,end:r.targetTo,status:'excluded'},r.direction==='up'?'급등':'급락');
 if(r.comparison){
  const range=r.context.expectedMove;
  if(range){
   line(root,'p','기간 말 예상 변동률 (직접 입력) '+range.lowPct+'% ~ '+range.highPct+'%');
   line(root,'p','기준 종가로 환산한 기간 말 범위 '+num(r.referenceClose*(1+range.lowPct/100))+' ~ '+num(r.referenceClose*(1+range.highPct/100)));
   line(root,'p','불확실성 · '+range.uncertainty).style.overflowWrap='anywhere';
  }else line(root,'p','기간 말 예상 범위 미입력 · 판정 기준으로 대체하지 않습니다.');
  const x=r.comparison,labels={all:'모두 충족',none:'모두 미충족',split:'모델별 판단 엇갈림'};
  line(root,'p','기준 종가 '+num(r.referenceClose)+' · 기간 중 종가 '+num(x.boundary)+(r.direction==='up'?' 이상':' 이하')+'이면 조건 충족 · 예상 목표값 아님');
  line(root,'p','입력 마감 '+x.inputAvailableThrough+' · 발행 선언 '+r.issuedAt+' · 출처 '+x.sourceRef).style.overflowWrap='anywhere';
  const reasons=[!x.sameInput?'입력 식별값 불일치':'',!x.atIssue?'기록 지연 포함':''].filter(Boolean);
  line(root,'p','판단 기준 '+pct(r.decisionThreshold)+' · '+(x.agreement?labels[x.agreement]:'공통 비교 보류 · '+reasons.join(' · ')));
 }
 for(const m of r.declaredModelResults)line(root,'p',researchModelLabel(m.modelId)+' '+m.modelVersion+' · 기록 '+m.recordedAt+' · 선언 확률 '+pct(m.declaredProbability)+' · '+(m.thresholdMet?'연구 기준 충족':'연구 기준 미충족'));line(root,'p','근거: '+r.context.rationale+' · 반대: '+r.context.counterEvidence+' · 무효화: '+r.context.invalidation);line(root,'p','실제 확률·예상 범위 미확인 · 팝업·이메일·모델 반영 없음');$('dwTrackSave').disabled=r.status!=='review-candidate';attachLocalReview(root,r);}catch(e){line(root,'p',e.message);}};
$('dwTrackSave').onclick=()=>{try{if(!packet||!$('dwConsent').checked)throw Error('자료 이용조건 확인');const s=createDirectionalTracking(packet,{anchor:$('dwAnchor').value,recordedAt:new Date().toISOString(),context:context(),consent:true});const u=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-tracking-'+s.packet.plan.ticker+'-'+s.anchor+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);line($('dwCandidate'),'p','사전 추적 파일 저장 요청 완료 · 독립 검증 전');}catch(e){invalidateCandidate();line($('dwCandidate'),'p',e.message);}};
$('drFile').onchange=()=>resetRule(false);
$('drClear').onclick=()=>resetRule();
$('drRun').onclick=async()=>{resetRule(false);const g=ruleEpoch;try{const f=$('drFile').files[0];if(!packet||!$('dwConsent').checked||!f||f.size>8000000)throw Error('방향별 연구자료 및 변경 검토 계획 확인');$('drRun').disabled=true;const p=JSON.parse(await f.text());if(g!==ruleEpoch||!packet||!$('dwConsent').checked)return;if(p.format===MODEL_VERSION_HISTORY_FORMAT){const r=versionHistory.restore(p,{asOf:new Date().toISOString(),consent:true,referencePacket:packet});$('drStatus').textContent='연구이력 '+r.restoredCount+'건 복원 · 성과 재계산 · 실제 적용 없음';renderHistory($('drResults'));renderReadiness($('drResults'),versionHistory.list().at(-1).plan);return;}if(p.format===MODEL_VERSION_REVIEW_FORMAT){
 const r=compareWarningModelVersions(packet,p,{asOf:new Date().toISOString(),consent:true}),root=$('drResults');
 $('drStatus').textContent='버전 비교 · 검증 공통 '+r.evaluation.pairedCount+'/'+r.evaluation.plannedCount+'건 · '+(r.descriptiveGate?'기술 검토 가능':'표본/검증 조건 부족')+' · 실제 적용 없음';
 line(root,'h3','원본 '+researchModelLabel(r.originalVersion.id)+' '+r.originalVersion.version+' → 후보 '+researchModelLabel(r.candidateVersion.id)+' '+r.candidateVersion.version);
 line(root,'p','개발 '+p.developmentFrom+' ~ '+p.developmentThrough+' · 후보 고정 '+p.frozenAt+' · 별도 검증 '+p.evaluationFrom+' ~ '+p.evaluationTo);
 for(const [label,v] of [['개발 표본',r.development],['별도 검증 표본',r.evaluation]]){
  const el=line(root,'article','');line(el,'h4',label+' · 공통 '+v.pairedCount+'/'+v.plannedCount+'건 · 사건 '+v.eventCount+' / 대조 '+v.nonEventCount);
  for(const [name,k] of [['포착률','recall'],['미탐률','missRate'],['오경보율','falsePositiveRate']])line(el,'p',name+' '+pct(v.before[k])+' → '+pct(v.after[k]));
  showChanges(el,v.changes);
  line(el,'p','Brier '+num(v.before.brier)+' → '+num(v.after.brier)+' · 동일 선언 입력 해시가 아닌 표본 제외');
  showAuditList(el,v.audit,'모델 버전 대조',a=>a.anchor+' · '+(statuses[a.status]??(a.status==='different-input'?'입력 해시 불일치':a.status)));
 }
 line(root,'p','개선 가설: '+p.rationale);line(root,'p','원본/후보 해시 및 검증 기간은 선언값입니다. 독립 표본·실제 성능·승인 미검증 · 자동 적용 금지');
 const append=line(root,'button','현재 검토 이력 추가');append.type='button';append.onclick=()=>{try{versionHistory.append(packet,p,{asOf:new Date().toISOString(),consent:true});root.querySelector('#drHistory')?.remove();renderHistory(root);renderReadiness(root,p);append.disabled=true;}catch(e){line(root,'p',e.message);}};renderHistory(root);renderReadiness(root,p);
 const save=line(root,'button','연구계획 JSON 저장');save.type='button';save.onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(r.plan)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-model-review-'+p.researchId+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 return;
 }const r=compareDirectionalRule(packet,p,{asOf:new Date().toISOString(),consent:true});$('drStatus').textContent='공통 '+r.pairedCount+'/'+r.plannedCount+'건 · '+(r.minimumSampleMet?'기술통계 비교':'표본 부족')+' · 기존 기준 '+pct(r.appliedThreshold)+' 유지';const root=$('drResults');line(root,'p','비교 기간 '+r.plan.evaluationFrom+' ~ '+r.plan.evaluationTo+' · 변경 후보 '+pct(r.proposedThreshold)+' · 실제 적용 없음');
 showRuleScope(root,r);
 for(const m of r.comparisons){const a=line(root,'article','');line(a,'h4',researchModelLabel(m.modelId)+' · '+m.version);showChanges(a,m.changes);for(const [label,k] of [['포착률','recall'],['미탐률','missRate'],['적중률','precision'],['오경보율','falsePositiveRate']])line(a,'p',label+' '+pct(m.before[k])+' → '+pct(m.after[k]));}line(root,'p','검토 근거: '+r.plan.rationale);line(root,'p','사전 등록·독립 표본·승인 미확인 · 모델 및 경보 기준 변경 없음');}catch(e){if(g===ruleEpoch)$('drStatus').textContent='검토 보류: '+e.message;}finally{if(g===ruleEpoch)$('drRun').disabled=false;}};

clear();

function showRuleScope(root,r){
 const panel=line(root,'details','');panel.id='drScope';
 const excluded=r.audit.filter(x=>x.status!=='paired');
 line(panel,'summary','전체 계획 '+(r.plannedCount+r.outside.length)+'건 · 기간 밖·경계 '+r.outside.length+'건 · 기간 내 평가 제외 '+excluded.length+'건');
 const labels={before:'평가 시작 전',after:'평가 종료 후',crossing:'평가 기간 경계 통과'};
 line(panel,'p','계획 기준일부터 마지막 관측일까지 평가 기간 안에 있어야 합니다. 계획을 잘라서 비교하지 않습니다.');
 showAuditList(panel,r.outside,'기간 밖·경계',x=>x.anchor+' → '+x.end+' · '+labels[x.status]);
 showAuditRows(panel,excluded,'기간 내 제외',(page,x)=>{
  const row=line(page,'details','');
  line(row,'summary',x.anchor+' · '+statuses[x.status]);
  showWindowEvidence(row,x,r.direction==='up'?'급등':'급락');
 });
}
function showChanges(root,c){
 if(!c.n){line(root,'p','비교 가능한 기간 없음');return;}
 line(root,'p','미탐 해소 '+c.recovered+'건 · 새 미탐 '+c.lost+'건 · 오경보 해소 '+c.removed+'건 · 새 오경보 '+c.added+'건');
 const times={'at-issue':'발행·기록 시각 일치',delayed:'기록 지연 포함',simulation:'과거 모의'};
 const timing=line(root,'details','');timing.dataset.ruleTiming='local';
 line(timing,'summary','기록 시점별 판정 변화');
 for(const [key,label] of Object.entries(times)){
  const x=c.byTiming[key];if(!x)continue;
  const item=line(timing,'section','');item.dataset.ruleGroup=key;
  line(item,'h5',label+' · 공통 '+x.n+'건');
  line(item,'p',x.events?'사건 '+x.events+'건 · 미탐 해소 '+x.recovered+' · 새 미탐 '+x.lost:'사건 표본 없음');
  line(item,'p',x.events<x.n?'비사건 '+(x.n-x.events)+'건 · 오경보 해소 '+x.removed+' · 새 오경보 '+x.added:'비사건 표본 없음');
 }
 if(!c.examples.length)return;
 const box=line(root,'details','');
 line(box,'summary','판정이 바뀐 기준일 '+c.examples.length+'건');
 const labels={recovered:'미탐 해소',lost:'새 미탐',removed:'오경보 해소',added:'새 오경보'};
 const describe=x=>String(x.probability)+' '+(x.warning?'≥':'<')+' '+String(x.threshold)+' · '+(x.warning?'충족':'미충족');
 showAuditRows(box,c.examples,'판정 변경',(parent,x)=>{
  const entry=line(parent,'details','');
  line(entry,'summary',x.anchor+' · '+labels[x.kind]+(x.session?' · 제'+x.session+' 관측일 충족':'')+' · '+times[x.timing]);
  line(entry,'p','종료일 '+x.end+' · 선언 확률과 판단 기준 (0~1)');
  line(entry,'p','기존 '+describe(x.before));
  line(entry,'p','후보 '+describe(x.after));
 });
}


function drawJointWarnings(root,s){
 const labels=jointLabels;
 const box=line(root,'details','');box.id='dwJoint';
 line(box,'summary','모델별 경보 조합과 실제 움직임');
 line(box,'p','같은 기간을 모델별로 한 번씩 셉니다. 급등과 급락 확률은 각각의 기준으로 판단합니다. 두 기준을 모두 충족한 경우 최초 충족일 사이의 관측일 간격을 표시합니다.');
 const model=line(line(box,'label','모델 '),'select','');
 model.style.cssText='min-height:44px;max-width:100%;font-size:16px';
 for(const m of s.joint)model.add(new Option(researchModelLabel(m.modelId)+' · '+m.version,m.modelId));
 const list=line(box,'div','');
 function draw(){
  list.replaceChildren();
  for(const cell of s.joint.find(m=>m.modelId===model.value).cells){
   const group=line(list,'details','');group.dataset.jointSignal=cell.signal;group.dataset.jointOutcome=cell.outcome;
   line(group,'summary','경보 '+labels[cell.signal]+' → 관측 '+labels[cell.outcome]+' · '+cell.periods.length+'건');
   const rows=line(group,'div','');
   const more=line(group,'button','다음 15건 더 보기');more.type='button';
   let count=0;
   function append(){
    for(const x of cell.periods.slice(count,count+15)){
     const gap=x.gap===null?'':' · '+(x.up<x.down?'급등':'급락')+' 먼저 · 간격 '+x.gap+'관측일';
     const timing={'at-issue':'발행·기록 일치',delayed:'지연 기록',simulation:'모의'}[x.timing];
     line(rows,'p',x.anchor+' → '+x.end+' · '+timing+' · 급등 '+pct(x.upProbability)+' / 급락 '+pct(x.downProbability)+' · 최초 충족일 급등 '+(x.up??'없음')+' / 급락 '+(x.down??'없음')+gap);
     count++;
    }
    more.hidden=count>=cell.periods.length;
   }
   group.ontoggle=()=>{if(group.open&&!count)append();};
   more.onclick=append;
  }
 }
 model.onchange=draw;draw();
}
