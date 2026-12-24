import {researchIndexLabel} from './phase2-research-display.mjs';
import {reviewRelatedSourceIdentities} from '../analysis/shared-source-identity-review.mjs';
import {sharedLineageTimeline} from '../analysis/shared-lineage-timeline.mjs';
import {reviewSyntheticAggregatePrivacy} from '../analysis/research-aggregate-privacy-review.mjs';
import {createDemoReadingSession} from '../analysis/demo-reading-session.mjs';
import {searchSharedWorkspace,relatedSharedWorkspace} from '../analysis/shared-workspace-search.mjs';
import {attachSharedReportWorkspace} from './shared-report-demo-panel.mjs';
import {exportSharedDemoPacket} from '../analysis/shared-knowledge-lookup.mjs';
import {contextCounterCandidates,appendContextReview,exportContextReview,restoreContextReview} from '../analysis/shared-knowledge-context-review.mjs';
import {SHARED_MODULES,parseSharedCompose,forecastComposeText,forecastContextReference,forecastReopenLink,eventComposeText,eventContextReference,eventReopenLink,researchComposeText,researchContextReference} from '../analysis/shared-compose-context.mjs';
import {TOPICS,TICKERS} from '../analysis/knowledge-drafts.mjs';
import {appendDemoShared,searchDemoShared,demoLineage,DEMO_AUTHORS} from '../analysis/shared-knowledge-demo.mjs';
import {createSharedComposeReview} from '../analysis/shared-compose-review.mjs';
import {attachSharedEvidenceDemo} from './shared-evidence-demo-panel.mjs';
import {normalizeEvidence} from '../analysis/shared-evidence-review.mjs';
import {resolveSynthesisRevisionSelection} from '../analysis/shared-synthesis-review.mjs';
import {attachSynthesisWorksheet} from './shared-synthesis-demo-panel.mjs';
import {attachHypothesisReview} from './shared-hypothesis-demo-panel.mjs';
import {attachHypothesisContribution} from './shared-hypothesis-contribution-panel.mjs';
import {attachPriorityReview} from './shared-priority-demo-panel.mjs';
const composeReview=createSharedComposeReview();
const $=id=>document.getElementById(id);
const evidence=attachSharedEvidenceDemo({get:$,onChange:invalidate});
const evidenceByEntry=new Map();
const hypothesisReview=attachHypothesisReview({get:$});
const contributionReview=attachHypothesisContribution({get:$,getRecords:()=>records,openOriginal:id=>{detail(id);$('skDetail').scrollIntoView({block:'start'});}});
import {RISK_DOMAINS as searchDomains} from '../analysis/phase2-core-indicators.mjs';
const priorityReview=attachPriorityReview({get:$,onReviewChange:()=>refresh(true,0),getRecords:()=>records,openOriginal:id=>{detail(id);$('skDetail').scrollIntoView({block:'start'});}});
const synthesis=attachSynthesisWorksheet({get:$,getEvidenceByEntry:()=>evidenceByEntry,onChange:invalidate,onApply:d=>{if(kind!=='derived'||JSON.stringify([...parents].sort())!==JSON.stringify(d.parent_ids))throw Error('선택 원본이 변경되었습니다');$('skBody').value=d.body;$('skModule').value='13';invalidate();}});
const labels={liquidity:'유동성',rates:'금리',credit:'신용',earnings:'기업실적',market:'시장',technology:'기술',other:'기타',research:'연구자료',feedback:'의견',derived:'파생 연구',ai_answer:'AI 답변'};
let records=[],selected=null,kind='research',parents=[],checked=new Set(),preview=null,contextReviews=[],restoreEpoch=0,restoreBusy=false;
const reading=createDemoReadingSession();
const reader=()=>$('skReader').value;
const originContext=parseSharedCompose(location.hash);
for(const key of Object.keys(SHARED_MODULES).sort()){const label=key+' '+SHARED_MODULES[key];$('skModule').append(new Option(label,key));$('skFilterModule').append(new Option(label,key));}
if(originContext){$('skOrigin').hidden=false;$('skOrigin').textContent='연결 화면: '+originContext.module+' '+SHARED_MODULES[originContext.module]+(originContext.ticker?' · '+researchIndexLabel(originContext.ticker):'')+(originContext.event?' · 선택 관측일 '+originContext.event.date+(originContext.event.number?' · 로컬 연구번호 '+originContext.event.number:''):'')+' · 개인자료 자동 전달 없음';}
const add=(root,tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;root.append(e);return e;};
const button=(root,label,fn)=>{const b=add(root,'button',label);b.type='button';b.onclick=fn;return b;};
const name=r=>r.title||Array.from(r.body).slice(0,70).join('');
for(const t of TOPICS){$('skTopic').append(new Option(labels[t],t));$('skFilterTopic').append(new Option(labels[t],t));}
for(const t of TICKERS){$('skTicker').append(new Option(researchIndexLabel(t),t));$('skFilterTicker').append(new Option(researchIndexLabel(t),t));}
const linkedForecastText=originContext?.forecast?forecastComposeText(originContext.forecast)+'\n'+forecastContextReference(originContext.forecast):originContext?.event?eventComposeText(originContext.event)+'\n'+eventContextReference(originContext.event):originContext?.research?researchComposeText(originContext.module,originContext.research)+'\n'+researchContextReference(originContext.module,originContext.research):'';
$('skForecastContext').hidden=!linkedForecastText;if(originContext?.event)$('skForecastContext').querySelector('summary').textContent='연결된 이벤트 조회 조건 (선택)';if(originContext?.research)$('skForecastContext').querySelector('summary').textContent='연결된 연구 조회 조건 (선택)';$('skForecastContextText').textContent=linkedForecastText;
$('skForecastApply').onclick=()=>{const field=$('skBody');if(linkedForecastText&&!field.value.includes(linkedForecastText)){if(field.value.length+linkedForecastText.length+2>30000){$('skStatus').textContent='본문 길이 초과 · 조회 조건 추가 보류';return;}field.value+=(field.value?'\n\n':'')+linkedForecastText;invalidate();}};
function invalidate(){composeReview.invalidate();preview=null;$('skConsent').checked=false;$('skPublish').disabled=true;$('skPreviewBox').hidden=true;$('skPreviewText').textContent='';}
function compose(k='research',ids=[],body='',title=''){
 synthesis.reset();evidence.reset();kind=k;parents=[...ids];$('skBody').value=body;$('skTitle').value=title;$('skComposeMode').textContent=labels[k]+(ids.length?' · 원본 '+ids.length+'개: '+ids.map(id=>name(records.find(r=>r.id===id))).join(' / '):'');invalidate();$('skBody').focus();
}
function time(){return new Date(Math.max(Date.now(),...records.map(r=>Date.parse(r.created_at)+1))).toISOString();}
function seed(){
 const base={entry_kind:'research',title:'금리와 주가 연구 (합성)',body:'금리 변화와 나스닥100의 관계를 검토합니다. 예시 자료이며 실측 결과가 아닙니다.',topic:'rates',ticker:'NDX',source_module:'08',published_date:null,parent_ids:[]};
 records=appendDemoShared([],{...base,request_id:crypto.randomUUID()},{author:'A',id:crypto.randomUUID(),now:'2024-01-01T00:00:00Z',consent:true}).records;
 records=appendDemoShared(records,{...base,request_id:crypto.randomUUID(),title:'기업부채 연구 (합성)',body:'기업 현금흐름과 부채에 대한 검증 가설입니다.',topic:'credit',ticker:'SPX',source_module:'12'},{author:'B',id:crypto.randomUUID(),now:'2024-01-01T00:00:01Z',consent:true}).records;
}
const domainFilter=document.createElement('select');
domainFilter.id='skSearchDomain';
domainFilter.append(new Option('전체 위험분야',''));
for(const d of searchDomains)domainFilter.append(new Option(d.label,d.id));
const field=document.createElement('div');
$('skFilterTopic').parentElement.after(field);
add(field,'label','검토에 연결한 위험분야').htmlFor=domainFilter.id;
field.append(domainFilter);
$('skSort').append(new Option('검토 중요도순','priority'));
add($('skSort').parentElement,'small','현재 검토에서 지정한 분야와 우선순위를 사용합니다. 미평가 자료는 중요도순에서 마지막에 표시됩니다.');
const searchHelp=document.createElement('small');
searchHelp.textContent='첨부한 AI 문답·출처·파일명도 검색합니다. 파일 본문은 포함되지 않습니다.';
$('skQuery').after(searchHelp);
const pageSize=50;
let listOffset=0;
function pageControls(root,offset,total,load){
 if(total<=pageSize)return;
 const nav=add(root,'div','');
 const go=next=>{
  load(next);
  root.tabIndex=-1;
  root.focus();
  root.scrollIntoView({block:'start'});
 };
 button(nav,'이전 50건',()=>go(offset-pageSize)).disabled=offset===0;
 add(nav,'span',' '+(offset+1)+'~'+Math.min(offset+pageSize,total)+' / '+total+' ');
 button(nav,'다음 50건',()=>go(offset+pageSize)).disabled=offset+pageSize>=total;
}
function refresh(listOnly=false,offset=listOnly?listOffset:0){
 listOffset=offset;
 const reviews=priorityReview.searchReviews();
 const from=$('skFilterDate').value,to=$('skFilterEnd').value||from;
 const root=$('skResults');root.replaceChildren();let result;try{result=searchSharedWorkspace(records,{offset,limit:pageSize,reviews,domain:domainFilter.value||null,evidence:evidenceByEntry,query:$('skQuery').value,topic:$('skFilterTopic').value||null,ticker:$('skFilterTicker').value||null,author:$('skFilterAuthor').value||null,module:$('skFilterModule').value||null,from,to,dateField:$('skDateField').value,sort:$('skSort').value,includeDiscussion:$('skIncludeDiscussion').checked,asOf:new Date().toISOString(),allowedIds:reading.ids(reader(),records,$('skReadingFilter').value)});}catch(e){$('skCount').textContent='검색 보류: '+e.message;return;}
 if(offset>0&&offset>=result.matched)return refresh(listOnly,0);
 $('skCount').textContent='체험 자료 '+result.hits.length+'건 표시 · 검색 일치 '+result.matched+'건 · 전체 '+records.length+'건 · 페이지당 50건';
 for(const hit of result.hits){const r=hit.record;const a=add(root,'article','');a.className='claim';a.dataset.readingEntry=r.id;const state=reading.status(reader(),r.id);add(a,'h4',name(r));add(a,'p',(state.read?'열람':'미열람')+(state.saved?' · 관심자료':''));add(a,'p',labels[r.entry_kind]+' · 작성자 '+r.author_id+' · '+labels[r.topic]+' · '+researchIndexLabel(r.ticker??'미지정'));add(a,'p','등록 화면 '+(SHARED_MODULES[r.source_module]?r.source_module+' '+SHARED_MODULES[r.source_module]:'미지정'));add(a,'p','등록 '+r.created_at+' · 발표일 '+(r.published_date??'미확보')+($('skSort').value==='discussion'?' · 최근 토론/등록 '+hit.activityAt:''));if(hit.attachmentMatch)add(a,'p','첨부 문답·출처·파일 정보 일치');
 const review=reviews.get(r.id);
 if(review)add(a,'p',review.label+' · '+searchDomains.filter(d=>review.domains.includes(d.id)).map(d=>d.label).join(', '));
 if(hit.linked.length)add(a,'p','연결 의견·AI 답변 '+hit.linked.length+'건 일치'+(hit.direct?'':' · 본문 직접 일치 없음'));button(a,'상세 열람',()=>detail(r.id));
 const mark=button(a,state.saved?'목록에서 관심 해제':'목록에서 관심 저장',()=>{
  reading.toggleSaved(reader(),r.id);
  if(selected===r.id)updateReadingDetail();
  refresh(true,offset);
  const target=[...root.querySelectorAll('[data-save-unopened]')].find(b=>b.dataset.saveUnopened===r.id);
  (target??$('skReadingFilter')).focus();
 });
 mark.dataset.saveUnopened=r.id;
 mark.setAttribute('aria-pressed',String(state.saved));
 mark.style.minHeight='44px';
 for(const x of hit.linked.slice(0,5))button(a,'연결 검색 결과: '+name(x),()=>detail(x.id));selectionBox(a,r,'원본 선택'); }
 pageControls(root,offset,result.matched,next=>refresh(true,next));
 $('skReadingCount').textContent='체험 열람자 '+reader()+' · 관심 '+reading.ids(reader(),records,'saved').size+'건 · 미열람 '+reading.ids(reader(),records,'unread').size+'건 · 미열람 관심자료 '+reading.ids(reader(),records,'saved-unread').size+'건';
 selection();if(!listOnly){priorityReview.refresh();reportWorkspace.refreshMeeting();contributionReview.refresh();}
}
function setSelection(id,include){
 if(!records.some(r=>r.id===id))return;
 if(include&&!checked.has(id)&&checked.size>=10){selection();$('skSelectedParents').textContent+=' · 최대 10개까지 선택할 수 있습니다';return;}
 if(include)checked.add(id);else checked.delete(id);selection();
}
function selectionBox(root,r,label){
 const l=add(root,'label',' '+label+': '+name(r));l.className='check';const c=document.createElement('input');c.type='checkbox';c.dataset.researchSelect=r.id;c.checked=checked.has(r.id);c.onchange=()=>setSelection(r.id,c.checked);l.prepend(c);
}
function selection(){
 $('skSelectedParents').textContent='종합 연구 원본 '+checked.size+'개 선택 (최대 10개)';$('skCombine').disabled=checked.size<2;
 for(const c of document.querySelectorAll('input[data-research-select]'))c.checked=checked.has(c.dataset.researchSelect);
 const list=$('skSelectionList');list.replaceChildren();for(const id of checked){const r=records.find(x=>x.id===id);if(!r)continue;const row=add(list,'p',name(r)+' · '+r.author_id+' · '+r.created_at+' ');row.dataset.selectedResearch=id;button(row,'원본 선택 해제: '+name(r),()=>setSelection(id,false));}
}
function updateContextExport(){
 const hasEvidence=[...evidenceByEntry.values()].some(items=>items.length>0),option=$('skIncludeEvidenceArchive');
 option.disabled=!hasEvidence;if(!hasEvidence)option.checked=false;
 $('skCrExport').disabled=!$('skExportConsent').checked||!(option.checked?hasEvidence:contextReviews.length);$('skCrExport').textContent=option.checked?'근거 포함 체험 복원 JSON 저장':'유효기간·반론 포함 검토 JSON 저장';
}
$('skIncludeEvidenceArchive').onchange=updateContextExport;
function clearContextEditor(){
 $('skCrUntil').value='';$('skCrNote').value='';$('skCrConsent').checked=false;$('skCrSave').disabled=true;
 $('skCrCandidates').replaceChildren();$('skCrHistory').replaceChildren();$('skCrStatus').textContent='';
}
function showContextReview(){
 clearContextEditor();if(!selected)return;
 try{
  const choices=contextCounterCandidates(records,selected,{consent:true,asOf:new Date().toISOString()});
  const root=$('skCrCandidates');if(!choices.length)add(root,'p','연결된 반론 후보 없음 · 미검토 상태');
  for(const r of choices){const label=add(root,'label',' '+name(r)+' · '+labels[r.entry_kind]);label.className='check';const c=document.createElement('input');c.type='checkbox';c.value=r.id;label.prepend(c);}
  const history=contextReviews.filter(r=>r.entryId===selected).sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt));
  if(!history.length)add($('skCrHistory'),'p','보존 검토 이력 없음');
  for(const r of history){
   const d=add($('skCrHistory'),'details','');add(d,'summary',r.recordedAt+' · 종료일 '+(r.validThrough??'미확인'));add(d,'p',r.note);
   add(d,'p','반론 후보 '+r.counterIds.length+'건 (검토자 선언)');
   for(const id of r.counterIds){const row=records.find(x=>x.id===id);if(row)button(d,name(row),()=>detail(id));}
  }
  if(history.length){const last=history[0];$('skCrUntil').value=last.validThrough??'';$('skCrNote').value=last.note;for(const c of root.querySelectorAll('input'))c.checked=last.counterIds.includes(c.value);}
 }catch(e){$('skCrStatus').textContent='검토 보류: '+e.message;}
}
$('skCrConsent').onchange=()=>{$('skCrSave').disabled=!$('skCrConsent').checked||!selected;};
for(const id of ['skCrUntil','skCrNote','skCrCandidates'])$(id).addEventListener('input',()=>{$('skCrConsent').checked=false;$('skCrSave').disabled=true;});
$('skCrSave').onclick=()=>{try{
 if(!selected)throw Error('연구자료 선택 필요');
 const draft={entryId:selected,validThrough:$('skCrUntil').value||null,counterIds:[...$('skCrCandidates').querySelectorAll('input:checked')].map(c=>c.value),note:$('skCrNote').value.trim()};
 const r=appendContextReview(records,contextReviews,draft,{consent:$('skCrConsent').checked,now:new Date().toISOString()});
 contextReviews=r.packet.reviews;showContextReview();updateContextExport();$('skCrStatus').textContent='새 검토 이력 보존 · 이전 이력 유지 · 서버 전송 없음';
 }catch(e){$('skCrStatus').textContent='검토 보류: '+e.message;}
};
$('skCrExport').onclick=()=>{try{
 const include=$('skIncludeEvidenceArchive').checked,raw=exportContextReview(records,contextReviews,{consent:$('skExportConsent').checked,asOf:new Date().toISOString(),evidenceByEntry:include?evidenceByEntry:null});
 const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=include?'INVESTLAB-shared-context-evidence-archive.json':'INVESTLAB-shared-context-review.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('skExportConsent').checked=false;$('skIncludeEvidenceArchive').checked=false;$('skExport').disabled=true;updateContextExport();$('skStatus').textContent=include?'합성 근거 포함 체험 복원 파일 생성 · 파일 원본 미포함 · 서버 전송 없음':'검토 이력 포함 합성 파일 생성 · 시장 연구화면에서 직접 불러오기';
 }catch(e){$('skStatus').textContent='내보내기 보류: '+e.message;}
};
const privacyPanel=document.createElement('details');privacyPanel.id='skAggregatePrivacy';$('skActivity').after(privacyPanel);add(privacyPanel,'summary','소규모 집단 합계 공개 위험 검토 (합성)');
const privacyRows=add(privacyPanel,'div','');
function renderAggregatePrivacy(a,state){
 const same=privacyPanel.dataset.entry===selected;if(!same)privacyPanel.open=false;privacyPanel.dataset.entry=selected??'';privacyRows.replaceChildren();if(!selected)return;
 try{
  const ownParticipated=records.some(r=>r.entry_kind==='feedback'&&r.parent_ids.includes(selected)&&r.author_id===reader());
  const v=reviewSyntheticAggregatePrivacy({synthetic:true,groupSize:DEMO_AUTHORS.length,uniqueReaders:a.uniqueReaders,ownRead:state.read,discussionParticipants:a.discussionParticipants,ownParticipated},{consent:true});
  add(privacyRows,'p','가정: 전체 체험 회원 '+v.groupSize+'명 및 자신의 참여 여부를 알고 있을 때. 실제 회원 자료 없음.');
  const labels={'no-others':'다른 회원 없음','all-inactive':'나머지 전원 미활동으로 추정 가능','all-active':'나머지 전원 활동으로 추정 가능','ambiguous':'다른 회원의 여러 활동 조합 가능'};
  for(const [name,x] of [['고유 열람자',v.readership],['직접 토론 참여자',v.discussion]]){const row=add(privacyRows,'p',name+' · '+labels[x.assumptionStatus]+' · 가능한 조합 '+x.possibleMembershipSets+'개');row.dataset.privacyMetric=name;}
  add(privacyRows,'p','여러 조합이 있어도 익명성이 보장되지 않습니다. 합계 변화, 알려진 의견 작성자 등 추가 정보로 추정될 수 있습니다. 실사용 공개·숨김 기준은 별도 승인 사항입니다.');
 }catch(e){add(privacyRows,'p','합계 공개 위험 검토 보류: '+e.message);}
}
const threadPanel=document.createElement('details');threadPanel.id='skDiscussionScope';$('skActivity').after(threadPanel);add(threadPanel,'summary','연결 답글 및 파생 연구 집계 (합성)');
const threadRows=add(threadPanel,'div','');
function renderDiscussion(){
 const same=threadPanel.dataset.entry===selected;if(!same)threadPanel.open=false;threadPanel.dataset.entry=selected??'';threadRows.replaceChildren();if(!selected)return;
 try{
  const d=reading.discussion(selected,records);
  const status=add(threadRows,'p','직접 의견 '+d.directFeedbackCount+'건 · 추가 답글 '+d.nestedFeedbackCount+'건 · 전체 토론 '+d.totalFeedbackCount+'건 · 고유 참여자 '+d.uniqueThreadParticipants+'명');status.id='skRecursiveDiscussionCounts';
  add(threadRows,'p','현재 자료에서 의견·답글로 계속 이어지는 토론만 집계합니다. 파생자료·AI 답변에 달린 별도 의견 '+d.otherBranchFeedbackCount+'건은 이 토론에 합산하지 않습니다.');
  const derived=add(threadRows,'p','직접 파생 '+d.directDerivedCount+'건 · 간접 파생 '+d.indirectDerivedCount+'건 · 전체 연결 파생 '+d.descendantDerivedCount+'건');derived.id='skRecursiveDerivedCounts';
  add(threadRows,'p','같은 자료가 여러 연결 경로에 있어도 자료 ID별 한 번만 집계합니다. 내용·외부 출처의 동일성 및 독립 증거 수는 미검증이며 중요도·모델 반영과 별개입니다.');
  for(const t of d.thread.slice(0,30)){const r=records.find(x=>x.id===t.id);if(!r)continue;const row=add(threadRows,'div','');row.dataset.discussionDepth=String(t.depth);add(row,'p',t.depth===1?'직접 의견':'답글 단계 '+t.depth);button(row,name(r),()=>detail(r.id));}
  if(d.thread.length>30)add(threadRows,'p','처음 30건 표시 · 전체 이력은 아래 시간순 이력에서 확인하세요.');
 }catch(e){add(threadRows,'p','연결 집계 보류: '+e.message);}
}
const sourceIdentityPanel=document.createElement('details');sourceIdentityPanel.id='skSourceIdentityReview';threadPanel.after(sourceIdentityPanel);add(sourceIdentityPanel,'summary','연결 연구의 동일 출처 대조 (합성)');
const sourceIdentityRows=add(sourceIdentityPanel,'div','');
function renderSourceIdentity(){
 const same=sourceIdentityPanel.dataset.entry===selected;if(!same)sourceIdentityPanel.open=false;sourceIdentityPanel.dataset.entry=selected??'';sourceIdentityRows.replaceChildren();if(!selected)return;
 try{
  const s=reviewRelatedSourceIdentities(records,selected,evidenceByEntry,{asOf:new Date().toISOString()});
  if(!s.selectedAvailable){add(sourceIdentityRows,'p','현재 기준시점 연결 자료 미확보');return;}
  const counts=add(sourceIdentityRows,'p','공통 원본 계보 '+s.scopeCount+'건 · 출처 참조 '+s.rawSourceReferences+'건 · 고유 참조 식별 '+s.distinctReferenceIdentities+'개 · 반복 참조 '+s.repeatedReferences+'건 · 보류 '+s.withheldReferences+'건');counts.id='skSourceIdentityCounts';
  add(sourceIdentityRows,'p','URL·파일 참조 있는 자료 '+s.entriesWithSource+'건 · 참조 미확보 자료 '+s.entriesWithoutSource+'건 · AI 질문·답변 '+s.aiExchangeCount+'건 (출처 참조와 분리)');
  add(sourceIdentityRows,'p','기존 공개 URL 정규화와 파일 SHA-256만 비교합니다. URL이 같아도 내용이 변경될 수 있으며 서로 다른 URL·파일이 같은 내용을 담을 수 있습니다. 독립 증거 수 또는 실제 연구 중요도는 미확인입니다.');
  for(const [title,items] of [['동일 참조 식별자',s.duplicates],['파일 지문 메타데이터 불일치 · 보류',s.conflicts]]){
   const group=add(sourceIdentityRows,'details','');add(group,'summary',title+' '+items.length+'개');
   for(const x of items.slice(0,20)){const row=add(group,'article','');row.dataset.sourceIdentityKind=x.kind;add(row,'p',(x.kind==='url'?'정규화 URL: ':'파일 SHA-256: ')+x.identity);add(row,'p','연결 참조 '+x.referenceCount+'건 · 선언 수집일 '+x.observedDates.join(', '));for(const id of x.entryIds){const r=records.find(y=>y.id===id);if(r)button(row,name(r),()=>detail(r.id));}}
   if(items.length>20)add(group,'p','처음 20개 표시 · 집계에는 전체 포함');
  }
 }catch(e){add(sourceIdentityRows,'p','출처 대조 보류: '+e.message);}
}
function updateReadingDetail(){if(!selected)return;const state=reading.status(reader(),selected),a=reading.counts(selected,records);$('skSaveInterest').textContent=state.saved?'관심자료 해제':'관심자료 저장';$('skSaveInterest').setAttribute('aria-pressed',String(state.saved));$('skActivity').textContent='현재 탭 합성 집계 · 열람 '+a.viewCount+'회 · 고유 열람자 '+a.uniqueReaders+'명 · 직접 의견 '+a.feedbackCount+'건 · 직접 토론 참여자 '+a.discussionParticipants+'명 · 직접 파생자료 '+a.derivedCount+'건 · 연구 중요도 미확인';renderAggregatePrivacy(a,state);renderDiscussion();renderSourceIdentity();}
$('skSaveInterest').onclick=()=>{if(selected){reading.toggleSaved(reader(),selected);updateReadingDetail();refresh(true);}};
$('skReader').onchange=()=>{selected=null;renderAggregatePrivacy();renderDiscussion();renderSourceIdentity();$('skDetail').hidden=true;$('skTimelineRows').replaceChildren();$('skTimelineCount').textContent='';refresh(true,0);};
function renderLineageTimeline(offset=0){const root=$('skTimelineRows');root.replaceChildren();if(!selected)return;const r=sharedLineageTimeline(records,selected,{offset,limit:pageSize,asOf:new Date().toISOString(),kind:$('skTimelineKind').value});$('skTimelineCount').textContent=r.selectedAvailable?'선택 자료의 최초 원본 '+r.rootIds.length+'개 · 전체 관련 이력 '+r.total+'건 · 표시 '+r.rows.length+'/'+r.matched+'건 (페이지당 50건) · 독립 증거 수 미확인':'현재 기준시점의 연결 이력 미확보';const rel={selected:'선택 자료',ancestor:'상위 원본',descendant:'후속 연구', 'shared-root':'공통 원본 계보'};for(const x of r.rows){const a=add(root,'article','');a.dataset.lineageId=x.record.id;add(a,'p',x.record.created_at+' · 작성자 '+x.record.author_id+' · '+labels[x.record.entry_kind]+' · '+rel[x.relation]);add(a,'p','원본 계보 '+x.rootIds.length+'개 · 직접 참조 '+x.record.parent_ids.length+'개');button(a,name(x.record),()=>detail(x.record.id));}
 pageControls(root,offset,r.matched,renderLineageTimeline);
}
$('skTimelineKind').onchange=()=>renderLineageTimeline();
function detail(id){
 const r=records.find(x=>x.id===id);if(!r)return;try{reading.open(reader(),id,crypto.randomUUID());}catch(e){$('skStatus').textContent=e.message;return;}selected=id;showContextReview();hypothesisReview.open(r);contributionReview.open(r);const l=demoLineage(records,id);
 $('skDetail').hidden=false;$('skReviseResearch').hidden=r.entry_kind!=='derived';$('skDetailTitle').textContent=name(r);$('skDetailBody').textContent=r.body;$('skDetailMeta').textContent=labels[r.entry_kind]+' · 작성자 '+r.author_id+' · '+r.created_at+' · '+researchIndexLabel(r.ticker??'지수 미지정')+' · 연결 화면 '+r.source_module+' · 미검증 합성 자료\n고유 원본 계보 '+l.rootIds.length+'개 (독립 증거 아님)';
 const root=$('skLinks');root.replaceChildren();selectionBox(root,r,'현재 자료를 종합 원본으로 선택');const reopen=forecastReopenLink(r.body);if(reopen&&r.source_module==='12'){const a=add(root,'a','선언된 예측 조회 조건 다시 열기');a.href=reopen;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';add(root,'p','동일 원본·버전의 독립 확인은 별도이며 자료는 직접 불러와야 합니다.');}const eventReopen=r.source_module==='11'?eventReopenLink(r.body,r.ticker):null;if(eventReopen){const numbered=eventReopen.includes('&number=');const a=add(root,'a',numbered?'선언된 동일 사건번호 다시 열기':'선언된 이벤트 관측일 다시 열기');a.href=eventReopen;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';add(root,'p',numbered?'동일 로컬 후보번호로 요청합니다. 원인·원자료·연구노트의 독립 검증은 별도입니다.':'지수·관측일만 전달합니다. 동일 사건·원자료·연구노트 연결은 검증되지 않았습니다.');}const attachments=evidenceByEntry.get(id)||[];if(attachments.length){add(root,'p','추가 근거 '+attachments.length+'건 · 현재 탭 메타데이터만 · 실제 파일 없음');for(const x of attachments)add(root,'p',x.kind==='file'?x.name+' · 미저장':x.kind==='url'?x.url:'AI 질문: '+x.question+'\nAI 답변: '+x.answer);}for(const [title,items] of [['직접 원본',l.parents],['후속 의견·파생자료',l.children]]){add(root,'p',title+' '+items.length+'건');for(const x of items)button(root,name(x),()=>detail(x.id));}
 updateReadingDetail();refresh(true);$('skTimelineKind').value='all';renderLineageTimeline();
 const related=relatedSharedWorkspace(records,id,{evidence:evidenceByEntry,asOf:new Date().toISOString()});const d=add(root,'details','');add(d,'summary','관련 연구 후보 '+related.matched+'건');add(d,'p','연결 관계·분류·출처 참조를 비교합니다. 같은 URL도 시점에 따라 내용이 다를 수 있습니다. 독립 증거·원인·모델 반영 아님');for(const hit of related.hits){const a=add(d,'div','');add(a,'p',hit.reasons.join(' · '));button(a,name(hit.record),()=>detail(hit.record.id));selectionBox(a,hit.record,'관련 후보를 종합 원본으로 선택');}selection();
}
const reportWorkspace=attachSharedReportWorkspace({getRecords:()=>records,getPriorityTransfer:()=>priorityReview.transfer(),composeDraft:d=>{compose(d.entry_kind,d.parent_ids,d.body,d.title);$('skTopic').value=d.topic;$('skTicker').value=d.ticker??'';$('skModule').value='13';$('skPublished').value='';invalidate();},openOriginal:id=>{detail(id);$('skDetail').scrollIntoView({block:'start'});}});
function resetRestore(){
 ++restoreEpoch;restoreBusy=false;$('skCrRestoreConsent').checked=false;$('skCrRestoreFile').value='';$('skCrRestoreFile').disabled=true;$('skCrRestoreStatus').textContent='';$('skCrRestorePanel').open=false;$('skCrRestorePanel').hidden=false;
}
$('skCrRestoreConsent').onchange=()=>{++restoreEpoch;restoreBusy=false;$('skCrRestoreFile').value='';$('skCrRestoreFile').disabled=!$('skCrRestoreConsent').checked||!$('skWorkspace').hidden; $('skCrRestoreStatus').textContent='';};
$('skCrRestoreFile').onchange=async()=>{
 const token=++restoreEpoch,f=$('skCrRestoreFile').files[0];restoreBusy=true;$('skCrRestoreFile').disabled=true;
 try{
  if(!$('skWorkspace').hidden||!$('skCrRestoreConsent').checked||!f||f.size>2000000)throw Error('빈 체험 작업공간과 2MB 이하 본인 파일 확인 필요');
  const raw=JSON.parse(await f.text());
  if(token!==restoreEpoch||!$('skCrRestoreConsent').checked||!$('skWorkspace').hidden)return;
  const r=restoreContextReview(raw,{records,reviews:contextReviews,consent:true,asOf:new Date().toISOString()});
  records=r.records;contextReviews=r.reviews;for(const g of r.evidenceGroups)evidenceByEntry.set(g.entryId,g.items);
  $('skWorkspace').hidden=false;$('skStart').hidden=true;$('skCrRestorePanel').hidden=true;
  compose();refresh();updateContextExport();
  $('skStatus').textContent='합성 연구자료 '+records.length+'건 · 검토 이력 '+contextReviews.length+'건 복원 · 근거 '+[...evidenceByEntry.values()].reduce((n,x)=>n+x.length,0)+'건 · 파일 원본 없음 · 서버 전송 없음';
 }catch(e){if(token===restoreEpoch)$('skCrRestoreStatus').textContent='복원 보류: '+e.message;}
 finally{if(token===restoreEpoch){restoreBusy=false;$('skCrRestoreFile').value='';$('skCrRestoreConsent').checked=false;$('skCrRestoreFile').disabled=true;}}
};
function reset(){resetRestore();$('skTimelineRows').replaceChildren();$('skTimelineCount').textContent='';$('skTimelineKind').value='all';$('skTimeline').open=false;reading.reset();privacyRows.replaceChildren();privacyPanel.open=false;delete privacyPanel.dataset.entry;threadRows.replaceChildren();threadPanel.open=false;delete threadPanel.dataset.entry;sourceIdentityRows.replaceChildren();sourceIdentityPanel.open=false;delete sourceIdentityPanel.dataset.entry;$('skReader').value='A';$('skReadingFilter').value='all';$('skReadingCount').textContent='';$('skActivity').textContent='';
 reportWorkspace.reset();priorityReview.reset();hypothesisReview.reset();contributionReview.reset();synthesis.reset();evidence.reset();evidenceByEntry.clear();records=[];contextReviews=[];selected=null;clearContextEditor();$('skContextReview').open=false;checked.clear();kind='research';parents=[];invalidate();$('skExportConsent').checked=false;$('skExport').disabled=true;updateContextExport();
 for(const id of ['skBody','skTitle','skPublished','skQuery','skFilterTopic','skFilterTicker','skFilterAuthor','skFilterModule','skFilterDate','skFilterEnd','skDetailTitle','skDetailBody','skDetailMeta','skSelectedParents','skStatus','skComposeMode','skCount']){const e=$(id);if(['INPUT','TEXTAREA','SELECT'].includes(e.tagName))e.value='';else e.textContent='';}
 domainFilter.value='';$('skDateField').value='created';$('skSort').value='newest';$('skIncludeDiscussion').checked=false;$('skTopic').value='other';$('skTicker').value='';$('skModule').value='13';$('skAuthor').value='A';$('skResults').replaceChildren();$('skLinks').replaceChildren();$('skSelectionList').replaceChildren();$('skDetail').hidden=true;$('skWorkspace').hidden=true;$('skStart').hidden=false;
}
$('skStart').onclick=()=>{reset();seed();$('skCrRestorePanel').hidden=true;$('skWorkspace').hidden=false;$('skStart').hidden=true;compose();if(originContext){$('skModule').value=originContext.module;$('skTicker').value=originContext.ticker;if(originContext.ticker)$('skTopic').value='market';}refresh();};
$('skClose').onclick=reset;
for(const id of ['skBody','skTitle','skTopic','skTicker','skModule','skPublished','skAuthor'])$(id).addEventListener('input',invalidate);
for(const id of ['skTopic','skTicker','skModule','skPublished','skAuthor'])$(id).addEventListener('change',invalidate);
for(const id of ['skSearchDomain','skQuery','skFilterTopic','skFilterTicker','skFilterAuthor','skFilterModule','skFilterDate','skFilterEnd','skDateField','skSort','skIncludeDiscussion','skReadingFilter'])$(id).addEventListener(id==='skQuery'?'input':'change',()=>{try{refresh();}catch(e){$('skStatus').textContent=e.message;}});
$('skNew').onclick=()=>compose();
$('skReply').onclick=()=>{if(selected)compose('feedback',[selected]);};
$('skCopy').onclick=()=>{const r=records.find(x=>x.id===selected);if(r)compose('derived',[r.id],r.body,r.title);};
$('skReviseResearch').onclick=()=>{try{
 const previous=records.find(r=>r.id===selected);const ids=resolveSynthesisRevisionSelection(records,selected,[...checked]);
 compose('derived',ids,'',('재검토: '+name(previous)).slice(0,160));$('skTopic').value=previous.topic;$('skTicker').value=previous.ticker??'';$('skModule').value='13';$('skPublished').value='';
 synthesis.open(records,ids,{revisionOf:previous.id});$('skSynthesis').scrollIntoView({block:'start'});
 }catch(e){$('skStatus').textContent=e.message;}
};
$('skCombine').onclick=()=>{if(checked.size>=2){try{const ids=[...checked];compose('derived',ids);synthesis.open(records,ids);}catch(e){$('skStatus').textContent=e.message;}}};
$('skPreview').onclick=()=>{invalidate();try{synthesis.assertReady();const d=composeReview.stage({request_id:crypto.randomUUID(),entry_kind:kind,title:$('skTitle').value,body:$('skBody').value,topic:$('skTopic').value,ticker:$('skTicker').value||null,source_module:$('skModule').value,published_date:$('skPublished').value||null,parent_ids:parents});const attachments=evidence.snapshot();const reviewed=normalizeEvidence(attachments,{entryId:d.request_id,consent:true});preview={draft:d,author:$('skAuthor').value,attachments};$('skPreviewText').textContent=['작성자 '+preview.author,labels[d.entry_kind],d.title||'제목 미지정',d.body,'분류 '+labels[d.topic]+' · '+researchIndexLabel(d.ticker??'미지정')+' · 화면 '+d.source_module,'발표일 '+(d.published_date??'미지정'),'연결 원본 '+d.parent_ids.length+'개','추가 근거 '+reviewed.length+'건 · 미저장',...reviewed.map(x=>x.kind==='file'?x.name+' · '+x.size+'B · '+x.sha256:x.kind==='url'?x.url:'AI 질문: '+x.question+'\nAI 답변: '+x.answer)].join('\n');$('skPreviewBox').hidden=false;$('skStatus').textContent='미리보기 · 실제 서버 전송 없음';}catch(e){$('skStatus').textContent=e.message;}};
$('skConsent').onchange=()=>{$('skPublish').disabled=!preview||!$('skConsent').checked;};
$('skPublish').onclick=async()=>{try{if(!preview||preview.author!==$('skAuthor').value)throw Error('미리보기 다시 확인');const author=preview.author,attachments=structuredClone(preview.attachments);$('skPublish').disabled=true;const result=await composeReview.submit({consent:$('skConsent').checked,publish:(draft,{consent})=>appendDemoShared(records,draft,{author,id:crypto.randomUUID(),now:time(),consent})});if(result.status==='uncertain'){invalidate();$('skStatus').textContent='체험 등록 결과 확인 필요 · 다시 미리보기';return;}const attached=normalizeEvidence(attachments,{entryId:result.id,consent:true});records=result.records;evidenceByEntry.set(result.id,attached);updateContextExport();checked.clear();compose();domainFilter.value='';$('skQuery').value='';$('skFilterTopic').value='';$('skFilterTicker').value='';$('skFilterAuthor').value='';$('skFilterModule').value='';$('skFilterDate').value='';$('skFilterEnd').value='';$('skReadingFilter').value='all';refresh();detail(result.id);$('skStatus').textContent='체험 자료 등록 완료 · 서버 전송 없음';}catch(e){$('skStatus').textContent=e.message;}};
$('skExportConsent').onchange=()=>{$('skExport').disabled=!$('skExportConsent').checked;updateContextExport();};
$('skExport').onclick=()=>{try{const raw=exportSharedDemoPacket(records,{consent:$('skExportConsent').checked});const u=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='INVESTLAB-shared-demo.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);$('skExportConsent').checked=false;$('skIncludeEvidenceArchive').checked=false;$('skExport').disabled=true;updateContextExport();$('skStatus').textContent='합성 파일 생성 · 서버 전송 없음';}catch(e){$('skStatus').textContent=e.message;}};
reset();

if(originContext){$('sharedKnowledgeDemo').scrollIntoView({block:'start'});}

