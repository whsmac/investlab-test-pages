import {mountPrivateSepEventReference} from './phase2-private-sep-event-reference-panel.mjs';
import {parsePrivateSepEventReferenceLink} from '../analysis/phase2-private-sep-event-reference.mjs';
import {activateEventTab} from './phase2-event-tabs.mjs';
import {renderLinkedSepFollowup} from './phase2-event-sep-followup-panel.mjs';
import {reviewLinkedOfficialSep,canRecordSepEventReview,sepEventReviewNote} from '../analysis/phase2-event-sep-followup.mjs';
import {mountEventDraftContinuation} from './phase2-event-draft-continuation-panel.mjs';
import {EVENT_DRAFT_FIELDS,validateEventDraft,eventDraftEqual} from '../analysis/phase2-event-draft-continuation.mjs';
import {mountEventRevisionStore} from './phase2-event-revision-store-panel.mjs';
import {mountNotebookEvidenceReview} from './phase2-notebook-evidence-review.mjs';
import {REGISTER_FORMAT,readNumberRegister} from '../analysis/notebook-number-register.mjs';
import {mountNumberRegister} from './notebook-number-register-panel.mjs';
import {eventSources,currentEventSource} from '../analysis/notebook-event-sources.mjs';
import {changeNotebookEventSource} from '../analysis/phase2-event-notebook.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {compareNotebookAlternatives} from '../analysis/phase2-event-notebook.mjs';
import {eventManualReportGuidance,manualReportDraft,priorReportFiles} from '../analysis/phase2-event-manual-report.mjs';
import {renderNotebookReferences} from './phase2-notebook-reference-review.mjs';
import {createNotebookAttachment,readNotebookAttachment,NOTEBOOK_ATTACHMENT_MAX} from '../analysis/phase2-event-attachment.mjs';
import {notebookFollowupOverview,emptyNotebook,reviewNotebook,appendNotebook,compareNotebookVersions,attachNotebookProcess,reviewNotebookFollowup,attachNotebookFollowup,reviewNotebookContribution,reviewNotebookLineage,notebookExistingEvent,followupProgress,summarizeNotebookClaimTypes,notebookEventReviewItems,notebookLinkedProcessReview,notebookOpposedPriorClaims,notebookOppositePriorOutcomes,notebookLinkedPriorEvents,notebookLinkedLaterEvents,notebookRelatedPriorEvents,notebookComparePriorRecord,notebookPriorRecall,notebookSearchPriorArchive,buildNotebookHistoricalArchive,reviewNotebookHistoricalArchive,NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT,notebookEventDates,notebookResearchPeriods,notebookEventResearchNumber,notebookAuthorNotes,notebookEventTimeline,notebookMeetingBrief,notebookMeetingText,notebookReferenceRecall} from '../analysis/phase2-event-notebook.mjs';
import {reviewEventOriginalIntake} from '../analysis/phase2-event-original-intake.mjs';
import {RISK_DOMAINS} from '../analysis/phase2-core-indicators.mjs';
import {PROCESS_STAGES} from '../analysis/phase2-event-process.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={create:'신규',append:'근거/연결 추가',annotate:'작성자 의견 추가',complete:'연구 완료 선언',reopen:'연구 재개',active:'연구 중',completed:'완료 선언',supports:'지지',contradicts:'반대',context:'맥락'};
let packet=emptyNotebook(),event=null,observations=null,epoch=0,view=null,draftTargetKey=undefined,archiveAnchors=[];
let attachmentDraft=null,attachmentEpoch=0,draftContinuation=null;
const summaryListeners=new Set();
export function onNotebookSummaryChange(listener){summaryListeners.add(listener);return ()=>summaryListeners.delete(listener);}
function emitSummaryChange(){serverArchive.refresh();evidenceReview.update(view?.records??[], $('nbConsent').checked);renderFollowOverview();renderHistoricalArchive();renderNotebookMeeting();for(const listener of summaryListeners)listener();}
const opts=()=>({consent:$('nbConsent').checked,asOf:new Date().toISOString()});
const privateSepSection=add($('evtPanel2'),'section');
privateSepSection.id='privateSepResearchSection';privateSepSection.style.overflowWrap='anywhere';
const privateSepLabel=add(privateSepSection,'label','보존 연구 조회 기준시각 (UTC ISO) ');
const privateSepCutoff=add(privateSepLabel,'input');privateSepCutoff.type='text';privateSepCutoff.value=new Date().toISOString();
const privateSepReference=mountPrivateSepEventReference(privateSepSection,{cutoff:privateSepCutoff,view:'event',active:()=>!$('evtPanel2').hidden});
new MutationObserver(()=>{if($('evtPanel2').hidden)privateSepReference.reset('화면 변경 · 보존 연구 연결 해제',true);}).observe($('evtPanel2'),{attributes:true,attributeFilter:['hidden']});
try{const ref=parsePrivateSepEventReferenceLink(location.hash);if(ref!==null){privateSepCutoff.value=ref;activateEventTab(2);privateSepReference.box.open=true;privateSepSection.scrollIntoView({block:'start'});}}catch{privateSepReference.reset('보존 연구 연결 기준시각 오류',true);}
const serverArchive=mountEventRevisionStore($('nbSummary'),{getPacket:()=>structuredClone(packet),restorePacket:p=>{reviewNotebook(p,opts());packet=p;++epoch;wipeDraft();refresh();},localConsent:()=>$('nbConsent').checked,localEpoch:()=>epoch,hasDraft:()=>manualDraftPending(),getAnchors:()=>archiveAnchors});
$('nbConsent').addEventListener('change',()=>serverArchive.refresh());
let marketInputs=()=>[];
const overview=document.createElement('details');
overview.id='nbFollowOverview';overview.style.overflowWrap='anywhere';
$('nbSummary').after(overview);
const evidenceReview=mountNotebookEvidenceReview(overview);
evidenceReview.update([],false);
overview.ontoggle=()=>{if(overview.open)renderFollowOverview();};
function renderFollowOverview(limit=25){
 overview.replaceChildren();
 const rows=view?.records??[];
 overview.hidden=!$('nbConsent').checked||!rows.length;
 if(overview.hidden){overview.open=false;return;}
 add(overview,'summary','사건 발생일별 후속 관측 · '+rows.length+'건');
 if(!overview.open)return;
 const states={'missing-index':'지수 미연결','missing-date':'사건일 종가 없음',gap:'관측 공백 이후 보류',
  conflict:'저장된 출처·시점 또는 종가 불일치',waiting:'추가 관측 대기',complete:'60회 관측 확보'};
 try{
  const {items}=notebookFollowupOverview(rows,marketInputs(),opts());
  add(overview,'p','발생일 종가 기준 수익률과 구간 최대 낙폭입니다. 입력 관측 횟수와 실제 거래일은 다를 수 있습니다. 자동 저장하지 않습니다.');
  for(const item of items.slice(0,limit)){
   const box=add(overview,'details'),e=item.event;
   const fresh=item.windows.filter(w=>!w.saved).length;
   add(box,'summary',e.date+' · '+researchIndexLabel(e.ticker)+' · '+item.id+' · '+states[item.state]+(fresh?' · 미기록 '+fresh+'구간':''));
   add(box,'p','사건 ID '+e.id+' · 최초 작성 '+item.created+' · '+labels[item.status]);
   if(!item.through)continue;
   add(box,'p',item.through+' 기준 · '+item.source+' · '+(item.processVersion?'심층연구 연결 노트 v'+item.processVersion:'심층연구 미연결'));
   for(const w of item.windows)add(box,'p',w.sessions+'회 · '+w.date+' · 수익률 '+w.returnPct.toFixed(2)+'% · 최대 낙폭 '+w.maxDrawdownPct.toFixed(2)+'% · '+(w.saved?'기록됨':'미기록'));
   if(item.next)add(box,'p','다음 '+item.next.sessions+'회까지 종가 '+item.next.remaining+'개 필요');
  }
  if(items.length>limit){const more=add(overview,'button','25건 더 보기');more.type='button';more.onclick=()=>renderFollowOverview(limit+25);}
 }catch(e){add(overview,'p','후속 관측 보류 · '+e.message);}
}
export function setNotebookArchiveAnchors(anchors,readInputs=()=>[]){marketInputs=readInputs;renderFollowOverview();archiveAnchors=anchors.map(a=>({...a}));renderHistoricalArchive();serverArchive.refresh();}
function renderHistoricalArchive(limit=25){
 const root=$('nbHistoricalArchiveRows'),state=$('nbHistoricalArchiveStatus'),save=$('nbHistoricalArchiveExport');root.replaceChildren();save.disabled=true;
 if(!$('nbConsent').checked||!view){state.textContent='로컬 연구노트 이용 동의 및 기록 연결 필요';return;}
 if(!archiveAnchors.length){state.textContent='지수 기준 관측일 미연결 · 역사 분류 보류';return;}
 try{
  const result=buildNotebookHistoricalArchive(packet,archiveAnchors,opts()),a=result.archive;
  state.textContent=result.bounds.map(b=>researchIndexLabel(b.ticker)+' '+b.cutoff+' 이전 (기준 '+b.through+')').join(' / ')+' · 역사 연구 '+a.historicalIds.length+'건 · 연결 보존 기록 '+a.dependencyIds.length+'건 · 로컬 백업, 영구 보관 미인증';
  for(const r of result.historical.slice(0,limit)){const p=add(root,'p',r.event.date+' · '+researchIndexLabel(r.event.ticker)+' · '+r.title+' · v'+r.version+' · '+labels[r.status]+' · 근거 '+r.evidenceCount+'건');p.dataset.historicalNotebookId=r.id;}
  if(result.historical.length>limit){const b=add(root,'button','다음 25건 더 보기 ('+limit+' / '+result.historical.length+')');b.type='button';b.onclick=()=>renderHistoricalArchive(limit+25);}
  save.disabled=!a.historicalIds.length;
 }catch(e){state.textContent='역사 분류 보류: '+e.message;}
}
$('nbHistoricalArchiveExport').onclick=()=>{
 try{const result=buildNotebookHistoricalArchive(packet,archiveAnchors,opts());if(!result.archive.historicalIds.length)throw Error('역사 연구 없음');const url=URL.createObjectURL(new Blob([JSON.stringify(result.archive,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-historical-event-notebook.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('nbHistoricalArchiveStatus').textContent+=' · 개인 기기 백업 요청 · 원래 기록 변경 없음';}
 catch(e){$('nbHistoricalArchiveStatus').textContent='백업 보류: '+e.message;}
};
function renderNotebookMeeting(limit=20){
 const root=$('nbMeetingRows'),status=$('nbMeetingStatus'),save=$('nbMeetingExport');root.replaceChildren();save.disabled=true;
 if(!$('nbConsent').checked||!view){status.textContent='개별 사건 심층연구에서 로컬 연구노트 연결 및 이용 동의 필요';return;}
 try{const brief=notebookMeetingBrief(view.records,{period:$('nbMeetingPeriod').value,month:$('nbMeetingMonth').value,anchor:$('nbMeetingDay').value,...opts()});
 status.textContent=brief.label+' · '+brief.start+' ~ '+brief.through+' (한국시간) · '+(brief.periodClosed?'종료 기간':'진행 중 기간')+' · 연구 '+brief.counts.records+'건 / 완료 선언 '+brief.counts.completed+'건 / 변경 '+brief.counts.changes+'건 · 공동 게시 없음';
 for(const r of brief.items.slice(0,limit)){const box=add(root,'details');box.dataset.meetingResearch=r.researchId;add(box,'summary',r.event.date+' · '+researchIndexLabel(r.event.ticker)+' · '+r.title+' · '+labels[r.status]+' · v'+r.version);add(box,'p',r.eventResearchNumber+' · 변경 '+r.changes+'건 / 의견 '+r.authorNotes+'건 / 출처 선언 근거 '+r.evidenceCount+'건 / 반대 근거 '+r.sourceCounterCount+'건 / 참고자료 '+r.referenceCount+'건 / AI 등록 '+r.aiNoteCount+'건');add(box,'p','기간 내 완료 선언 '+r.completionCount+'회 / 재개 '+r.reopenCount+'회');for(const n of r.discussion)drawAuthorNote(box,n,n.version);}
 if(brief.items.length>limit){const button=add(root,'button','다음 20건 더 보기');button.type='button';button.onclick=()=>renderNotebookMeeting(limit+20);}
 save.disabled=!brief.items.length;
 }catch(e){status.textContent='토의자료 작성 보류: '+e.message;}
}
const meetingDay=$('nbMeetingDay'),meetingMonth=$('nbMeetingMonth');
meetingDay.max=meetingDay.value=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
meetingMonth.value=meetingDay.value.slice(0,7);
meetingDay.onchange=()=>{meetingMonth.value=meetingDay.value.slice(0,7);renderNotebookMeeting();};
meetingMonth.onchange=()=>{meetingDay.value=meetingMonth.value?meetingMonth.value+'-01':'';renderNotebookMeeting();};
$('nbMeetingPeriod').onchange=()=>{
 const short=['day','week'].includes($('nbMeetingPeriod').value);
 meetingMonth.parentElement.hidden=short;meetingDay.parentElement.hidden=!short;
 renderNotebookMeeting();
};
$('nbMeetingExport').onclick=()=>{
 try{const brief=notebookMeetingBrief(view?.records??[],{period:$('nbMeetingPeriod').value,month:$('nbMeetingMonth').value,anchor:$('nbMeetingDay').value,...opts()});if(!brief.items.length)throw Error('기간 내 연구 없음');const text=notebookMeetingText(brief),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-event-'+brief.period+'-'+brief.start+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 catch(e){$('nbMeetingStatus').textContent='저장 보류: '+e.message;}
};
function option(s,v,t){const o=add(s,'option',t);o.value=v;}
const claimTypeLabels={'fact-claim':'객관적 사실 주장','opinion':'사용자 의견','hypothesis':'연구가설','verification-result':'검증결과 주장','unclassified':'기존·미분류'};
const riskLabel=id=>RISK_DOMAINS.find(x=>x.id===id)?.label??'미지정';
const noteKindLabels={'comment':'코멘트','analysis-opinion':'분석 의견','hypothesis':'연구가설','additional-info':'추가 정보','question':'질문','counter-evidence-claim':'반대 증거 주장','reference':'참고자료','ai-analysis':'AI 분석결과 (작성자 등록)','research-conclusion':'연구 결론','attachment':'참고파일'};
const referenceLabels={news:'뉴스','institution-report':'기관 보고서',youtube:'유튜브',x:'X',other:'기타'};
function drawAuthorNote(root,n,version){
 const line=add(root,'p','v'+version+' · '+noteKindLabels[n.kind]+' (작성자 선언·미검증) · '+n.text+(n.domainId?' · 위험분야 '+riskLabel(n.domainId):'')+(n.relatedDate?' · 선언 관련일 '+n.relatedDate:'')+(n.authorLabel?' · 작성자 별칭 '+n.authorLabel+' (미인증)':''));line.dataset.notebookAuthorNote=n.kind;
 if(n.kind==='reference'){const link=add(root,'a',referenceLabels[n.referenceType]+' · 사용자 선언 링크 (외부 페이지)');link.href=n.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.dataset.notebookReference=n.referenceType;}
 if(n.kind==='attachment'){add(root,'p',n.attachment.name+' · '+n.attachment.size+'바이트 · 로컬 참고파일 · 형식 시작 바이트만 확인 (안전성·출처 미검증)');const button=add(root,'button','로컬 첨부파일 저장');button.type='button';button.dataset.notebookAttachment=n.attachment.name;button.onclick=()=>{try{const bytes=readNotebookAttachment(n.attachment),url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download=n.attachment.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){$('nbStatus').textContent='첨부 저장 보류: '+e.message;}};}
}
let editorTarget;
const editorKey=()=>JSON.stringify([eventKey(event),$('nbRecord').value]);
$('nbEditorLabel').addEventListener('input',()=>{editorTarget=editorKey();});
function editorFields(){
 if($('nbEditorLabel').value.trim()&&editorTarget!==editorKey())throw Error('연구 대상이 바뀌었습니다. 이번 기록 작성자 별칭을 다시 입력하세요.');
 const editorLabel=$('nbEditorLabel').value.trim();
 return editorLabel?{editorLabel}:{};
}
function wipeDraft(){$('nbEditorLabel').value='';++attachmentEpoch;attachmentDraft=null;$('nbAttachmentFile').value='';$('nbAttachmentStatus').textContent='참고파일 미선택';draftTargetKey=undefined;for(const id of ['nbId','nbTitle','nbReason','nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbEconomicTurningDate','nbPeriodFrom','nbPeriodTo','nbClaim','nbNoteKind','nbNoteText','nbNoteDomain','nbNoteRelatedDate','nbNoteAuthor','nbReferenceType','nbReferenceUrl'])$(id).value='';$('nbAction').value='create';$('nbStance').value='supports';$('nbClaimType').value='';$('nbDeclaredOrigin').value='';$('nbOfficialRelease').checked=false;$('nbDomain').selectedIndex=0;$('nbRelated').value='';syncDraftScope();}
// Input is a local collection-status declaration, never an automatic fetch or evidence approval.
let manualCollectionEpoch=0;
const manualCards=new Map();
function updateReportLinks(){
 for(const [node,request] of manualCards){
  const hits=priorReportFiles(view?.records,event,{consent:$('nbConsent').checked,request});
  node.textContent=hits.length?'같은 요청 초안 문구의 첨부 '+hits.length+'건 · '+hits.map(x=>x.id+' v'+x.version).join(', ')+' · 원문 일치 미확인':'';
 }
}
function showFileMatches(){
 if(!attachmentDraft)return;
 const root=$('nbAttachmentStatus');
 root.textContent='로컬 파일 형식 확인: '+attachmentDraft.name+' · 시작 바이트만 확인, 업로드 없음';
 if(draftMismatch())return;
 const hits=priorReportFiles(view?.records,event,{consent:$('nbConsent').checked,file:attachmentDraft});
 for(const x of hits){
  const msg=x.sameContent?(x.sameName?'동일 파일 내용':'이름은 다르나 동일한 내용'):'이름은 같으나 다른 내용';
  add(root,'span',' · 같은 사건 '+x.id+' v'+x.version+' · '+msg);
 }
 if(hits.length)add(root,'span',' · 추가 전 기존 기록을 확인하세요.');
}
onNotebookSummaryChange(updateReportLinks);
function clearManualCollection(){
 manualCards.clear();++manualCollectionEpoch;$('nbManualCollectionFile').value='';$('nbManualCollectionRows').replaceChildren();
 $('nbManualCollectionFile').disabled=!event||!$('nbConsent').checked;
 $('nbManualCollectionStatus').textContent=event&&$('nbConsent').checked?'기존 수집상태 JSON을 선택하세요.':'선택 사건 및 로컬 이용 동의 필요';
}
function renderManualCollection(rows,limit=25){
 manualCards.clear();const root=$('nbManualCollectionRows');root.replaceChildren();
 $('nbManualCollectionStatus').textContent='중요자료 실패 입력 '+rows.length+'건 · 선언 상태 · 실제 수집 검증 0건';
 const key=eventKey(event),token=manualCollectionEpoch;
 for(const j of rows.slice(0,limit)){
  const a=add(root,'article');a.className='claim';a.dataset.manualReport=j.id;
  add(a,'h4',j.title);add(a,'p',j.requestId+' · '+j.sourceName+' · '+j.state+' · 실패 사유: '+(j.reason??'미확인'));
  add(a,'p','필요 자료: '+j.needed+' · 연구 목적: '+j.purpose);
  const link=add(a,'a','원문 링크 확인 (직접 방문)');link.href=j.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
  add(a,'p','이용권한·보존 여부·API 제공범위를 확인하세요. 제한 우회·유료 구매 금지. 권한이 있는 PDF/이미지(1MB 이하)는 로컬 연구노트 참고파일로 직접 선택할 수 있습니다. 원문 확인과 첨부는 별도입니다.');
  manualCards.set(add(a,'p'),j);
  const b=add(a,'button','선택 연구에 수동 참고파일 초안 준비');b.type='button';
  b.onclick=()=>{try{
   const r=view?.records.find(x=>x.id===$('nbRecord').value);
   if(token!==manualCollectionEpoch||!$('nbConsent').checked||!event||eventKey(event)!==key)throw Error('사건·동의·입력 변경');
   if(!r||r.status!=='active'||eventKey(r.event)!==key)throw Error('선택 사건의 연구 중 기록을 먼저 선택하세요.');
   if(manualDraftPending())throw Error('작성 중인 기존 초안을 먼저 처리하세요.');
   $('nbAction').value='annotate';$('nbNoteKind').value='attachment';
   $('nbNoteText').value=manualReportDraft(j);
   $('nbAuthorNoteFields').open=true;bindDraftScope();$('nbStatus').textContent='수동 참고파일 초안 준비 · 이용 가능한 파일을 직접 선택하고 추가하세요. 자동 획득/검증 없음.';
   $('nbAttachmentFile').focus();
  }catch(e){$('nbManualCollectionStatus').textContent='초안 준비 보류: '+e.message;}};
 }
 updateReportLinks();
 if(rows.length>limit){const b=add(root,'button','다음 25건 더 보기');b.type='button';b.onclick=()=>renderManualCollection(rows,limit+25);}
}
$('nbManualCollectionFile').onchange=async()=>{
 const f=$('nbManualCollectionFile').files[0],token=++manualCollectionEpoch,key=eventKey(event);
 manualCards.clear();$('nbManualCollectionRows').replaceChildren();
 try{
  if(!event||!$('nbConsent').checked||!f||!f.size||f.size>2000000)throw Error('선택 사건·이용 동의·2MB 이하 JSON 필요');
  const p=JSON.parse(await f.text());
  if(token!==manualCollectionEpoch||key!==eventKey(event)||!$('nbConsent').checked)return;
  renderManualCollection(eventManualReportGuidance(p,opts()));
 }catch(e){if(token===manualCollectionEpoch)$('nbManualCollectionStatus').textContent='수집상태 입력 보류: '+e.message;}
 finally{if(token===manualCollectionEpoch)$('nbManualCollectionFile').value='';}
};

let contributionBundle=null,originalEpoch=0;
function clearOriginalIntake(){++originalEpoch;for(const id of ['nbOriginalManifest','nbOriginalFiles']){$(id).value='';$(id).disabled=!contributionBundle;}$('nbOriginalRun').disabled=!contributionBundle;$('nbOriginalOutput').replaceChildren();$('nbOriginalStatus').textContent='원본 목록·파일 미연결 · 실제 검증 전';}
for(const id of ['nbOriginalManifest','nbOriginalFiles'])$(id).onchange=()=>{++originalEpoch;$('nbOriginalOutput').replaceChildren();$('nbOriginalStatus').textContent='파일 선택 변경 · 다시 검토 필요';};
$('nbOriginalRun').onclick=async()=>{
 const g=++originalEpoch,b=contributionBundle,m=$('nbOriginalManifest').files[0],files=[...$('nbOriginalFiles').files];const root=$('nbOriginalOutput');root.replaceChildren();
 try{
  if(!b||!$('nbConsent').checked||!m||m.size>1000000)throw Error('V2 자료·1MB 이하 목록·이용조건 확인 필요');
  $('nbOriginalStatus').textContent='로컬 SHA-256 계산 중';
  const raw=JSON.parse(await m.text());if(g!==originalEpoch||b!==contributionBundle||!$('nbConsent').checked)return;
  const r=await reviewEventOriginalIntake(packet,b,raw,files,opts());if(g!==originalEpoch||b!==contributionBundle||!$('nbConsent').checked)return;
  $('nbOriginalStatus').textContent='원본 필요 '+r.requiredOriginals+'건 · 바이트 일치 '+r.byteMatches+'건 · 실제 검증 0건';
  const label={'manifest-missing':'목록 미확보','file-missing':'파일 미확보','hash-mismatch':'해시 불일치','synthetic-byte-match':'합성 파일 일치','rights-unconfirmed':'일치 · 이용권한 미확인','declared-byte-match':'일치 · 선언 자료 미인증'};
  for(const x of r.rows)add(root,'p',x.baseDate+' ~ '+x.targetDate+' · '+(x.role==='indicator'?'지표':'관측 종가')+' · '+label[x.status]+' · '+x.linkStatus);
  const queue=r.collectionQueue,section=add(root,'section');add(section,'h4','원본 확보·검토 우선순위 (로컬 후보)');
 add(section,'p','필요 역할 '+queue.requiredRoles+'건 · 검토 작업 '+queue.taskCount+'건 · 동일 선언 역할 묶음 '+queue.groupedRoleCount+'건 · 자동 수집 없음');
 const actions={'resolve-link':'연결 오류 우선 해결','define-original':'원본 목록 작성','investigate-mismatch':'해시 불일치 조사','reuse-local-bytes':'현재 일치 파일 재사용 후보','locate-prior-original':'이전 확보 기록부터 확인','locate-original':'원본 확보 경로 검토','review-rights':'이용권한 확인','review-authenticity':'출처·진위 검토','synthetic-only':'합성 시험자료 · 실제 확보 제외'};
 for(const task of queue.tasks){const d=add(section,'details');add(d,'summary',actions[task.action]+' · '+task.seriesLabel+' · '+task.affectedWindows+'개 평가창');add(d,'p','선언 출처 '+(task.sourceRef??'미확보')+' · '+(task.sourceDefinition??'정의 검토 필요'));for(const w of task.windows)add(d,'p',w.baseDate+' ~ '+w.targetDate);for(const x of task.candidateFiles)add(d,'p','이전 인벤토리 후보: '+x.name+' · '+x.source+' · '+(x.location==='library_metadata_only'?'파일 메타정보만 확인':'과거 검사 기록만 확인'));if(task.indexPrior)add(d,'p','기존 복원 연구자료 '+task.indexPrior.first+' ~ '+task.indexPrior.last+' · '+(task.indexPrior.covers?'기간 포함 후보':task.indexPrior.intersects?'일부 평가창/기간만 겹침':'기간 불포함')+' · 영구 백업/권한 미확인');if(task.reuseCandidate)add(d,'p','일치 파일 재사용 후보: '+task.reuseCandidate+' · 직접 원본 확인 필요');if(task.candidatePage){const link=add(d,'a','기존 등록 출처 정의 페이지');link.href=task.candidatePage;link.target='_blank';link.rel='noopener noreferrer';} }
 add(section,'p','기존 자료의 현재 보유·권한·완전성은 미확인. 우선순위는 작업 단계와 영향받는 평가창 수에 따른 임시 개발 기준.');
 add(root,'p','출처 진위·최초 가용시각·예측 발행·거래일·독립 평가 미검증 · 모델 반영 금지');
 }catch(e){if(g===originalEpoch)$('nbOriginalStatus').textContent='검토 보류: '+e.message;}
};
function clearContribution(){ contributionBundle=null;clearOriginalIntake(); $('nbContributionFile').value='';$('nbContributionOutput').replaceChildren();$('nbContributionStatus').textContent='별도 사전 선언 평가 자료 미연결';$('nbContributionFile').disabled=!$('nbConsent').checked;}
$('nbContributionFile').onchange=async()=>{const file=$('nbContributionFile').files[0],n=++epoch;clearContribution();try{
 if(!file||file.size>4000000||!$('nbConsent').checked)throw Error('4MB 이하 자료와 이용조건 확인 필요');
 const raw=JSON.parse(await file.text());if(n!==epoch||!$('nbConsent').checked)return;
 const r=reviewNotebookContribution(packet,raw,opts()),root=$('nbContributionOutput');
 if(r.formatVersion===2){contributionBundle=raw;clearOriginalIntake();}
 $('nbContributionStatus').textContent='계획 '+r.plannedCount+'건 · 연결 '+r.linkedCount+'건 · 선언 자료 독립 검증 전';
 add(root,'p',r.declaredOriginalsCompared?'V2 · 선언 원본 대조 · 진위 미인증':'V1 · 기존 형식 · 원본 내용/출처 연결 미확인');
 const status={'missing-link':'연결 없음','event-mismatch':'사건 불일치','version-mismatch':'버전 불일치','retrospective-process':'사후 연구 입력 차단','evidence-mismatch':'지표 근거 불일치','base-review-blocked':'기존 평가 조건 미충족','observation-mismatch':'원본 종가/가용시각 불일치','linked-local':'로컬 연결 확인','provenance-missing':'원본 대조자료 없음','provenance-mismatch':'원본 내용/식별 불일치','observation-source-mismatch':'관측 출처 불일치'};
 const baseLabels={included:'기본 평가 충족',overlap:'기간 중복',pending:'관측 대기','duplicate-model':'같은 모형 예측 중복','missing-model':'비교 예측 누락',
  'configuration-mismatch':'모형 버전 또는 설정 불일치','cutoff-mismatch':'발행 또는 입력 마감시각 불일치','late-recording':'예측 기록 지연','observation-unconfirmed':'기준값 또는 목표값 미확인',
  'training-after-cutoff':'마감 이후 학습자료','evidence-missing':'지표 근거 누락','evidence-after-cutoff':'마감 이후 지표 근거','input-link-mismatch':'예측 입력 식별 불일치'};
 const names={baseline:'기존 예측',augmented:'지표 추가 예측',observation:'관측값'};
 const blocked=Object.entries(r.blockedReasons);
 if(blocked.length)add(root,'p','연결 보류 '+(r.plannedCount-r.linkedCount)+'건 · 기간별 첫 사유 · '+blocked.map(([k,n])=>(status[k]??baseLabels[k]??k)+' '+n+'건').join(' · '));
 for(const w of r.audit){
  const v=w.versionCheck;
  const tag=(n,found)=>n===null?'미연결':'v'+n+(found==null?' (미대조)':found?' (확인)':' (해당 유형 없음)');
  const line=add(root,'p',w.baseDate+' ~ '+w.targetDate+' · '+status[w.status]+' · '+(baseLabels[w.baseStatus]??w.baseStatus)+' · 연구 '+(w.researchId??'미연결')+' · 심층연구 연결 노트 '+tag(w.processNotebookVersion,v?.processFound)+' · 후속 관측 노트 '+tag(w.followNotebookVersion,v?.followFound));
  line.style.overflowWrap='anywhere';
  if(v?.followFound&&v.referencedProcess!==w.processNotebookVersion)add(root,'p','후속 관측이 참조한 심층연구 v'+v.referencedProcess+' · 요청 v'+w.processNotebookVersion);
  if(w.firstGap){
   add(root,'p','첫 경로 누락 '+w.firstGap.date+' · '+w.firstGap.missing.map(k=>names[k]).join(' · '));
   add(root,'p','유형별 누락 일수 (같은 날짜 중복 가능) · '+Object.entries(w.gaps).map(([k,n])=>names[k]+' '+n+'일').join(' · '));
  }
 }
 if(r.comparison){
  const {target:q,path,completePaths,minimumSampleMet,intervals}=r.comparison;
  const fmt=n=>n.toFixed(2);
  const gain=n=>Math.abs(n)<1e-10?'동일':fmt(Math.abs(n))+'%p '+(n>0?'감소':'증가');
  add(root,'p','동일 계획 전체 로컬 비교 · 표본 '+q.n+'건 · '+(minimumSampleMet?'최소 표본 충족':'표본 부족')+' · 독립 검증 전');
  add(root,'p','기존 → 지표 추가 · 목표일 MAE '+fmt(q.baselineMae)+' → '+fmt(q.augmentedMae)+'%p · '+gain(q.maeReduction));
  add(root,'p','목표일 보합 예측 오차 '+fmt(q.flatMae)+'%p · 지표 추가 시 보합 대비 '+gain(q.flatMae-q.augmentedMae));
  add(root,'p','평균 오차(예상−관측) '+fmt(q.baselineBias)+' → '+fmt(q.augmentedBias)+'%p · 방향 일치율 '+fmt(100*q.baselineDirectionRate)+' → '+fmt(100*q.augmentedDirectionRate)+'%');
  add(root,'p',path?'목표일 포함 전체 경로 MAE '+fmt(path.baselineMae)+' → '+fmt(path.augmentedMae)+'%p · '+gain(path.maeReduction):'전체 경로 비교 보류 · 완전한 경로 '+completePaths+'/'+q.n+'건');
  const info=add(root,'details');
  add(info,'summary','기간별 방향과 목표일 절대오차 변화');
  info.style.overflowWrap='anywhere';
  const review=r.comparison;
  add(info,'p','평가 계획 '+r.holdout.planId+' · 지표 '+review.indicatorId+' · 기존 '+review.baseline.id+' ('+review.baseline.version+') → 추가 '+review.augmented.id+' ('+review.augmented.version+')');
  add(info,'p','방향 일치로 전환 '+review.directionImproved+'건 · 불일치로 전환 '+review.directionWorsened+'건 · 방향과 목표일 오차 개선 여부 상충 '+review.directionConflicts+'건');
  add(info,'p',review.pathConflicts===null?'목표일·전체 경로 상충 판단 보류':'목표일·전체 경로 개선 여부 상충 '+review.pathConflicts+'건');
  for(const w of intervals){
   add(info,'p','연구 '+w.researchId+' · 심층연구 연결 v'+w.processVersion+' · 후속 관측 v'+w.followVersion+' · 입력 마감 '+w.inputThrough+' · 지표 '+(w.signalActive?'활성':'비활성'));
   if(w.directionConflict)add(info,'p','방향 일치 여부와 목표일 절대오차의 변화가 엇갈렸습니다.');
   if(w.pathGain!==null)add(info,'p','전체 경로 평균 절대오차 '+gain(w.pathGain)+(w.pathConflict?' · 목표일과 반대로 변화':''));
   const state=w.pathStatus==='target-only'?'목표일만 계획':w.pathStatus==='incomplete-path'?'중간 입력 누락':'계획점 모두 비교';
   add(info,'p',w.baseDate+' ~ '+w.targetDate+' · 방향 '+(w.directionBefore?'일치':'불일치')+' → '+(w.directionAfter?'일치':'불일치')+' · 절대오차 '+gain(w.targetGain)+' · '+state+' '+w.comparedPoints+'/'+w.plannedPoints);
  }
  add(info,'p','각 기간의 평균 절대오차(MAE)에 같은 가중치를 줍니다. 지표가 차이의 원인인지는 미확인입니다.');
 }
 else add(root,'p','계획 전체 연결 전까지 비교 수치 표시 보류');
 add(root,'p','실제 평가 0건 · 모델 반영/알림 금지');
 }catch(e){if(n===epoch)$('nbContributionStatus').textContent='연결 보류: '+e.message;}};
function renderLinkedEventReview(limit=25){
 const root=$('nbLinkedReviewItems'),status=$('nbLinkedReviewStatus');root.replaceChildren();
 if(!event){status.textContent='선택 사건 없음';return;}
 if(!$('nbConsent').checked||!view){status.textContent='로컬 연구노트 이용 동의 및 기록 연결 필요';return;}
 const r=notebookLinkedProcessReview(view.records,event,{consent:true});
 if(r.status==='no-exact-record'){status.textContent='동일 사건의 로컬 연구노트 없음';return;}
 if(r.status==='no-linked-process'){status.textContent='이 연구에 연결된 6단계 심층연구 기록 없음';return;}
 status.textContent='연구 '+r.researchId+' · '+labels[r.recordStatus]+' · 노트 v'+r.notebookVersion+' / 심층연구 v'+r.processVersion+' · 입력 '+r.processAsOf+' · 기록 '+r.recordedAt+' · 단계별 가설 '+r.stageHypotheses.length+'건 / 반대 근거 '+r.counterEvidence.length+'건 · 독립 검증 0건';
 const caseLabels={'gradual-hypothesis':'점진적 위험 가설','sudden-hypothesis':'돌발사건 가설','unknown':'사건 유형 미확인'};
 add(root,'p','사건 유형 선언: '+caseLabels[r.caseType]);
 for(const x of r.stageHypotheses){
  const d=add(root,'details');d.dataset.linkedStageHypothesis=x.id;add(d,'summary',x.label+' · 가설 (미검증)');
  add(d,'p',x.note);add(d,'p','연결 근거 ID: '+x.evidenceIds.join(', '));
 }
 const nameById=Object.fromEntries(PROCESS_STAGES);
 for(const x of r.counterEvidence.slice(0,limit)){
  const d=add(root,'details');d.dataset.linkedCounterEvidence=x.id;add(d,'summary',x.id+' · 반대 근거 (미검증) · '+(x.stageIds.length?x.stageIds.map(s=>nameById[s]).join(' / '):'단계 미연결'));
  add(d,'p',x.claim);add(d,'p',x.domainId+' · 관측 '+x.observedDate+' · 공개 '+x.publishedAt+' · 가용 '+(x.availableAt??'미확인'));
  add(d,'p','선언 출처 '+x.sourceUrl+' · 버전 '+x.sourceVersion+' · 진위 및 당시 확보 미검증');
 }
 if(r.counterEvidence.length>limit){const button=add(root,'button','반대 근거 25건 더 보기 ('+limit+' / '+r.counterEvidence.length+')');button.type='button';button.onclick=()=>renderLinkedEventReview(limit+25);}
}
function showClaimChronology(root,x){
 const phase={prior:'사건 전',later:'사건 당일 이후',unknown:'미확인'};
 const t=x.chronology;
 const p=add(root,'p','선택 사건일 0시(UTC) 기준 · 자료 가용 '+phase[t.source]+' · 노트 기록 '+phase[t.record]+' · '+
  (t.prior?'두 시점 모두 사전 선언':'사전 판단 근거에서 제외')+' · 인과 미확인');
 p.dataset.claimChronology=t.prior?'prior':'excluded';
}
function renderOpposedClaims(limit=25){
 const root=$('nbOpposedItems'),status=$('nbOpposedStatus');root.replaceChildren();
 const r=notebookOpposedPriorClaims(view?.records??[],event,{consent:$('nbConsent').checked&&!!view});
 if(r.status!=='matched'){status.textContent=({'unconnected':'로컬 연구노트 이용 동의 및 기록 연결 필요','event-not-selected':'선택 사건 없음','no-exact-record':'동일 사건의 로컬 연구노트 없음','no-opposed-claims':'조건에 맞는 과거 반대 기록 없음'})[r.status];return;}
 status.textContent='과거 연구 '+r.matchedResearchCount+'건 · 반대 방향 입력 '+r.items.length+'건 · 독립 검증 0건';
 for(const x of r.items.slice(0,limit)){
  const d=add(root,'details');d.dataset.opposedEvidence=x.researchId+'|'+x.evidenceId;
  add(d,'summary',x.eventDate+' · '+x.title+' · '+labels[x.stance]+' · '+claimTypeLabels[x.claimType]);
  add(d,'p',x.domainId+' · 동일 문구: '+x.claim);
  showClaimChronology(d,x);
  add(d,'p','현재 사건 근거 '+x.matchedSelectedEvidence.map(y=>'v'+y.notebookVersion+' '+y.evidenceId+' ('+labels[y.stance]+')').join(' / '));
  add(d,'p','과거 연구 '+x.researchId+' · 사건 '+x.eventId+' · 노트 v'+x.notebookVersion+' · 기록 '+x.recordedAt);
  add(d,'p','선언 출처 '+x.sourceUrl+' · 버전 '+x.sourceVersion+' · 공개 '+x.publishedAt+' · 가용 '+(x.availableAt??'미확인'));
 }
 if(r.items.length>limit){const button=add(root,'button','반대 기록 25건 더 보기 ('+limit+' / '+r.items.length+')');button.type='button';button.onclick=()=>renderOpposedClaims(limit+25);}
}
function closePriorEventDialog(){const d=$('nbPriorEventDialog');if(d){if(d.open)d.close();d.remove();}}
function showPriorEventDialog(id,kind='direct'){
 closePriorEventDialog();
 const result=(kind==='domain'?notebookRelatedPriorEvents:kind==='later'?notebookLinkedLaterEvents:kind==='archive'?notebookSearchPriorArchive:notebookLinkedPriorEvents)(view?.records??[],event,{consent:$('nbConsent').checked&&!!view,query:$('nbArchiveQuery').value});
 const x=result.items.find(v=>v.researchId===id),r=view?.records.find(v=>v.id===id);if(!x||!r)return;
 const d=document.createElement('dialog');d.id='nbPriorEventDialog';d.setAttribute('aria-labelledby','nbPriorEventTitle');d.style.cssText='box-sizing:border-box;width:min(92vw,720px);max-width:92vw;max-height:84vh;overflow:auto;overflow-wrap:anywhere;background:#101b30;color:#edf3ff;border:1px solid #50617d;border-radius:10px;padding:16px';
 const h=add(d,'h3',x.title);h.id='nbPriorEventTitle';const close=add(d,'button','닫기');close.type='button';close.onclick=closePriorEventDialog;
 if(['direct','domain'].includes(kind)&&r.status==='completed'){
  const prepare=add(d,'button','완료된 과거 연구 재개 준비');prepare.type='button';prepare.dataset.prepareReopen=id;
  const message=add(d,'p','새 근거가 있어야 재개할 수 있습니다. 자동 기록 변경 없음');message.setAttribute('role','status');
  prepare.onclick=()=>{
   const selected=(kind==='domain'?notebookRelatedPriorEvents:notebookLinkedPriorEvents)(view?.records??[],event,{consent:$('nbConsent').checked&&!!view}).items.find(v=>v.researchId===id&&v.recordStatus==='completed');
   if(!selected){message.textContent='재개 준비 보류: 선택 사건 또는 기록 상태가 바뀌었습니다.';return;}
   if(manualDraftPending()){message.textContent='재개 준비 보류: 작성 중인 초안을 먼저 처리하세요.';return;}
   closePriorEventDialog();selRecord(id);$('nbAction').value='reopen';syncDraftScope();
   $('nbStatus').textContent='과거 연구 재개 준비 · 새 근거와 변경 이유 입력 필요 · 자동 변경 없음';
   $('nbAction').focus();
  };
 }
 add(d,'p',researchIndexLabel(x.event.ticker)+' · 사건일 '+x.event.date+' · 사건 '+x.event.id+' · 연구 '+x.researchId+' · v'+x.version+' · '+labels[x.recordStatus]);
 if(kind==='domain')add(d,'p','자동 조회 후보 · 공통 선언 위험분야 '+x.sharedDomains.join(', ')+' · 직접 연결 아님 · 유사성·인과·당시 가용성 미검증');
 else if(kind==='archive')add(d,'p','전체 로컬 기록 검색 결과 · 관련성 미판정 · 당시 가용성 미검증 · 읽기 전용');
 else add(d,'p',(kind==='later'?'이후 사건 역방향 조회 · 사전 근거 아님 · ':'')+'직접 연결 선언: '+x.link.researchId+' v'+x.link.version+' · '+x.link.recordedAt+' · 사후 조회, 당시 가용성 미검증');
 if(['direct','domain','archive'].includes(kind)){
  const review=notebookComparePriorRecord(view?.records??[],event,id,{consent:$('nbConsent').checked&&!!view,kind});
  if(review.status==='matched'){
   const group=add(d,'section');group.dataset.priorComparison=id;
   add(group,'h4','현재 사건과 저장된 과거 기록 비교');
   add(group,'p','현재 '+researchIndexLabel(event.ticker)+' v'+review.currentVersion+' · 과거 '+researchIndexLabel(x.event.ticker)+' v'+review.priorVersion+(review.sameTicker?' · 동일 지수':' · 다른 지수 간 비교')+' · 저장된 전체 버전 기준');
   add(group,'p','위험분야는 노트와 심층연구를 포함합니다. 문구 대조는 노트에 등록한 근거만 사용합니다.');
   add(group,'p','공통 선언 위험분야: '+(review.commonDomains.join(', ')||'없음')+' · 현재에만: '+(review.currentOnlyDomains.join(', ')||'없음')+' · 과거에만: '+(review.priorOnlyDomains.join(', ')||'없음'));
   add(group,'p','정확히 같은 분야·주장 문구: 동일 방향 '+review.counts.sameDirection+'건 · 반대 방향 '+review.counts.oppositeDirection+'건 · 혼합/맥락 '+review.counts.mixedOrContext+'건');
   const labelsByClass={sameDirection:'동일 선언 방향',oppositeDirection:'반대 선언 방향',mixedOrContext:'혼합 또는 맥락'};
   for(const row of review.exactClaims.slice(0,25)){const item=add(group,'p',row.domainId+' · '+row.claim+' · '+labelsByClass[row.classification]+' · 현재 '+row.currentStances.map(v=>labels[v]).join('/')+' · 과거 '+row.priorStances.map(v=>labels[v]).join('/'));item.dataset.comparedClaim=row.classification;}
   if(review.exactClaims.length>25)add(group,'p','처음 25건 표시 · 전체 '+review.exactClaims.length+'건 (기록 상세에서 확인)');
   add(group,'p','작성자 선언·문자열 비교만 수행 · 자동 원인·유사성·실제 결과 판정 아님');
  }
 }
 add(d,'p',x.manualPeriod?'사용자 지정 연구구간 '+x.manualPeriod.from+' ~ '+x.manualPeriod.to+' · 식별자 기준, 관측 검증 전':x.declaredPeriod?'사용자 선언 연구구간 '+x.declaredPeriod.from+' ~ '+x.declaredPeriod.to+' · v'+x.declaredPeriod.version+' · 관측 검증 전':'사용자 지정 연구구간 미등록 · 날짜 추정 없음');
 if(!x.observations.length)add(d,'p','연결 심층연구/후속 관측 미등록');
 for(const p of x.observations){
  const g=add(d,'div');g.dataset.priorProcess=String(p.processNotebookVersion);add(g,'p','연결 노트 v'+p.processNotebookVersion+' · 심층연구 v'+p.processVersion+' · 입력 '+p.processAsOf);
  if(p.follow){add(g,'p','저장된 후속 관측 '+p.follow.from+' ~ '+p.follow.lastObservation+' · 선언 기준일 '+p.follow.through+' · 이후 '+p.follow.observedCount+'개 · 관측 노트 v'+p.follow.notebookVersion+' · '+p.follow.recordedAt);add(g,'p','선언 출처 '+p.follow.source+' · 독립 검증 전');}
  else add(g,'p','이 정확한 심층연구 버전의 후속 관측 미등록');
 }
 for(const v of r.versions){const detail=add(d,'details');add(detail,'summary',(x.matchedVersions?.includes(v.version)?'검색 일치 · ':'')+'노트 v'+v.version+' · '+labels[v.action]+' · '+v.recordedAt);add(detail,'p',v.reason);if(v.noteRef)drawAuthorNote(detail,v.noteRef,v.version);if(v.periodRef)add(detail,'p','사용자 선언 연구구간 '+v.periodRef.from+' ~ '+v.periodRef.to+' · 관측 검증 전');for(const e of v.evidence){add(detail,'p',e.id+' · '+claimTypeLabels[e.claimType??'unclassified']+' · '+(e.declaredOrigin?originLabels[e.declaredOrigin==='user-opinion'?'userOpinion':'aiAnalysis']+' · ':'')+labels[e.stance]+' · '+e.claim);if(e.economicTurningDate||e.officialRelease)add(detail,'p','경기 변곡일 '+(e.economicTurningDate??'미확인')+' · 공식 발표시각 '+(e.officialRelease?e.publishedAt:'미확인')+' · 작성자 선언');add(detail,'p','선언 출처 '+e.sourceUrl+' · 버전 '+e.sourceVersion+' · 공개 '+e.publishedAt+' · 가용 '+(e.availableAt??'미확인'));}if(v.processRef){for(const [k,stage] of Object.entries(v.processRef.packet.stages))if(stage.note)add(detail,'p',k+' · '+stage.note);for(const e of v.processRef.packet.evidence){add(detail,'p',e.id+' · '+labels[e.stance]+' · '+e.claim);add(detail,'p','선언 출처 '+e.sourceUrl+' · 버전 '+e.sourceVersion+' · 공개 '+e.publishedAt+' · 가용 '+(e.availableAt??'미확인'));}}}
 add(d,'p','현재 탭 로컬 기록 · 당시 정보, 독립 출처, 거래일, 인과 및 모델 활용 미검증');
 d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
function renderLinkedPriorEvents(limit=25,domainLimit=25,laterLimit=25){
 closePriorEventDialog();
 const root=$('nbPriorEventItems'),status=$('nbPriorEventStatus');root.replaceChildren();
 const records=view?.records??[],options={consent:$('nbConsent').checked&&!!view};
 const result=notebookLinkedPriorEvents(records,event,options),related=notebookRelatedPriorEvents(records,event,options),later=notebookLinkedLaterEvents(records,event,options);
 if(['unconnected','event-not-selected','no-exact-record'].includes(result.status)){status.textContent=({'unconnected':'로컬 연구노트 이용 동의 및 기록 연결 필요','event-not-selected':'선택 사건 없음','no-exact-record':'동일 사건의 로컬 연구노트 없음'})[result.status];return;}
 status.textContent='직접 연결된 이전 사건 '+result.items.length+'건 · 공통 위험분야 자동 조회 후보 '+related.items.length+'건 · 직접 연결된 이후 사건 '+later.items.length+'건 · 검증된 유사 사례 아님';
 if(result.items.length){
  for(const x of result.items.slice(0,limit)){
   const b=add(root,'button',x.event.date+' · '+researchIndexLabel(x.event.ticker)+' · '+x.title+' · v'+x.version+(x.sameTicker?'':' · 다른 지수'));b.type='button';b.dataset.priorResearch=x.researchId;b.onclick=()=>showPriorEventDialog(x.researchId);
  }
  if(result.items.length>limit){const b=add(root,'button','직접 연결 25건 더 보기 ('+limit+' / '+result.items.length+')');b.type='button';b.onclick=()=>renderLinkedPriorEvents(limit+25,domainLimit,laterLimit);}
 }
 if(related.items.length){
  const group=add(root,'section');add(group,'h5','공통 위험분야 자동 조회 후보 (미연결)');
  for(const x of related.items.slice(0,domainLimit)){
   const b=add(group,'button',x.event.date+' · '+researchIndexLabel(x.event.ticker)+' · '+x.title+' · '+x.sharedDomains.join(', '));b.type='button';b.dataset.priorCandidate=x.researchId;b.onclick=()=>showPriorEventDialog(x.researchId,'domain');
  }
  if(related.items.length>domainLimit){const b=add(group,'button','후보 25건 더 보기 ('+domainLimit+' / '+related.items.length+')');b.type='button';b.onclick=()=>renderLinkedPriorEvents(limit,domainLimit+25,laterLimit);}
 }else if(related.status==='no-evidence-domains')add(root,'p','자동 조회: 현재 연구의 선언 근거·의견·심층연구 위험분야 없음');
 if(later.items.length){
  const group=add(root,'section');add(group,'h5','직접 연결된 이후 사건 (사후 조회 · 사전 근거 아님)');
  for(const x of later.items.slice(0,laterLimit)){
   const b=add(group,'button',x.event.date+' · '+researchIndexLabel(x.event.ticker)+' · '+x.title+' · v'+x.version+(x.sameTicker?'':' · 다른 지수'));b.type='button';b.dataset.laterResearch=x.researchId;b.onclick=()=>showPriorEventDialog(x.researchId,'later');
  }
  if(later.items.length>laterLimit){const b=add(group,'button','이후 연결 25건 더 보기 ('+laterLimit+' / '+later.items.length+')');b.type='button';b.onclick=()=>renderLinkedPriorEvents(limit,domainLimit,laterLimit+25);}
 }
}
const originLabels={userOpinion:'사용자 의견 선언',aiAnalysis:'AI 분석 선언',undeclared:'작성 주체 미선언'};
function renderPriorRecall(limit=25){
 const root=$('nbPriorRecallItems'),status=$('nbPriorRecallStatus');root.replaceChildren();
 const r=notebookPriorRecall(view?.records??[],event,{consent:$('nbConsent').checked&&!!view});
 if(r.status!=='matched'){status.textContent=({'unconnected':'로컬 연구노트 이용 동의 및 기록 연결 필요','event-not-selected':'선택 사건 없음','no-exact-record':'동일 사건의 로컬 연구노트 없음','no-prior-records':'관련 이전 기록 없음'})[r.status];return;}
 status.textContent='과거 연구기록 '+r.records.length+'건 · 사용자 의견 선언 '+r.counts.userOpinion+'건 · AI 분석 선언 '+r.counts.aiAnalysis+'건 · 작성 주체 미선언 '+r.counts.undeclared+'건 · 당시 정보 및 작성 주체 미검증';
 for(const x of r.items.slice(0,limit)){
  const d=add(root,'details');d.dataset.priorRecallCategory=x.category;d.dataset.priorRecallEvidence=x.researchId+'|'+x.evidenceId;
  add(d,'summary',x.event.date+' · '+x.title+' · '+originLabels[x.category]+' · v'+x.notebookVersion);
  add(d,'p',researchIndexLabel(x.event.ticker)+' · '+x.researchId+' · '+(x.relation==='direct'?'직접 연결':'미연결 공통분야 후보')+' · '+claimTypeLabels[x.claimType]+' · '+labels[x.stance]);
  add(d,'p',x.claim);add(d,'p','선언 출처 '+x.sourceUrl+' · 버전 '+x.sourceVersion+' · 공개 '+x.publishedAt+' · 가용 '+(x.availableAt??'미확인')+' · 기록 '+x.recordedAt);
 }
 if(r.items.length>limit){const b=add(root,'button','다음 25건 더 보기 ('+limit+' / '+r.items.length+')');b.type='button';b.onclick=()=>renderPriorRecall(limit+25);}
 if(!r.items.length)add(root,'p','저장된 직접 근거 없음 · 의견 및 심층연구는 연결 연구 팝업에서 확인');
}
function renderPriorArchive(limit=25){
 const root=$('nbArchiveItems'),status=$('nbArchiveStatus'),query=$('nbArchiveQuery');root.replaceChildren();
 const consent=$('nbConsent').checked&&!!view;
 query.disabled=!consent||!event;if(query.disabled)query.value='';
 const r=notebookSearchPriorArchive(view?.records??[],event,{consent,query:query.value});
 if(['unconnected','event-not-selected'].includes(r.status)){status.textContent=r.status==='unconnected'?'로컬 연구노트 이용 동의 및 기록 연결 필요':'선택 사건 없음';return;}
 status.textContent='이전 로컬 연구기록 '+r.priorCount+'건 중 검색 결과 '+r.items.length+'건 · 동일 지수 '+r.sameTickerCount+'건 · 다른 지수 '+r.otherTickerCount+'건 · 관련성 미판정 · 작성자 의견과 심층연구 내용 포함';
 for(const x of r.items.slice(0,limit)){
  const b=add(root,'button',x.event.date+' · '+researchIndexLabel(x.event.ticker)+' · '+x.title+' · v'+x.version+(x.matchedVersions.length?' · 검색 일치 '+x.matchedVersions.length+'개 버전':''));b.type='button';b.dataset.archivePrior=x.researchId;b.onclick=()=>showPriorEventDialog(x.researchId,'archive');
 }
 if(r.items.length>limit){const b=add(root,'button','다음 25건 더 보기 ('+limit+' / '+r.items.length+')');b.type='button';b.onclick=()=>renderPriorArchive(limit+25);}
}
$('nbArchiveQuery').oninput=()=>{closePriorEventDialog();renderPriorArchive();};
function renderOppositeOutcomes(limit=25){
 const root=$('nbOppositeOutcomeItems'),status=$('nbOppositeOutcomeStatus');root.replaceChildren();
 const r=notebookOppositePriorOutcomes(view?.records??[],event,{consent:$('nbConsent').checked&&!!view});
 const messages={'unconnected':'로컬 연구노트 이용 동의 및 기록 연결 필요','event-not-selected':'선택 사건 없음','no-exact-record':'동일 사건 연구노트 없음','no-current-outcome':'현재 연구의 최신 심층연구 버전 후속 관측 미등록'};
 if(messages[r.status]){status.textContent=messages[r.status];return;}
 status.textContent='이전 동일 지수 연구 '+r.priorRecords+'건 · 비교 가능 '+r.comparableRecords+'건 · 반대 종점 방향 '+r.items.length+'개 구간 · 중첩 반대 구간 제외 '+r.overlapOppositePairs+'개 · 비교 관측 없음 '+r.missingFollowup+'건 · 출처·독립성 미검증';
 for(const x of r.items.slice(0,limit)){const d=add(root,'details');d.dataset.oppositeOutcome=x.researchId+'|'+x.sessions;add(d,'summary',x.event.date+' · '+x.title+' · '+x.sessions+'관측점 · 과거 '+x.prior.returnPct.toFixed(2)+'% / 현재 '+x.current.returnPct.toFixed(2)+'%');
  for(const [label,o] of [['과거',x.prior],['현재',x.current]])add(d,'p',label+' · 구간 종료 '+o.endDate+' · 수익률 '+o.returnPct.toFixed(2)+'% · 최대낙폭 '+o.maxDrawdownPct.toFixed(2)+'% · 심층연구 노트 v'+o.processNotebookVersion+' · 후속 노트 v'+o.followNotebookVersion+' · 기록 '+o.recordedAt+' · 선언 출처 '+o.source);
  add(d,'p',(x.sameDeclaredSource?'선언 출처 동일':'선언 출처 문구 상이')+' · 독립성, 거래일, 당시 가용성, 인과관계 및 예측효과 미검증');
 }
 if(r.items.length>limit){const b=add(root,'button','다음 25개 구간 더 보기');b.type='button';b.onclick=()=>renderOppositeOutcomes(limit+25);}
}
function renderEventReviewItems(limit=25){
 renderNotebookReferences($('nbReferenceRecallStatus'),$('nbReferenceRecallRows'),notebookReferenceRecall(view?.records??[],event,{consent:$('nbConsent').checked&&!!view,includeSelectedEvidence:false}));
 renderLinkedEventReview();renderOpposedClaims();renderOppositeOutcomes();renderLinkedPriorEvents();renderPriorRecall();renderPriorArchive();
 const root=$('nbEventReviewItems'),status=$('nbEventReviewStatus');root.replaceChildren();
 if(!event){status.textContent='선택 사건 없음';return;}
 if(!$('nbConsent').checked||!view){status.textContent='로컬 연구노트 이용 동의 및 기록 연결 필요';return;}
 const r=notebookEventReviewItems(view.records,event,{consent:true});
 if(r.status==='no-exact-record'){status.textContent='동일 사건의 로컬 연구노트 없음 · 같은 날짜의 다른 후보는 제외';return;}
 const q=r.counts;
 status.textContent='연구 '+r.researchId+' · '+labels[r.recordStatus]+' · 미검증 가설 '+q.hypotheses+'건 / 반대 근거 '+q.counterEvidence+'건 / 양쪽 해당 '+q.both+'건 / 중복 없는 입력 '+q.unique+'건 · 독립 검증 0건';
 if(!q.unique){add(root,'p','이 연구노트에 직접 등록된 해당 주장 또는 반대 근거 없음');return;}
 if(r.hypotheses.length){
  if(r.hypotheses.length>1)renderAlternatives(root);
  const panel=add(root,'details');panel.dataset.hypothesisComparison='local';
  add(panel,'summary','원인 가설별 지지·반대 비교 '+r.hypotheses.length+'건');
  add(panel,'p','같은 분야와 문구만 묶었습니다. 건수는 입력 수입니다. 출처 독립성과 인과관계는 미확인입니다.');
  const list=add(panel,'section');
  let shown=0;
  const more=add(panel,'button','가설 25건 더 보기');more.type='button';
  function next(){
   for(const g of r.hypotheses.slice(shown,shown+25)){
    const d=add(list,'details');d.style.overflowWrap='anywhere';
    add(d,'summary',g.domainId+' · '+g.claim);
    add(d,'p','전체 지지 '+g.support+' · 반대 '+g.counter+' · 출처 주소 '+g.urlCount+'개');
    add(d,'p','가설 최초 등록 v'+g.firstVersion+'까지 지지 '+g.initialSupport+' · 반대 '+g.initialCounter+' · 사후 연구 기록');
    for(const e of g.entries)add(d,'p','노트 v'+e.version+' · '+e.id+' · '+labels[e.stance]+' · 출처 판본 '+e.sourceVersion+' · '+({prior:'사건 전 가용 선언',later:'사건 당일 이후 가용',unknown:'가용 시점 미확인'})[e.sourceTiming]);
   }
   shown+=25;more.hidden=shown>=r.hypotheses.length;
  }
  more.onclick=next;next();
 }
 const timeLabels={'unknown':'가용시점 미확인','declared-before-event':'사건일 전 가용 선언','declared-event-or-later':'사건 당일 이후 가용 선언'};
 for(const x of r.items.slice(0,limit)){
  const d=add(root,'details');d.dataset.eventReviewEvidence=x.evidenceId;
  add(d,'summary','v'+x.notebookVersion+' · '+x.evidenceId+' · '+claimTypeLabels[x.claimType]+' · '+labels[x.stance]+(x.hypothesis&&x.counterEvidence?' · 가설 및 반대 근거':''));
  add(d,'p',x.claim);
  showClaimChronology(d,x);
  add(d,'p',x.domainId+' · '+timeLabels[x.timing]+' · 공개 '+x.publishedAt+' · 가용 '+(x.availableAt??'미확인')+' · 기록 '+x.recordedAt);
  add(d,'p','선언 출처 '+x.sourceUrl+' · 버전 '+x.sourceVersion+' · 실제 진위 및 당시 확보 미검증');
 }
 if(q.unique>limit){const button=add(root,'button','다음 25건 더 보기 ('+Math.min(limit,q.unique)+' / '+q.unique+')');button.type='button';button.onclick=()=>renderEventReviewItems(limit+25);}
}
function renderEventProgress(result){
 const root=$('nbProgressRows'),status=$('nbProgressStatus'),complete=$('nbProgressComplete'),reopen=$('nbProgressReopen');root.replaceChildren();complete.disabled=true;reopen.disabled=true;
 const r=result.progress;if(!r){status.textContent=result.status==='consent-required'?'로컬 연구노트 동의 및 연결 필요':result.status==='event-required'?'탐색에서 사건 선택 필요':'선택 사건 연구기록 없음';return;}
 status.textContent=r.researchEventNumber+' · '+labels[r.status]+' · v'+r.version+' · 완료 선언 '+r.completionVersions.length+'회 / 재개 '+r.reopenVersions.length+'회 · 실제 검증 완료 아님';
 const list=[['사건 연구대상','정확한 선택 후보 / 독립 사건 인증 전'],['시장자료','연결 입력 종가 '+r.observationCount+'개 / 실제 출처·달력 미검증'],['16개 위험분야','선언 출처 근거 '+r.declaredEvidenceDomains+'/'+r.domainTotal+'개 / 작성자 의견 연결 '+r.declaredNoteDomains+'/'+r.domainTotal+'개 (중복 합산 안 함)'],['사용자·AI 연구','작성자 의견 '+r.authorNoteCount+'건 / AI 등록 '+r.aiNoteCount+'건 / 참고자료 '+r.referenceCount+'건 · 공동 게시 없음'],['가설·반대 근거','가설 '+r.hypothesisCount+'건 / 반대 주장 '+r.counterClaimCount+'건 / 출처 선언 반대 근거 '+r.counterSourceCount+'건 · 독립 검증 0건'],['심층연구·결론','심층연구 '+(r.linkedProcess===null?'미연결':'v'+r.linkedProcess+' · 선언 단계 '+r.declaredStageCount+'개')+' / 연구 결론 '+r.conclusionCount+'건 (작성자 선언)'],['전망 활용','미승인 · 모델 반영 없음']];
 for(const [label,value] of list){const p=add(root,'p',label+' — '+value);p.dataset.notebookProgressStage=label;}
 if(r.completionVersions.length||r.reopenVersions.length)add(root,'p','완료 선언 버전: '+(r.completionVersions.map(v=>'v'+v).join(', ')||'없음')+' / 재개 버전: '+(r.reopenVersions.map(v=>'v'+v).join(', ')||'없음'));
 complete.disabled=!r.canPrepareCompletion;reopen.disabled=!r.canPrepareReopen;
}
function prepareProgressAction(action){
 if(manualDraftPending()){$('nbStatus').textContent='진행 변경 보류: 기존 초안을 먼저 처리하세요.';return;}
 const r=view?.records.find(x=>event&&['id','ticker','date'].every(k=>x.event[k]===event[k]));
 if(!$('nbConsent').checked||!r||(action==='complete'?(r.status!=='active'||!r.evidence.length):action==='reopen'?r.status!=='completed':true))return;
 selRecord(r.id);$('nbAction').value=action;syncDraftScope();$('nbStatus').textContent=action==='complete'?'완료 선언 준비 · 이유 작성 후 직접 추가 (검증 승인 아님)':'연구 재개 준비 · 새 출처 근거와 이유 입력 후 직접 추가 (기존 버전 유지)';$('nbReason').focus();
}
$('nbProgressComplete').onclick=()=>prepareProgressAction('complete');$('nbProgressReopen').onclick=()=>prepareProgressAction('reopen');
function renderAuthorTimeline(limit=25){
 const root=$('nbTimelineRows'),status=$('nbTimelineStatus');root.replaceChildren();
 const result=notebookEventTimeline(view?.records??[],event,observations?.timeline,{consent:$('nbConsent').checked&&!!view,allObservations:$('nbTimelineAll').checked});
 renderEventProgress(result);
 const state={'consent-required':'연구노트 이용 동의 및 연결 필요','event-required':'탐색에서 사건 선택 필요','no-record':'선택 사건의 동일 로컬 기록 없음'};
 if(state[result.status]){status.textContent=state[result.status];return;}
 status.textContent=result.eventResearchNumber+' · 입력 시장 관측 '+result.observationCount+'개 / 작성자 의견 '+result.authorNoteCount+'건 / 출처 선언 근거 '+result.evidenceCount+'건 · '+(result.source?'입력 출처 '+result.source:'시장 관측 미연결')+' · 날짜·출처·가용성 독립 검증 전';
 for(const x of result.items.slice(0,limit)){
  const box=add(root,'section');box.dataset.notebookTimelineDate=x.date;add(box,'h4',x.date+(x.eventDay?' · 선택 사건일':''));
  const p=add(box,'p',x.close===null?'해당 날짜 연결 종가 없음 (대체하지 않음)':'입력 종가 '+x.close.toLocaleString('ko-KR',{maximumFractionDigits:6})+' · 사건 기준 '+(x.observationOffset>0?'+':'')+x.observationOffset+' 관측점');p.dataset.timelineMarket=x.close===null?'missing':'observed';
  for(const n of x.notes){const q=add(box,'div');q.dataset.timelineAnnotation=n.kind;drawAuthorNote(q,n,n.version);add(q,'p',(n.dateBasis==='declared-related-date'?'작성자 선언 관련일 (실제 발생·관측일 인증 아님)':'사건일 연결 · 별도 관련일 미선언')+' · 기록시각 '+n.recordedAt+' (선언)');}
  for(const e of x.evidence){const q=add(box,'div');q.dataset.timelineSourceEvidence=e.id;add(q,'p','v'+e.version+' · '+riskLabel(e.domainId)+' · '+labels[e.stance]+' · '+e.claim);add(q,'p','사건일 연결 · 선언 공개 '+e.publishedAt+' / 가용 '+(e.availableAt??'미확인')+' / 기록 '+e.recordedAt+' · '+e.sourceUrl+' · '+e.sourceVersion+' · 출처 미검증');}
 }
 if(result.items.length>limit){const button=add(root,'button','다음 25개 날짜 더 보기 ('+limit+' / '+result.items.length+')');button.type='button';button.onclick=()=>renderAuthorTimeline(limit+25);}
}
$('nbTimelineAll').onchange=()=>renderAuthorTimeline();
function refresh(){
 clearContribution();
 view=reviewNotebook(packet,opts());const old=$('nbRecord').value,sel=$('nbRecord');sel.replaceChildren();option(sel,'','연구 선택');for(const r of view.records)option(sel,r.id,r.id+' · '+r.event.date+' · '+labels[r.status]+' · '+researchIndexLabel(r.event.ticker)+' · '+r.event.id);if(view.records.some(r=>r.id===old))sel.value=old;
 $('nbSummary').textContent='연구 '+view.records.length+'건 · 연구 중 '+view.records.filter(r=>r.status==='active').length+'건 · 완료 선언 '+view.records.filter(r=>r.status==='completed').length+'건 · 변경 '+packet.entries.length+'개';
 mountNumberRegister($('nbSummary'),packet,opts(),id=>{
  if(manualDraftPending()){$('nbStatus').textContent='작성 중인 초안을 먼저 처리하세요.';return;}
  selRecord(id);$('nbRecord').focus();
 },()=>$('nbConsent').checked);
 $('nbExport').disabled=!packet.entries.length;showRecord();syncDraftScope();renderEventReviewItems();renderAuthorTimeline();emitSummaryChange();
}
function drawEventSources(parent,r){
 const current=currentEventSource(r),sources=eventSources(r);
 if(!sources.length)return;
 const box=add(parent,'section');box.dataset.eventSources=r.id;
 add(box,'h4','실제 발표와 연구기록 연결');
 add(box,'p','사건일과 같은 날짜의 발표입니다. 원문을 직접 선택하세요. 가격 변동의 원인이나 원문 진위는 판정하지 않습니다.');
 const status=add(box,'p',current?'연결 중 · '+current.date+' · '+current.label+' · '+current.sourceId:'연결된 발표 없음');
 status.dataset.linkedSource=current?.sourceId??'';
 if(current){
  const others=view.records.filter(x=>x.id!==r.id&&x.event.date===current.date&&currentEventSource(x)?.sourceUrl===current.sourceUrl);
  for(const other of others){
   const b=add(box,'button','같은 원문 연구 열기 · '+researchIndexLabel(other.event.ticker)+' · '+other.id);
   b.type='button';b.onclick=()=>{
    if(!b.isConnected||!$('nbConsent').checked)return;
    if(manualDraftPending()){$('nbStatus').textContent='작성 중인 초안을 먼저 처리하세요.';return;}
    selRecord(other.id);
   };
  }
 }
 for(const s of current?[current]:sources){
  const d=add(box,'details');
  add(d,'summary',s.label+' · '+s.date+' · '+s.sourceId);
  add(d,'p',s.sourceUrl);
  add(d,'p',s.publishedAt?'공개 시각 · '+s.publishedAt:'발표일만 확인 · 시각 미확인');
  if(s.sourceVersion)add(d,'p','입력 판본 · '+s.sourceVersion+' · 원문 검증 전');
  if(r.status!=='active')continue;
  const button=add(d,'button',current?'이 연결 해제':'이 발표 연결');
  button.type='button';button.dataset.eventSource=s.sourceId;
  button.onclick=()=>{
   try{
    if(!button.isConnected||$('nbRecord').value!==r.id||!$('nbConsent').checked)return;
    if(manualDraftPending())throw Error('작성 중인 연구노트 변경을 먼저 처리하세요.');
    const recordedAt=new Date().toISOString();
    const next=changeNotebookEventSource(packet,{...editorFields(),researchId:r.id,event:r.event,
     version:r.versions.length,sourceId:s.sourceId,operation:current?'unlink':'link',recordedAt},
     {consent:true,asOf:recordedAt});
    if(new Blob([JSON.stringify(next,null,2)]).size>4000000)throw Error('4MB 로컬 백업 한도 초과');
    packet=next;++epoch;$('nbEditorLabel').value='';refresh();
    $('nbStatus').textContent='발표 연결 이력 추가 · 계속 보관하려면 연구노트를 내보내세요.';
    const updated=$('nbOutput').querySelector('[data-linked-source]');
    if(updated){updated.tabIndex=-1;updated.focus();}
   }catch(e){$('nbStatus').textContent=e.message;}
  };
 }
 if(r.status!=='active')add(box,'p','완료된 기록은 연구 재개 후에 연결을 변경할 수 있습니다.');
}
function showRecord(){
 const r=view?.records.find(x=>x.id===$('nbRecord').value),root=$('nbOutput');root.replaceChildren();$('nbDiff').replaceChildren();const related=$('nbRelated');related.replaceChildren();option(related,'','연결 없음');for(const x of view?.records??[])if(x.id!==r?.id&&!r?.relatedIds.includes(x.id))option(related,x.id,x.id+' · '+x.event.date);
 for(const id of ['nbFrom','nbTo']){$(id).replaceChildren();$(id).disabled=!r;for(const v of r?.versions??[])option($(id),String(v.version),'v'+v.version);}
 $('nbCompare').disabled=!r;refreshFollowup(r);if(!r)return;$('nbTo').value=String(r.versions.length);
 add(root,'h3',r.title);
 const first=r.versions[0],latest=r.versions.at(-1);
 const history=add(root,'p','최초 작성 '+first.recordedAt+' · 작성자 '+(first.editorLabel??'미기록')+' · 마지막 변경 '+latest.recordedAt+' · 변경자 '+(latest.editorLabel??'미기록')+' · 직접 입력 별칭 및 기기 시각 미검증');
 history.dataset.notebookEditors=r.id;
 history.style.overflowWrap='anywhere';
 const number=add(root,'p','사건 연구번호 (로컬): '+r.eventResearchNumber);number.dataset.notebookResearchNumber=r.eventResearchNumber;add(root,'p','작성자 의견 '+notebookAuthorNotes(r).length+'건 · 출처 근거 및 독립 검증과 별도');add(root,'p',r.id+' · '+researchIndexLabel(r.event.ticker)+' · '+r.event.date+' · '+labels[r.status]+' · v'+r.versions.length+' · 근거 '+r.evidence.length+'건');
 const identity=add(root,'section');identity.dataset.recordEventId=r.event.id;identity.style.overflowWrap='anywhere';
 add(identity,'p','기록에 연결된 사건일 '+r.event.date+' · '+researchIndexLabel(r.event.ticker)+' · 후보 ID '+r.event.id);
 drawEventSources(identity,r);
 renderLinkedSepFollowup(identity,r,{consent:$('nbConsent').checked,asOf:opts().asOf,onRecord:review=>{
  try{
   if(!$('nbConsent').checked||$('nbRecord').value!==r.id||manualDraftPending())throw Error('현재 연구 및 작성 중 초안을 확인하세요.');
   const now=opts(),fresh=view.records.find(x=>x.id===r.id),current=reviewLinkedOfficialSep(fresh,now);
   if(fresh.versions.length!==r.versions.length||!canRecordSepEventReview(fresh,current)||sepEventReviewNote(current)!==sepEventReviewNote(review))throw Error('최신 연결 판본을 다시 확인하세요.');
   const next=appendNotebook(packet,{researchId:fresh.id,version:fresh.versions.length+1,action:'annotate',recordedAt:now.asOf,event:null,title:null,reason:'공식 SEP 추가 발표본의 자동 사후 분석을 별도 판본으로 보존',evidence:[],relatedId:null,noteRef:{kind:'analysis-opinion',text:sepEventReviewNote(current),domainId:'R02'}},now);
   if(new Blob([JSON.stringify(next,null,2)]).size>4000000)throw Error('4MB 로컬 백업 한도 초과');
   packet=next;++epoch;refresh();$('nbStatus').textContent='별도 사후 분석 판본 추가 · 기존 판본과 연구 완료 상태 유지 · 내보내기/본인 저장은 직접 선택';
  }catch(e){$('nbStatus').textContent=e.message;}
 }});
 const peers=notebookExistingEvent(view.records,r.event).nearby;
 if(peers.length){
  const panel=add(identity,'details');
  add(panel,'summary','같은 지수·날짜의 다른 사건 후보 '+peers.length+'건');
  add(panel,'p','날짜가 같아도 기록은 합치지 않습니다. 현재 기록의 후보 ID를 확인하세요.');
  for(const peer of peers)add(panel,'p',peer.eventId+' · 연구 '+peer.id+' · '+peer.title+' · v'+peer.version);
 }
 const claimTypes=summarizeNotebookClaimTypes(r),summary=add(root,'p',Object.entries(claimTypes.counts).map(([k,v])=>claimTypeLabels[k]+' '+v+'건').join(' · ')+' · 독립 검증 사실/결과 0건');summary.dataset.notebookClaimSummary='true';
 const periods=notebookResearchPeriods(r),manualPeriod=periods.manual;if(manualPeriod)add(root,'p','사용자 지정 연구기간: '+manualPeriod.from+' ~ '+manualPeriod.to+' · 사건일 '+manualPeriod.date+' · 기록 식별자 기준, 관측자료 미인증');else if(periods.latest){const para=add(root,'p','사용자 선언 연구구간: '+periods.latest.from+' ~ '+periods.latest.to+' · 사건일 '+r.event.date+' · 노트 v'+periods.latest.version+' · 관측 검증 전');para.dataset.notebookResearchPeriod='true';}
 const dates=notebookEventDates(r),dateBox=add(root,'section');dateBox.dataset.notebookEventDates='true';dateBox.className='claim';add(dateBox,'h4','시장 변곡일 · 경기 변곡일 · 공식 발표일');
 add(dateBox,'p','시장 변곡일 (연구 사건 기준) '+dates.marketEventDate+' · 경기 변곡·공식 발표·거래일 독립 검증 전');
 if(!dates.items.length)add(dateBox,'p','경기 변곡일·공식 발표시각 선언 미연결');
 for(const x of dates.items){const line=add(dateBox,'p',x.evidenceId+' · 경기 변곡일 '+(x.economicTurningDate??'미확인')+' · 공식 발표시각 '+(x.declaredOfficialReleaseAt??'미확인')+' · 일반 공개시각 '+x.declaredPublishedAt+' · 가용시각 '+(x.availableAt??'미확인')+' · 작성자 선언');line.dataset.notebookEventDateEvidence=x.evidenceId;
  const gap=n=>n===null?'미확인':n===0?'같은 날':(n>0?'+':'')+n+'일';
  const g=x.gaps;
  add(dateBox,'p','UTC 달력일 차이 · 경기→시장 '+gap(g.economicToMarket)+' · 경기→공식 발표 '+gap(g.economicToOfficial)+' · 공식 발표→가용 '+gap(g.officialToAvailable));
  add(dateBox,'p','시장 변곡일 대비 공식 발표 '+gap(g.marketToOfficial)+' · 자료 가용 '+gap(g.marketToAvailable)+' · 같은 날의 장중 선후 미확인');
 }
 drawLineage(root,reviewNotebookLineage(packet,{...opts(),researchId:r.id}));
 for(const id of r.relatedIds){const b=add(root,'button','관련 연구 열기: '+id);b.type='button';b.onclick=()=>{selRecord(id);};}
 for(const v of r.versions){const d=add(root,'details');add(d,'summary','v'+v.version+' · '+labels[v.action]+' · '+v.recordedAt);add(d,'p','기록 작성자 '+(v.editorLabel??'미기록')+' · 별칭 미인증');add(d,'p',v.reason);if(v.noteRef)drawAuthorNote(d,v.noteRef,v.version);if(v.periodRef)add(d,'p','사용자 선언 연구구간 '+v.periodRef.from+' ~ '+v.periodRef.to+' · 관측 검증 전');if(v.relatedId)add(d,'p','연결: '+v.relatedId);if(v.followRef){const f=reviewNotebookFollowup(r,v.followRef,{consent:true,asOf:v.recordedAt});drawFollowup(d,f);}if(v.processRef){const p=v.processRef;add(d,'p','심층연구 기록 v'+p.version+' · 입력 '+p.asOf+' · 근거 '+p.packet.evidence.length+'건 · 독립 검증 전');for(const [stage,s] of Object.entries(p.packet.stages))if(s.note)add(d,'p',stage+' · '+s.note);for(const e of p.packet.evidence){add(d,'p',e.id+' · '+labels[e.stance]+' · '+e.claim);add(d,'p','관측 '+e.observedDate+' · 공개 '+e.publishedAt+' · 가용 '+(e.availableAt??'미확인')+' · 버전 '+e.sourceVersion);const a=add(d,'a','심층연구 선언 출처');a.href=e.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}for(const e of v.evidence){const type=e.claimType??'unclassified';const claim=add(d,'p',e.id+' · '+e.domainId+' · '+claimTypeLabels[type]+' (선언·미검증) · '+labels[e.stance]+' · '+e.claim);claim.dataset.notebookClaimType=type;if(e.economicTurningDate||e.officialRelease)add(d,'p','경기 변곡일 '+(e.economicTurningDate??'미확인')+' · 공식 발표시각 '+(e.officialRelease?e.publishedAt:'미확인')+' · 작성자 선언');add(d,'p','공개 '+e.publishedAt+' · 가용 '+(e.availableAt??'미확인')+' · 버전 '+e.sourceVersion);const a=add(d,'a','사용자 선언 출처');a.href=e.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}
}
function selRecord(id){$('nbRecord').value=id;showRecord();syncDraftScope();}
function reset(){$('nbRegister')?.remove();++epoch;packet=emptyNotebook();view=null;$('nbFile').value='';$('nbConsent').checked=false;$('nbFile').disabled=true;$('nbForm').disabled=true;$('nbExport').disabled=true;$('nbRecord').replaceChildren();$('nbSummary').textContent='로컬 연구기록 미연결';$('nbStatus').textContent='자료 이용조건 확인 필요';$('nbOutput').replaceChildren();$('nbDiff').replaceChildren();$('nbCompare').disabled=true;for(const id of ['nbFrom','nbTo']){$(id).replaceChildren();$(id).disabled=true;}wipeDraft();clearManualCollection();refreshFollowup(null);clearContribution();$('nbTimelineAll').checked=false;renderAuthorTimeline();renderEventReviewItems();emitSummaryChange();}
export function setNotebookEvent(e,input=null){$('nbArchiveQuery').value='';const previous=eventKey(event);event=e?{id:e.id,ticker:e.ticker,date:e.date}:null;if(previous!==eventKey(event))clearManualCollection();observations=event&&input?input:null;const current=$('nbEvent');
 // Keep the stable research identity separate from its localized caption.
 if(event)Object.assign(current.dataset,{ticker:event.ticker,eventDate:event.date,eventId:event.id});
 else for(const key of ['ticker','eventDate','eventId'])delete current.dataset[key];
 current.textContent=event?researchIndexLabel(event.ticker)+' · '+event.date+' · '+event.id:'탐색 탭에서 사건을 먼저 선택하세요.';$('nbEventNumber').textContent=event?'사건 연구번호 (로컬): '+notebookEventResearchNumber(event):'';refreshFollowup(view?.records.find(x=>x.id===$('nbRecord').value));syncDraftScope();$('nbTimelineAll').checked=false;renderAuthorTimeline();renderEventReviewItems();}
function followRef(r){const p=r?.versions.filter(v=>v.processRef).at(-1);if(!p||!observations||!event||!['id','ticker','date'].every(k=>event[k]===r.event[k]))return null;return {processNotebookVersion:p.version,through:observations.through,source:observations.source,rows:observations.rows};}
// Identical brief wording in both live event detail and saved notebook replay.
export function eventCloseRecoveryText(path){
 const q=path?.eventCloseRecovery;if(!q)return '사건일 종가 회복 미확보';
 if(q.status==='no-threshold-decline')return '−3% 하락 없음';
 if(q.status==='not-recovered')return '사건일 종가 미회복';
 return '최초 회복 '+q.firstRecoveryIndex+'관측일 후 · '+(q.status==='recovered-at-end'?'종료 시 회복':'종료 시 다시 하회');
}
function drawFollowup(root,f){add(root,'p','심층연구 연결 노트 v'+f.processNotebookVersion+' (심층연구 v'+f.processVersion+') · 입력 '+f.processAsOf+' · 관측 기준일 '+f.through+' · 마지막 관측 '+f.lastObservation);add(root,'p','선언 출처: '+f.source+' · 사건 이후 '+f.observedCount+'개 관측 · 거래일/출처 독립 검증 전 · 예측 적중률 아님');add(root,'p','경로 분류 '+f.classificationRule.version+' · ±'+f.classificationRule.thresholdPct+'% 임시 연구 기준 · −3% 하락 후 사건일 종가 이상 도달 여부 별도 표시 (사건 이전 고점 회복 아님) · 종가 경로 설명이며 예측 신호 아님');const direction={up:'상승','down':'하락','within-band':'±3% 범위'};const types={'lower-low-after-rebound':'반등 후 저점 재이탈','rebound-retreat':'반등 후 재하락','rebound-observed':'반등 관측','up-side-only':'사건일 이상 상승 경로','down-side-only':'사건일 이하 하락 경로','within-band':'±3% 내 등락','mixed':'혼조 경로'};const t=add(root,'table'),head=add(t,'thead'),hr=add(head,'tr');for(const s of ['관측일','날짜','수익률','최대낙폭','종료 방향','관측 경로'])add(hr,'th',s);const b=add(t,'tbody');for(const x of f.outcomes){const tr=add(b,'tr');for(const s of [x.sessions+'일',x.date??'미확보',x.returnPct===null?'미확보':x.returnPct.toFixed(2)+'%',x.maxDrawdownPct===null?'미확보':x.maxDrawdownPct.toFixed(2)+'%',x.path?direction[x.path.direction]:'미확보',x.path?types[x.path.pathType]+' · '+eventCloseRecoveryText(x.path):'미확보'])add(tr,'td',s);tr.dataset.eventCloseRecovery=x.path?.eventCloseRecovery.status??'unclassified';}}
function refreshFollowup(r){
 const root=$('nbFollowOutput'),keep=$('nbFollowKeep'),status=$('nbFollowStatus');
 root.replaceChildren();keep.disabled=true;
 status.textContent='동일 사건의 연구 중 노트 및 연결된 심층연구·관측자료 필요';
 if(!$('nbConsent').checked||r?.status!=='active')return;
 const ref=followRef(r);if(!ref)return;
 try{
  const {review,extension,completed,next}=followupProgress(r,ref,opts());
  const labels={new:'최초 후속 관측 기록 후보',extension:'새 관측 '+extension.newObservations+'개 추가 후보',unchanged:'이미 기록된 관측 · 신규 관측 없음',conflict:'기존 관측 또는 출처·기준일 불일치 · 원본 검토 필요'};
  const p=add(root,'p',labels[extension.status]+' · 이전 '+extension.previousCount+' / 현재 '+extension.currentCount+'개 관측'+(extension.previousNotebookVersion===null?'':' · 이전 관측 노트 v'+extension.previousNotebookVersion));
  p.dataset.followupExtension=extension.status;
  if(!review){status.textContent=labels.conflict+' · 비교와 기록 추가 보류';return;}
  const progress=add(root,'div','');progress.dataset.followProgress=extension.status;
  add(progress,'p',completed.length?'새로 완료한 구간 · '+completed.map(x=>x.sessions+'회 ('+x.date+')').join(' · '):'새로 완료한 구간 없음');
  add(progress,'p',next?'다음 '+next.sessions+'회 구간까지 종가 '+next.remaining+'개 필요':'60회까지 모든 구간 관측 완료');
  add(progress,'p','입력 종가 기준입니다. 실제 거래일 연속성은 미검증입니다.');
  drawFollowup(root,review);
  keep.disabled=!['new','extension'].includes(extension.status);
  status.textContent=keep.disabled?labels[extension.status]+' · 기록 추가 보류':'현재 입력의 후속 관측 미리보기 · 직접 기록 추가 필요';
 }catch(e){root.replaceChildren();keep.disabled=true;status.textContent=e.message;}
}
function eventKey(e){return e?JSON.stringify([e.id,e.ticker,e.date]):null;}
function syncExistingEvent(){
 const root=$('nbExistingEvent');root.replaceChildren();if(!$('nbConsent').checked||!view||!event)return;
 const found=notebookExistingEvent(view.records,event);
 add(root,'p',found.exact.length?'동일 사건 기존 연구 '+found.exact.length+'건 · 신규 중복 등록 대신 기존 기록을 확인하세요.':'현재 연결된 노트에 동일 사건 연구 없음');
 for(const r of [...found.exact,...found.nearby]){
  const exact=r.eventId===event.id,b=add(root,'button',(exact?'동일 사건: ':'같은 지수·날짜 다른 후보: ')+r.title+' · '+labels[r.status]+' · v'+r.version+' · '+r.eventId);b.type='button';b.dataset.existingResearch=r.id;
  b.onclick=()=>{if(manualDraftPending()){$('nbStatus').textContent='기존 기록 열기 보류: 작성 중인 초안을 먼저 처리하세요.';return;}selRecord(r.id);$('nbAction').value=r.status==='completed'?'reopen':'append';syncDraftScope();$('nbStatus').textContent='기존 기록 선택 · 자동 변경 없음';};
 }
 if(found.nearby.length)add(root,'p','같은 지수·날짜의 다른 사건 후보는 실제 동일 원인이나 중복으로 확정하지 않습니다.');
}
function targetKey(){const action=$('nbAction').value,r=view?.records.find(x=>x.id===$('nbRecord').value);return JSON.stringify(action==='create'?[action,eventKey(event)]:[action,r?.id??null,r?.versions.length??null,...(action==='annotate'?[eventKey(event)]:[])]);}
function draftMismatch(){return manualDraftPending()&&draftTargetKey!==undefined&&draftTargetKey!==targetKey();}
function syncDraftScope(){draftContinuation?.refresh();showFileMatches();syncExistingEvent();const p=$('nbDraftScope'),action=$('nbAction').value,r=view?.records.find(x=>x.id===$('nbRecord').value);p.textContent=draftMismatch()?'작성 중인 초안의 사건·연구 대상·작업 또는 버전이 변경되었습니다. 원래 대상과 작업을 다시 선택하거나 초안만 지우세요. 저장 보류.':action==='create'?(event?'신규 기록 대상: '+researchIndexLabel(event.ticker)+' · '+event.date:'신규 사건 선택 필요'):r?'변경 대상: '+r.id+' · '+researchIndexLabel(r.event.ticker)+' · '+r.event.date+' · '+labels[r.status]+' · v'+r.versions.length+' · '+labels[action] :'기존 연구 선택 필요';
 const target=action==='create'?event:r?.event;
 if(target&&!draftMismatch()){
  p.style.overflowWrap='anywhere';
  p.textContent+=' · 후보 ID '+target.id;
  if(event&&eventKey(event)!==eventKey(target)){
   p.textContent+=event.ticker===target.ticker&&event.date===target.date
    ?' · 탐색에서 선택한 같은 날의 다른 후보와 구분됩니다.'
    :' · 탐색에서 선택한 사건과 기록의 사건이 다릅니다.';
  }
 }
}
function bindDraftScope(){if(!manualDraftPending())draftTargetKey=undefined;else if(draftTargetKey===undefined)draftTargetKey=targetKey();syncDraftScope();}
for(const id of ['nbId','nbTitle','nbReason','nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbEconomicTurningDate','nbPeriodFrom','nbPeriodTo','nbClaim','nbRelated','nbNoteText','nbNoteRelatedDate','nbNoteAuthor','nbReferenceUrl'])$(id).addEventListener('input',bindDraftScope);
$('nbNoteKind').addEventListener('change',bindDraftScope);$('nbNoteDomain').addEventListener('change',bindDraftScope);$('nbReferenceType').addEventListener('change',bindDraftScope);$('nbClaimType').addEventListener('change',bindDraftScope);$('nbDeclaredOrigin').addEventListener('change',bindDraftScope);$('nbOfficialRelease').addEventListener('change',bindDraftScope);$('nbAction').addEventListener('change',bindDraftScope);$('nbRelated').addEventListener('change',bindDraftScope);
$('nbAttachmentFile').onchange=async()=>{const f=$('nbAttachmentFile').files[0],n=++attachmentEpoch;attachmentDraft=null;bindDraftScope();$('nbAttachmentStatus').textContent=f?'로컬 파일 형식 확인 중':'참고파일 미선택';if(!f)return;try{if(!$('nbConsent').checked||f.size>NOTEBOOK_ATTACHMENT_MAX)throw Error('이용 동의 및 파일당 1MB 이하 필요');const bytes=new Uint8Array(await f.arrayBuffer());if(n!==attachmentEpoch||!$('nbConsent').checked)return;attachmentDraft=createNotebookAttachment(f.name,f.type,bytes);showFileMatches();}catch(e){if(n===attachmentEpoch)$('nbAttachmentStatus').textContent='파일 연결 보류: '+e.message;}};
$('nbDraftClear').onclick=()=>{wipeDraft();$('nbStatus').textContent='초안만 지움 · 기존 기록 유지';};
// Cross-device draft continuation carries exact event, operation and registered base version, and never submits.
function draftContext(action=$('nbAction').value){
 const r=view?.records.find(x=>x.id===$('nbRecord').value);
 if(!event||(action!=='create'&&(!r||eventKey(r.event)!==eventKey(event))))throw Error('동일 사건의 연구 선택 필요');
 return {event:structuredClone(event),action,recordId:action==='create'?null:r.id,recordVersion:action==='create'?null:r.versions.length};
}
const draftFields=()=>Object.fromEntries(EVENT_DRAFT_FIELDS.map(id=>[id,$(id).value]));
const draftViewToken=()=>JSON.stringify([epoch,eventKey(event),$('nbRecord').value,$('nbAction').value,draftFields(),$('nbOfficialRelease').checked,$('nbAttachmentFile').files.length]);
function snapshotDraft(){
 if(!manualDraftPending()||draftMismatch()||attachmentDraft||$('nbAttachmentFile').files.length)throw Error('초안 또는 첨부 범위 불일치');
 return validateEventDraft({context:draftContext(),fields:draftFields(),officialRelease:$('nbOfficialRelease').checked});
}
function canRestoreDraft(draft){
 try{
  if(manualDraftPending()||$('nbEditorLabel').value||attachmentDraft||!eventDraftEqual(draft.context,draftContext(draft.context.action)))return false;
  validateEventDraft(draft);
  for(const id of EVENT_DRAFT_FIELDS){
   const input=$(id),clone=input.cloneNode(true),value=draft.fields[id];
   clone.value=value;if(clone.value!==value||(input.maxLength>=0&&value.length>input.maxLength))return false;
  }
  return true;
 }catch{return false;}
}
function restoreDraft(draft){
 if(!canRestoreDraft(draft))throw Error('초안 복원 대상 변경');
 $('nbAction').value=draft.context.action;
 for(const id of EVENT_DRAFT_FIELDS)$(id).value=draft.fields[id];
 $('nbOfficialRelease').checked=draft.officialRelease;
 if($('nbEditorLabel').value)editorTarget=editorKey();
 bindDraftScope();$('nbStatus').textContent='미등록 연구 초안 복원 · 직접 검토 후 변경 추가';
}
function manualDraftPending(){return !!$('nbAttachmentFile').files.length||$('nbOfficialRelease').checked||$('nbClaimType').value!==''||$('nbDeclaredOrigin').value!==''||['nbId','nbTitle','nbReason','nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbEconomicTurningDate','nbPeriodFrom','nbPeriodTo','nbClaim','nbRelated','nbNoteKind','nbNoteText','nbNoteDomain','nbNoteRelatedDate','nbNoteAuthor','nbReferenceType','nbReferenceUrl'].some(id=>$(id).value.trim()!=='');}
$('nbFollowKeep').onclick=()=>{try{if(manualDraftPending())throw Error('작성 중인 연구노트 변경을 먼저 처리하세요.');const id=$('nbRecord').value,r=view?.records.find(x=>x.id===id),ref=followRef(r),recordedAt=new Date().toISOString();packet=attachNotebookFollowup(packet,{...editorFields(),researchId:id,event,followRef:ref,recordedAt},{consent:$('nbConsent').checked,asOf:recordedAt});$('nbEditorLabel').value='';++epoch;refresh();selRecord(id);$('nbFollowStatus').textContent='후속 관측 기록 추가 · 서버 저장 없음';}catch(e){$('nbFollowStatus').textContent='기록 보류: '+e.message;}};
function submit(){try{
 const action=$('nbAction').value,r=view?.records.find(x=>x.id===$('nbRecord').value),create=action==='create',id=create?$('nbId').value.trim():r?.id;
 const fields=['nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbEconomicTurningDate','nbClaim'],has=$('nbOfficialRelease').checked||$('nbClaimType').value!==''||$('nbDeclaredOrigin').value!==''||fields.some(k=>$(k).value.trim()!==''),evidence=has?[{id:$('nbEvidenceId').value.trim(),domainId:$('nbDomain').value,sourceUrl:$('nbUrl').value.trim(),sourceVersion:$('nbSourceVersion').value.trim(),publishedAt:$('nbPublished').value.trim(),availableAt:$('nbAvailable').value.trim()||null,claim:$('nbClaim').value.trim(),stance:$('nbStance').value,...($('nbClaimType').value?{claimType:$('nbClaimType').value}:{}),...($('nbDeclaredOrigin').value?{declaredOrigin:$('nbDeclaredOrigin').value}:{}),...($('nbEconomicTurningDate').value?{economicTurningDate:$('nbEconomicTurningDate').value}:{}),...($('nbOfficialRelease').checked?{officialRelease:true}:{})}]:[];
 if(draftMismatch())throw Error('초안의 사건 불일치 또는 연구 대상·작업·버전 불일치 · 원래 대상 선택 또는 초안 지우기 필요');if(!create&&!r)throw Error('기존 연구 선택 필요');if(create&&!event)throw Error('신규 연구 초안의 사건 불일치 · 기존 사건 선택 또는 초안 지우기 필요');
 if($('nbAttachmentFile').files.length&&!attachmentDraft)throw Error('첨부 파일 확인 완료 또는 초안 지우기 필요');
 const kind=$('nbNoteKind').value,body=$('nbNoteText').value.trim(),domainId=$('nbNoteDomain').value,relatedDate=$('nbNoteRelatedDate').value,authorLabel=$('nbNoteAuthor').value.trim(),referenceType=$('nbReferenceType').value,sourceUrl=$('nbReferenceUrl').value.trim(),noteRef=kind||body||domainId||relatedDate||authorLabel||referenceType||sourceUrl||attachmentDraft?{kind,text:body,...(domainId?{domainId}:{}),...(relatedDate?{relatedDate}:{}),...(authorLabel?{authorLabel}:{}),...(referenceType?{referenceType}:{}),...(sourceUrl?{sourceUrl}:{}),...(attachmentDraft?{attachment:attachmentDraft}:{})}:null;
 if(action==='annotate'&&(!r||!event||!['id','ticker','date'].every(k=>r.event[k]===event[k])))throw Error('작성자 의견은 탐색에서 선택한 동일 사건 기록에만 추가할 수 있습니다.');
 if(noteRef&&(evidence.length||$('nbPeriodFrom').value||$('nbPeriodTo').value||$('nbRelated').value))throw Error('작성자 의견과 출처 근거/연구기간/관련 연결은 별도 기록으로 추가하세요.');
 const entry={...editorFields(),researchId:id,version:create?1:r.versions.length+1,action,recordedAt:new Date().toISOString(),event:create?event:null,title:create?$('nbTitle').value.trim():null,reason:$('nbReason').value.trim()||(noteRef?'작성자 의견 등록 · 미검증':''),evidence,relatedId:create?null:$('nbRelated').value||null,...(noteRef?{noteRef}:{}),...($('nbPeriodFrom').value||$('nbPeriodTo').value?{periodRef:{from:$('nbPeriodFrom').value,to:$('nbPeriodTo').value}}:{})};
 const next=appendNotebook(packet,entry,opts());if(attachmentDraft&&new Blob([JSON.stringify(next,null,2)]).size>4000000)throw Error('4MB 로컬 백업 한도 초과 · 첨부 추가 보류');packet=next;++epoch;wipeDraft();refresh();selRecord(id);$('nbAction').value=noteRef?'annotate':'append';syncDraftScope();$('nbStatus').textContent='로컬 변경 추가 · 서버 저장/작성시각 인증 없음';
 }catch(e){$('nbStatus').textContent='변경 보류: '+e.message;}}
$('nbConsent').onchange=()=>{if(!$('nbConsent').checked){reset();return;}$('nbForm').disabled=false;$('nbFile').disabled=false;clearManualCollection();refresh();$('nbStatus').textContent='로컬 연구 입력 가능';};
$('nbFile').onchange=async()=>{const f=$('nbFile').files[0],n=++epoch;$('nbFile').value='';try{if(!f||f.size>8000000||!$('nbConsent').checked)throw Error('파일 및 이용조건 확인');if(packet.entries.length||manualDraftPending()||$('nbEditorLabel').value)throw Error('기존 연구 또는 작성 중 초안을 먼저 처리하세요. 자동 병합 없음');const p=JSON.parse(await f.text());if(n!==epoch||!$('nbConsent').checked)return;if(manualDraftPending()||$('nbEditorLabel').value)throw Error('파일을 읽는 동안 작성한 초안을 먼저 처리하세요.');const historical=p?.format===NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT;
 if(p?.format===REGISTER_FORMAT){
  const next=readNumberRegister(p,opts()).packet;
  if(new Blob([JSON.stringify(next)]).size>4000000)throw Error('연구노트 용량 초과');
  packet=next;
 }else if(f.size>4000000)throw Error('연구노트 용량 초과');
 else if(historical){reviewNotebookHistoricalArchive(p,opts());packet=p.packet;}else{reviewNotebook(p,opts());packet=p;}wipeDraft();refresh();$('nbStatus').textContent=(historical?'역사 백업 로컬 기록 열기':'로컬 기록 열기')+' · 진위/완전성 미인증';}catch(e){if(n===epoch)$('nbStatus').textContent='열기 보류: '+e.message;}};
$('nbExport').onclick=()=>{if(!packet.entries.length||!$('nbConsent').checked)return;const blob=new Blob([JSON.stringify(packet,null,2)],{type:'application/json'});if(blob.size>4000000)$('nbStatus').textContent='4MB 재열기 한도 초과 · 백업 파일은 저장되며 재열기 전 분리 보관 필요';const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='INVESTLAB-local-event-notebook.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
function drawAnalysisHistory(root,d){
 const x=d.analysisNotes;if(!x.authors.length)return;
 const box=add(root,'section');box.id='nbAnalysisHistory';box.style.overflowWrap='anywhere';
 add(box,'h4','수동 등록 AI 분석 이력');
 add(box,'p','v'+d.from+'까지 '+x.before+'건 · 추가 '+x.added+'건 · v'+d.to+'까지 서로 다른 본문 '+x.distinctTexts+'건');
 add(box,'p','입력한 별칭과 기록 시각 기준입니다. 작성자 신원과 원본은 미확인이며 동일 문구는 독립 근거로 세지 않습니다.');
 for(const a of x.authors){
  add(box,'p',a.label+' · 기존 '+a.before+'건 · 추가 '+a.added+'건 · 최초 v'+a.first+' '+a.firstAt+' · 마지막 v'+a.last+' '+a.lastAt);
 }
 for(const item of x.items){
  add(box,'p','v'+item.version+' · '+item.recordedAt+' · '+item.label+' · '+(item.previousByAlias?'같은 별칭 직전 v'+item.previousByAlias:'별칭 첫 등록')+(item.firstSameText?' · 동일 본문 최초 v'+item.firstSameText:''));
 }
}
for(const id of ['nbFrom','nbTo'])$(id).addEventListener('change',()=>$('nbDiff').replaceChildren());
$('nbCompare').onclick=()=>{const root=$('nbDiff');root.replaceChildren();try{const r=view?.records.find(x=>x.id===$('nbRecord').value),d=compareNotebookVersions(r,Number($('nbFrom').value),Number($('nbTo').value));add(root,'p','v'+d.from+' → v'+d.to+' · '+labels[d.fromStatus]+' → '+labels[d.toStatus]+' · 추가 근거 '+d.addedEvidence.length+'건');drawAnalysisHistory(root,d);for(const x of d.eventLinks)add(root,'p','v'+x.version+' · '+x.date+' · '+x.label+' · '+x.sourceId+' · '+(x.operation==='link'?'연결':'해제'));for(const e of d.changes)add(root,'p','v'+e.version+' · '+e.recordedAt+' · '+labels[e.action]+' · '+e.reason);for(const n of d.addedAuthorNotes)drawAuthorNote(root,n,n.version);for(const q of d.addedResearchPeriods)add(root,'p','v'+q.version+' 사용자 선언 연구구간 '+q.from+' ~ '+q.to+' · 관측 검증 전');const summary=add(root,'p',Object.entries(d.addedClaimTypes.counts).map(([k,v])=>claimTypeLabels[k]+' '+v+'건').join(' · ')+' · 추가 기록의 독립 검증 0건');summary.dataset.notebookDiffClaimSummary='true';for(const e of d.addedEvidence){const type=e.claimType??'unclassified';const line=add(root,'p',labels[e.stance]+' · '+e.id+' · '+claimTypeLabels[type]+' (선언·미검증) · '+e.claim);line.dataset.notebookDiffClaimType=type;if(e.economicTurningDate||e.officialRelease)add(root,'p',e.id+' · 경기 변곡일 '+(e.economicTurningDate??'미확인')+' · 공식 발표시각 '+(e.officialRelease?e.publishedAt:'미확인')+' · 작성자 선언');}for(const id of d.addedRelatedIds)add(root,'p','추가 연결: '+id);}catch(e){add(root,'p','비교 보류: '+e.message);}};
$('nbRecord').onchange=()=>{showRecord();syncDraftScope();};$('nbApply').onclick=submit;$('nbClear').onclick=reset;for(const d of RISK_DOMAINS){option($('nbDomain'),d.id,d.id+' '+d.label);option($('nbNoteDomain'),d.id,d.id+' '+d.label);}draftContinuation=mountEventDraftContinuation($('nbDraftScope'),{localConsent:()=>$('nbConsent').checked,viewToken:draftViewToken,snapshot:snapshotDraft,canRestore:canRestoreDraft,restore:restoreDraft});
for(const id of [...EVENT_DRAFT_FIELDS,'nbOfficialRelease'])for(const event of ['input','change'])$(id).addEventListener(event,()=>draftContinuation.refresh());
setNotebookEvent(null);reset();

export function linkProcessSnapshot(selectedEvent,processRef){
 if(!$('nbConsent').checked)throw Error('연구성과 탭에서 연구노트 자료 이용 동의를 먼저 확인하세요.');
 if(!event||!['id','ticker','date'].every(k=>event[k]===selectedEvent[k]))throw Error('선택 사건 불일치');
 // Do not clear an unfinished manual note or silently change its selected destination.
 if(manualDraftPending())throw Error('작성 중인 연구노트 변경을 먼저 처리하세요.');
 const id=$('nbRecord').value,recordedAt=new Date().toISOString();
 packet=attachNotebookProcess(packet,{...editorFields(),researchId:id,event:selectedEvent,processRef,recordedAt},{consent:true,asOf:recordedAt});$('nbEditorLabel').value='';++epoch;refresh();selRecord(id);$('nbStatus').textContent='심층연구 원본 연결 · 현재 탭만 · 검증 승인 아님';return id;
}

function drawLineage(root,lineage){
 const section=add(root,'section');section.dataset.notebookLineage='true';section.className='claim';
 add(section,'h4','심층연구·후속 관측 연결 이력');
 add(section,'p','연결 심층연구 '+lineage.processCount+'건 · 후속 관측 기록 '+lineage.followupCount+'건 · 관측 결과가 있는 연구 버전 '+lineage.processWithObservedOutcome+'건 · 실제 평가 0건');
 add(section,'p','후속 관측은 연결 당시의 정확한 노트 버전에 귀속됩니다. 새 심층연구 버전으로 이전 관측을 자동 이전하지 않으며 예측 적중률이 아닙니다. 독립 검증 및 모델 반영 없음.');
 const labels={'research-review-candidate':'연구 재검토 후보','record-quality-review':'자료 정리 후보','no-change':'내용 변경 없음'};
 for(const x of lineage.rows){
  const box=add(section,'div');box.dataset.lineageProcess=String(x.notebookVersion);
  add(box,'p','노트 v'+x.notebookVersion+' · 심층연구 v'+x.processVersion+(x.latestLinked?' · 최신 연결':' · 이전 연결')+' · 선언 시각 '+x.declaredAsOf);
  add(box,'p','근거 '+x.evidenceCount+'건 · 서로 다른 선언 '+x.distinctDeclaredEvidence+'건 · 중복 '+x.duplicateEvidence+'건 · '+(x.reviewCandidate?labels[x.reviewCandidate.status]+' (이전 연결 노트 v'+x.previousLinkedNotebookVersion+' 대비)':'최초 연결 기록'));
  add(box,'p',x.latestFollowup?'후속 관측 노트 '+x.followups.map(f=>'v'+f.notebookVersion).join(', ')+' · 최신 관측 '+x.latestFollowup.lastObservation+' · '+x.latestFollowup.observedCount+'개 관측':'후속 관측 미연결');
  const audit=add(box,'details'),{hypotheses,firstOutcomes}=x.evidenceReview;
  audit.style.overflowWrap='anywhere';
  add(audit,'summary','연구 가설 '+hypotheses.length+'건 · 최초 기록된 후속 구간 '+firstOutcomes.length+'개');
  add(audit,'p','노트 연결 '+x.recordedAt+' · 독립 검증 전 · 모델 반영 불가. 사후 수익률은 가설의 검증 결과가 아닙니다.');
  audit.ontoggle=()=>{
   if(!audit.open||audit.dataset.loaded)return;
   audit.dataset.loaded='true';
   for(const h of hypotheses){
    add(audit,'h5',h.stage+' · '+h.claim);
    for(const e of h.evidence)add(audit,'p',labels[e.stance]+' · '+e.id+' · '+e.claim+' · '+e.sourceUrl+' · '+e.sourceVersion+' · '+(e.declaredPrior?'사건 전 가용 선언':'사건 전 가용 미확인'));
   }
   for(const o of firstOutcomes){
    add(audit,'p',o.sessions+'회 · '+o.date+' · 수익률 '+o.returnPct.toFixed(2)+'% · 최대 낙폭 '+o.maxDrawdownPct.toFixed(2)+'% · 최초 노트 v'+o.notebookVersion+' · '+o.recordedAt+' · '+(o.recordedBeforeOutcomeDay?'관측일 전 연구 연결':'관측일 당일 또는 이후 연구 연결')+' (UTC)');
   }
  };
 }
}

// Read-only summaries of exact event matches in the user's explicitly opened local notebook.
const notebookConnected=()=>Boolean($('nbConsent').checked&&view);
const matchingNotebookRecords=e=>notebookConnected()&&e?view.records.filter(r=>['id','ticker','date'].every(k=>r.event[k]===e[k])):[];
export function notebookEventSummaries(e){return matchingNotebookRecords(e).map(r=>({id:r.id,title:r.title,status:labels[r.status],version:r.versions.length,evidenceCount:r.evidence.length}));}
// Counts only: no notebook title/evidence content in the exploration list.
export function notebookEventResearchState(e){const records=matchingNotebookRecords(e);return {connected:notebookConnected(),active:records.filter(r=>r.status==='active').length,completed:records.filter(r=>r.status==='completed').length};}

function renderAlternatives(root){
 const panel=add(root,'details');panel.id='nbAlternatives';panel.style.overflowWrap='anywhere';
 add(panel,'summary','대안 원인 두 가지 비교 · 노트 버전별');
 const control=(name,id)=>{
  const label=add(panel,'label',name+' ');label.style.display='block';
  const select=add(label,'select');select.id=id;
  select.style.cssText='width:100%;min-height:44px;max-width:100%;font-size:16px';
  return select;
 };
 const version=control('기준 버전','nbThrough'),left=control('첫 가설','nbLeft'),right=control('대안 가설','nbRight');
 const out=add(panel,'div');out.setAttribute('role','status');
 const status={mixed:'지지·반대 혼재',support:'지지 근거만',counter:'반대 근거만',context:'맥락 자료만'};
 function draw(reset){
  out.replaceChildren();
  if(!panel.isConnected||!notebookConnected())return;
  if(!reset&&left.value===right.value){add(out,'p','서로 다른 가설을 선택하세요.');return;}
  const r=compareNotebookAlternatives(view.records,event,{consent:true,through:Number(version.value),
   left:reset?0:Number(left.value),right:reset?1:Number(right.value)});
  if(!r)return;
  if(reset){
   for(const select of [left,right]){
    select.replaceChildren();
    r.options.forEach((g,i)=>select.add(new Option(g.domain+' · '+g.claim,String(i))));
    select.disabled=!r.pair;
   }
   if(r.pair)right.selectedIndex=1;
  }
  add(out,'p','노트 v'+r.through+' · '+r.recordedAt+'까지 작성된 사후 기록');
  if(!r.pair){add(out,'p','당시 등록된 가설 2건 미만 · 비교 보류');return;}
  for(const x of [r.pair.left,r.pair.right]){
   add(out,'h4',x.domain+' · '+x.claim);
   add(out,'p','최초 v'+x.firstVersion+' · '+status[x.status]+' · 지지 '+x.support+' / 반대 '+x.counter+' / 맥락 '+x.other);
   add(out,'p','출처 주소 '+x.sourceCount+'개 · 자료 가용 선언 기준으로 사건 전 '+x.prior+' / 당일 이후 '+x.later+' / 미확인 '+x.unknown);
   if(!x.verification.length)add(out,'p','검증 결과 기록 없음');
   for(const v of x.verification)add(out,'p','검증 결과 기록 v'+v.version+' · '+v.id+' · '+labels[v.stance]);
  }
  add(out,'p','중복 제외 출처 주소 '+r.pair.unique+'개 · 양쪽 공통 '+r.pair.shared+'개. 등록된 검증 결과는 작성자의 판단입니다. 출처 독립성과 인과관계는 미확인입니다.');
 }
 const selected=matchingNotebookRecords(event)[0];
 for(let n=selected.versions.length;n>=1;n--)version.add(new Option('v'+n,String(n)));
 version.onchange=()=>draw(true);left.onchange=right.onchange=()=>draw(false);draw(true);
}
