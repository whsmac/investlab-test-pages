import {mountKnowledgeAudio} from './knowledge-audio-attachment.mjs';
import {mountKnowledgePdf} from './knowledge-pdf-attachment.mjs';
import {privateQueryOrigin,readPrivateQueryReference,appendPrivateQueryReference} from '../analysis/knowledge-research-reference.mjs';
import {parseEventReopen,eventContextReference,eventReopenLink} from '../analysis/shared-compose-context.mjs';
import {mountDetailSessionDraft} from './detail-session-draft-panel.mjs';
import {mountStrategyComparison} from './knowledge-strategy-comparison.mjs';
import {mountQuickSessionDraft} from './quick-session-draft-panel.mjs';
import {mountKnowledgeTableImport} from './knowledge-table-import.mjs';
import {mountKnowledgePhotos} from './knowledge-photos.mjs';
import {caseAIRequest,casePeriodSummary,selectedPatternLink} from '../analysis/phase2-case-periods.mjs';
import {researchModelLabel,researchIndexLabel} from './phase2-research-display.mjs';
import {mountPrivateResearchReview} from './private-research-review-panel.mjs';
import {PATTERN_CASE_FORMAT,readPatternCase,appendPatternCase,patternPeriodLines} from '../analysis/pattern-knowledge-case.mjs';
import {clearPeerPattern} from './phase2-peer-pattern-panel.mjs';
import {readForecastCase,appendForecastCase} from '../analysis/forecast-knowledge-case.mjs';
import {INSTITUTION_CASE_FORMAT,readInstitutionCase,appendInstitutionCase} from '../analysis/institution-knowledge-case.mjs';
import {connectCurrentBriefing,clearCurrentBriefing,refreshCurrentBriefingSource} from './knowledge-briefing-page.mjs';
import {readVault,saveVault,decryptKnowledge,VAULT_KEY} from '../analysis/knowledge-vault.mjs';
import {COLLECTION_ROUTES,KINDS,TOPICS,TICKERS,saveDraft,appendPrivateReply,privateThread,saveQuickDraft,quickDraftSources,searchDrafts,parseAIResponse,knowledgeKstDay,readTranscriptPreview,transcriptExcerpt,MAX_TRANSCRIPT_PREVIEW_BYTES} from '../analysis/knowledge-drafts.mjs';
import {exportBackup,restoreBackup,MAX_BACKUP_BYTES,exportQuickRecovery,restoreQuickRecovery,MAX_QUICK_RECOVERY_BYTES,exportDetailRecovery,restoreDetailRecovery,MAX_DETAIL_RECOVERY_BYTES} from '../analysis/knowledge-backup.mjs';
import {parseContext,CONTEXTS,waveKeywordReasons} from '../analysis/knowledge-context.mjs';
const $=id=>document.getElementById(id),labels={news:'뉴스',video:'영상',post:'게시물',idea:'아이디어',question:'질문',ai_response:'AI 답변',research_note:'연구노트',liquidity:'유동성',rates:'금리',credit:'신용',earnings:'기업실적',market:'시장',technology:'기술',other:'기타'};
let records=[],selected=null,editId=null,request=null,response=null;
let vaultVersion=null,vaultBusy=false,vaultGeneration=0,storedRecords=null;
let quickEpoch=0,backupEpoch=0,detailEpoch=0,detailSession=null,quickSession=null,quickTable=null;
const privateReview=mountPrivateResearchReview($('privateResearchReview'),{getRecords:()=>records,setRecords:r=>{records=r;display();},isBusy:()=>vaultBusy,openSource:x=>{const r=records.find(r=>r.id===x.id&&r.version===x.version);if(r)select(r);}});
const keys=['kind','topic','title','body','sourceUrl','author','publishedDate','observedDate','expiresDate','evidence','counterargument'];
function option(root,v,label){const o=document.createElement('option');o.value=v;o.textContent=label;root.append(o);}
for(const k of KINDS)option($('kind'),k,labels[k]);for(const t of TOPICS){option($('topic'),t,labels[t]);option($('filterTopic'),t,labels[t]);}
for(const t of TICKERS){option($('tickers'),t,researchIndexLabel(t));option($('filterTicker'),t,researchIndexLabel(t));}
const initialContext=parseContext(location.hash);let waveContext=initialContext?.module==='wave';
const eventOriginHash=location.hash,parsedEventOrigin=parseEventReopen(eventOriginHash);
const numberedEventOrigin=parsedEventOrigin?.number?parsedEventOrigin:null;
const activeNumberedEvent=()=>location.hash===eventOriginHash?numberedEventOrigin:null;
const exactEventHref=()=>{const x=activeNumberedEvent();return x?eventReopenLink(eventContextReference(x),x.ticker):null;};
let eventFilter=null;
const queryOrigin=privateQueryOrigin(eventOriginHash);
const activePrivateQuery=()=>location.hash===eventOriginHash?queryOrigin:null;
let privateQueryFilter=null;
function matchesPrivateQuery(r){
 const x=activePrivateQuery();
 return !!(x&&readPrivateQueryReference(r.body,r.tickers)?.reference===x.reference);
}

function matchesNumberedEvent(r){
 const x=activeNumberedEvent(),href=exactEventHref();
 return !!(x&&href&&r.tickers.length===1&&r.tickers[0]===x.ticker&&eventReopenLink(r.body,x.ticker)===href);
}

if(initialContext){$('filterTopic').value=initialContext.topic;$('filterTicker').value=initialContext.ticker;$('contextPanel').hidden=false;$('contextStatus').textContent='연구 화면: '+CONTEXTS[initialContext.module].label+' · '+labels[initialContext.topic]+(initialContext.ticker?' · '+researchIndexLabel(initialContext.ticker):'');}
if(waveContext){$('waveKeywordFilter').hidden=false;$('waveKeywordOnly').checked=true;$('topic').value=initialContext.topic;for(const o of $('tickers').options)o.selected=o.value===initialContext.ticker;}
const editorFingerprint=()=>JSON.stringify([editId,...keys.map(k=>$(k).value),Array.from($('tickers').selectedOptions,o=>o.value)]);
let editorBaseline=editorFingerprint();
const editorDirty=()=>editorFingerprint()!==editorBaseline;
// Browser-native warning, not implicit persistence; mobile process termination may bypass it.
const photos=mountKnowledgePhotos($('quickDraftBody'),$('selectedBody'),()=>vaultBusy,()=>{quickSession?.scopeChanged();quickTable?.scopeChanged();});
const pdf=mountKnowledgePdf($('quickDraftBody'),$('selectedBody'),()=>vaultBusy||quickComposing,()=>{quickSession?.scopeChanged();quickTable?.scopeChanged();});
const routeLabel=document.createElement('label'),routeChoice=document.createElement('select');
routeChoice.id='quickRoute';
routeLabel.textContent='수집 경로 (선택)';
routeChoice.add(new Option('지정하지 않음',''));
for(const route of COLLECTION_ROUTES)routeChoice.add(new Option(route,route));
routeLabel.append(routeChoice);
$('quickDraftBody').before(routeLabel);
const comparison=mountStrategyComparison($('selectedDetail'),current,(parent,body,requestId)=>{
 if(vaultBusy)throw Error('보관함 작업 후 다시 시도하세요.');
 records=appendPrivateReply(records,body,{parent,kind:'ai_response',requestId,route:'외부 AI',id:crypto.randomUUID(),now:new Date().toISOString()});
 display();select(records.at(-1));
});
const hasUnfinishedEntry=()=>comparison.dirty()||photos.active()||pdf.active()||audio.active()||(editorDirty()&&!detailSession?.hasSavedCurrent())||($('quickDraftBody').value!==''&&!quickSession?.hasSavedCurrent());
window.addEventListener('beforeunload',e=>{if(hasUnfinishedEntry()){e.preventDefault();e.returnValue='';}});
const confirmEditorReplacement=()=>!editorDirty()||confirm('등록하지 않은 상세 작성내용이 있습니다. 내용을 지우고 계속할까요?');
$('waveKeywordOnly').onchange=()=>display();
$('clearContext').onclick=()=>{waveContext=false;$('waveKeywordFilter').hidden=true;$('waveKeywordOnly').checked=false;$('filterTopic').value='';$('filterTicker').value='';$('query').value='';$('contextPanel').hidden=true;display();};
function current(){return records.find(r=>r.id===selected?.id&&r.version===selected?.version);}
function resetExchange(){request=null;response=null;$('aiPreview').value='';$('aiRaw').value='';$('aiConsent').checked=false;$('includeText').checked=false;$('importResponse').disabled=true;$('appendResponse').disabled=true;$('aiResult').textContent='';}
function clearEditor(){detailSession?.finish();resetDetailRecovery();editId=null;$('draftForm').reset();if(waveContext){$('topic').value='market';for(const o of $('tickers').options)o.selected=o.value===initialContext.ticker;}$('editorState').textContent='새 비공개 초안';editorBaseline=editorFingerprint();detailSession?.refresh();}
function display(){
 refreshCurrentBriefingSource(records);
 privateReview.refresh();
 if(!vaultBusy){$('vaultStatus').textContent=storedRecords===records?'암호화 저장됨 · 현재 탭 열림':records.length?'현재 탭 기록 있음 · 저장 버튼으로 보존':'보관함 잠김 또는 빈 탭';}
 $('backupSave').disabled=!records.length||!$('backupConsent').checked;$('backupFile').disabled=!!records.length||!$('restoreConsent').checked;
 const baseMatches=searchDrafts(records,{query:$('query').value,topic:$('filterTopic').value,ticker:$('filterTicker').value,asOf:knowledgeKstDay(new Date().toISOString())});
 const contextualMatches=waveContext&&$('waveKeywordOnly').checked?baseMatches.filter(r=>waveKeywordReasons(r).length):baseMatches;const eventMatches=eventFilter?.checked&&activeNumberedEvent()?contextualMatches.filter(matchesNumberedEvent):contextualMatches;const matches=privateQueryFilter?.checked&&activePrivateQuery()?eventMatches.filter(matchesPrivateQuery):eventMatches;
 $('count').textContent='현재 탭 '+matches.length+'개 일치 · 전체 버전 '+records.length+'개 · 공동 저장소 미연결';
 const root=$('results');root.replaceChildren();
 for(const r of matches){const div=document.createElement('article');div.className='claim';const h=document.createElement('h3');h.textContent=r.title;const p=document.createElement('p');p.className='muted';p.textContent=[labels[r.kind],labels[r.topic],r.tickers.map(researchIndexLabel).join(', '),'v'+r.version,'비공개 · 미검증',r.expired?'유효기간 경과':''].filter(Boolean).join(' · ');const b=document.createElement('button');b.type='button';b.textContent='선택 및 상세';b.onclick=()=>select(r);div.append(h,p);if(waveContext){const reason=document.createElement('p');reason.className='muted';const terms=waveKeywordReasons(r);reason.textContent=terms.length?'키워드 일치: '+terms.join(', ')+' (내용 미검증)':'파동 키워드 일치 없음';div.append(reason);}div.append(b);root.append(div);}
 if(!matches.length){const p=document.createElement('p');p.textContent='현재 탭에 일치하는 초안 없음 (공동 저장소 검색 아님)';root.append(p);}
}
const thread=document.createElement('section');
thread.id='privateThread';
thread.style.overflowWrap='anywhere';
$('selectedDetail').append(thread);
const replyPanel=document.createElement('div');
replyPanel.hidden=true;
replyPanel.style.overflowWrap='anywhere';
const replyInfo=document.createElement('p');
replyInfo.setAttribute('role','status');
const replyKind=document.createElement('select');
replyKind.id='quickReplyKind';
replyKind.setAttribute('aria-label','후속 기록 유형');
const replyLabels={question:'추가 질문',ai_response:'AI 답변 (수동 입력)',idea:'연구가설',research_note:'연구 정리'};
for(const [kind,label] of Object.entries(replyLabels))option(replyKind,kind,label);
const cancelReply=document.createElement('button');
cancelReply.type='button';
cancelReply.textContent='연결 취소 · 본문 유지';
replyPanel.append(replyInfo,replyKind,cancelReply);
$('quickDraftBody').before(replyPanel);
let replyParent=null;
function resetReply(){
 if(replyParent){quickEpoch++;pdf.cancelPending();audio.cancelRead();}
 replyParent=null;
 replyInfo.textContent='';
 replyPanel.hidden=true;
 replyKind.value='question';
 quickSession?.scopeChanged();quickTable?.scopeChanged();
}
cancelReply.onclick=()=>{
 resetReply();
 $('quickRecoveryStatus').textContent='';
 $('quickDraftStatus').textContent='연결 취소 · 본문 유지 · 원본을 다시 선택하거나 독립 초안으로 등록하세요.';
};
function renderThread(r){
 thread.replaceChildren();
 const heading=document.createElement('h4');
 heading.textContent='이 버전에 연결된 대화와 연구 · 비공개';
 const write=document.createElement('button');
 write.type='button';
 write.textContent='선택한 버전에 이어 쓰기';
 write.onclick=()=>{
  if(vaultBusy)return;
  if(replyParent&&(replyParent.id!==r.id||replyParent.version!==r.version)){
   replyInfo.textContent='기존 연결을 유지합니다. 다른 원본으로 바꾸려면 연결을 취소하세요. · '+replyParent.title+' v'+replyParent.version;
  }else{
   quickEpoch++;
   pdf.cancelPending();audio.cancelRead();replyParent={id:r.id,version:r.version,title:r.title};quickSession?.scopeChanged();quickTable?.scopeChanged();
   replyPanel.hidden=false;
   replyInfo.textContent='연결 원본 · '+r.title+' v'+r.version+' · 다른 자료를 열어도 이 버전에 연결됩니다. 임시 파일에는 본문만 저장됩니다. 복원 후에는 이 원본 버전을 다시 선택하세요.';
  }
  replyKind.focus();
  replyPanel.scrollIntoView({block:'center'});
 };
 thread.append(heading,write);
 const entries=privateThread(records,r);
 const numbers=new Map(entries.map(({record},i)=>[record,i+1]));
 for(const [i,{record,parent,current}] of entries.entries()){
  const card=document.createElement('details');
  const label=document.createElement('summary');
  label.textContent=(i+1)+'. '+(parent&&record.kind==='idea'?'연구가설':labels[record.kind])+' · '+record.title+' v'+record.version+(current?' (선택 중)':'');
  const meta=document.createElement('p');
  meta.textContent=(parent?'연결 원본 '+numbers.get(parent)+'번 · v'+parent.version+' · 연결 ID '+record.related.requestId:'시작 원문')+' · '+record.createdAt+' · 미검증';
  const body=document.createElement('p');
  body.className='kc-detail';
  body.textContent=record.body;
  card.append(label,meta,body);
  if(!current){
   const open=document.createElement('button');
   open.type='button';open.textContent='이 버전 열기';
   open.onclick=()=>{select(record);$('selectedTitle').scrollIntoView({block:'start'});};
   card.append(open);
  }
  thread.append(card);
 }
}
$('returnToPattern').onclick=()=>{
 if(vaultBusy||!selected)return;
 const href=selectedPatternLink(current(),{consent:true});
 if(href)window.open(href,'_blank','noopener,noreferrer');
};
function select(r){photos.show(r);pdf.show(r);audio.show(r);renderThread(r);selected={id:r.id,version:r.version};resetExchange();$('selectedTitle').textContent=r.title+' · v'+r.version;const related=r.related&&records.find(x=>x.id===r.related.id&&x.version===r.related.version);const periods=casePeriodSummary(r);
$('patternReturn').hidden=!(periods&&JSON.parse(r.body).format===PATTERN_CASE_FORMAT);
document.getElementById('privateEventReturn')?.remove();
 document.getElementById('privateQueryReturn')?.remove();
 const queryRef=readPrivateQueryReference(r.body,r.tickers);
 if(queryRef){
  const panel=document.createElement('div');panel.id='privateQueryReturn';panel.className='kc-notice';
  const condition=document.createElement('p');condition.style.whiteSpace='pre-wrap';condition.textContent=queryRef.description;
  const a=document.createElement('a');a.href=queryRef.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
  a.textContent=queryRef.exact?'선언된 예측 조회조건 다시 열기':queryRef.restoreControls?'연구 화면 열기 · 공개 조회조건 적용':'연구 화면 열기 · 위 조건 직접 설정';
  a.style.cssText='display:flex;min-height:48px;align-items:center';
  panel.append(condition,a);$('selectedBody').after(panel);
 }

 if(r.tickers.length===1){
  const href=eventReopenLink(r.body,r.tickers[0]);
  if(href?.includes('&number=')){
   const a=document.createElement('a');a.id='privateEventReturn';a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
   a.textContent='선언된 동일 사건번호 다시 조회';a.style.cssText='display:flex;min-height:48px;align-items:center';
   $('selectedBody').after(a);
  }
 }
 $('selectedBody').textContent=[periods,r.body,'출처: '+(r.sourceUrl||'미입력'),'작성자: '+(r.author||'미입력'),'발표일: '+(r.publishedDate||'미확인'),'관측일: '+(r.observedDate||'미확인'),'유효기간: '+(r.expiresDate||'미설정'),'등록 시각: '+r.createdAt,'근거: '+(r.evidence||'미입력'),'반론: '+(r.counterargument||'미입력'),related?'관련 원본: '+related.title+' v'+related.version:''].filter(Boolean).join('\n');$('selectedDetail').hidden=false;$('makeRequest').disabled=false;$('versions').replaceChildren();for(const v of records.filter(x=>x.id===r.id)){const b=document.createElement('button');b.className='secondary';b.textContent='v'+v.version;b.onclick=()=>select(v);$('versions').append(b);}}
$('draftForm').onsubmit=e=>{e.preventDefault();try{const d=Object.fromEntries(keys.map(k=>[k,$(k).value]));d.tickers=Array.from($('tickers').selectedOptions,o=>o.value);records=saveDraft(records,d,{id:editId??crypto.randomUUID(),now:new Date().toISOString(),revisionOf:editId});const r=records.at(-1);clearEditor();display();select(r);$('status').textContent='현재 탭에 비공개 미검증 초안 등록 · 서버 전송 없음';}catch(e){$('status').textContent=e.message;}};
const quickSourceBox=document.createElement('div');
const quickSource=document.createElement('select');
quickSource.id='quickSource';
quickSource.style.cssText='width:100%;min-height:48px;font-size:17px';
const quickSourceLabel=document.createElement('label');
quickSourceLabel.htmlFor=quickSource.id;
quickSourceLabel.textContent='본문에서 출처 선택 (선택 사항)';
const quickSourceNote=document.createElement('p');
quickSourceNote.style.overflowWrap='anywhere';
quickSourceNote.setAttribute('role','status');
quickSourceBox.append(quickSourceLabel,quickSource,quickSourceNote);
$('quickDraftBody').after(quickSourceBox);
$('quickInputGuide').append(' 공개 HTTPS 링크를 한 줄에 하나씩 붙여넣으면 지원되는 주소 중 하나를 출처로 선택할 수 있습니다. 본문과 복원 파일에는 입력한 링크가 그대로 남습니다.');
quickSource.onchange=()=>{
 quickSourceNote.textContent=quickSource.value?'출처로 기록할 주소 · '+quickSource.value:'출처를 선택하지 않아도 등록할 수 있습니다. 링크를 열거나 내용을 수집하지 않습니다.';
};
function refreshQuickSources(){
 const sources=quickDraftSources($('quickDraftBody').value);
 const prior=quickSource.value;
 quickSource.replaceChildren(new Option('본문만 등록',''));
 for(const url of sources)quickSource.add(new Option(url,url));
 if(sources.includes(prior))quickSource.value=prior;
 quickSourceBox.hidden=!sources.length;
 quickSource.onchange();
}
refreshQuickSources();
let quickComposing=false;
const audio=mountKnowledgeAudio($('quickDraftBody'),$('selectedBody'),()=>vaultBusy||quickComposing,()=>{quickSession?.scopeChanged();quickTable?.scopeChanged();});
// A numbered public anchor is only a user-declared reference. No auto-insertion
// or implicit publication; private notes remain in the existing local format.
if(numberedEventOrigin){
 const box=document.createElement('div');box.id='quickNumberedEventContext';box.className='kc-notice';
 const msg=document.createElement('p');msg.textContent='로컬 사건 연구번호 '+numberedEventOrigin.number+' · 동일 후보 좌표만 전달 · 원인과 원본 미검증';
 const addRef=document.createElement('button');addRef.type='button';addRef.id='quickAddEventReference';addRef.textContent='현재 연구글에 사건번호 연결';
 box.append(msg,addRef);$('quickDraftBody').before(box);
 const searchBox=document.createElement('label');searchBox.id='numberedEventSearch';searchBox.className='check';
 eventFilter=document.createElement('input');eventFilter.type='checkbox';eventFilter.id='numberedEventOnly';searchBox.append(eventFilter,' 동일 사건번호를 선언한 현재 탭 연구글만 조회');$('query').before(searchBox);
 eventFilter.onchange=()=>display();
 addRef.onclick=()=>{
  const x=activeNumberedEvent(),body=$('quickDraftBody');
  if(!x||replyParent||vaultBusy||quickComposing||!body.value.trim()){$('quickDraftStatus').textContent='독립 연구 본문을 먼저 작성한 후 사건번호를 연결하세요.';return;}
  const ref=eventContextReference(x),refs=body.value.split('\n').filter(l=>l.startsWith('이벤트 조회 조건 참조: '));
  if(refs.length){$('quickDraftStatus').textContent=refs.length===1&&refs[0]===ref?'이미 동일 사건번호가 연결되어 있습니다.':'기존 사건 참조를 확인하고 직접 정리하세요.';return;}
  const next=body.value+'\n'+ref;if(next.length>5000){$('quickDraftStatus').textContent='본문 길이 초과 · 사건번호 연결 보류';return;}
  body.value=next;body.dispatchEvent(new Event('input',{bubbles:true}));$('quickDraftStatus').textContent='사건번호 선언을 추가했습니다. 아직 미등록입니다.';
 };
 window.addEventListener('hashchange',()=>{box.hidden=searchBox.hidden=!activeNumberedEvent();if(searchBox.hidden)eventFilter.checked=false;display();});
}

if(queryOrigin){
 const box=document.createElement('div');box.id='quickPrivateQueryContext';box.className='kc-notice';
 const msg=document.createElement('p');msg.style.whiteSpace='pre-wrap';msg.textContent=queryOrigin.description;
 const addRef=document.createElement('button');addRef.type='button';addRef.id='quickAddQueryReference';addRef.textContent='현재 연구글에 조회조건 연결';
 box.append(msg,addRef);$('quickDraftBody').before(box);
 const searchBox=document.createElement('label');searchBox.id='privateQuerySearch';searchBox.className='check';
 privateQueryFilter=document.createElement('input');privateQueryFilter.type='checkbox';privateQueryFilter.id='privateQueryOnly';
 searchBox.append(privateQueryFilter,' 동일 조회조건을 선언한 현재 탭 연구글만 조회');$('query').before(searchBox);
 privateQueryFilter.onchange=()=>display();
 addRef.onclick=()=>{
  const x=activePrivateQuery(),body=$('quickDraftBody');
  if(!x||replyParent||vaultBusy||quickComposing){$('quickDraftStatus').textContent='독립 연구 본문을 먼저 작성한 후 조회조건을 연결하세요.';return;}
  const result=appendPrivateQueryReference(body.value,x);
  if(result.status==='added'){body.value=result.body;body.dispatchEvent(new Event('input',{bubbles:true}));}
  $('quickDraftStatus').textContent={added:'공개 조회조건 선언을 추가했습니다. 아직 미등록입니다.',same:'이미 동일 조회조건이 연결되어 있습니다.',conflict:'기존 조회조건 또는 사건 참조를 직접 확인하고 정리하세요.',empty:'독립 연구 본문을 먼저 작성하세요.','too-long':'본문 길이 초과 · 조회조건 연결 보류'}[result.status];
 };
 window.addEventListener('hashchange',()=>{box.hidden=searchBox.hidden=!activePrivateQuery();if(searchBox.hidden)privateQueryFilter.checked=false;display();});
}

$('quickDraftBody').addEventListener('compositionstart',()=>{quickComposing=true;audio.cancelRead();quickTable?.scopeChanged();});
$('quickDraftBody').addEventListener('compositionend',()=>{quickComposing=false;audio.refresh();});
quickSession=mountQuickSessionDraft($('quickDraftBody'),{canUse:()=>!vaultBusy&&!replyParent&&!(photos.pending()||pdf.pending()||audio.pending())&&!routeChoice.value&&!initialContext&&!location.hash,onRestore:()=>{quickTable?.clear();resetQuickRecovery();refreshQuickSources();$('quickDraftStatus').textContent='본문 복원 완료 · 미등록';}});
quickTable=mountKnowledgeTableImport($('quickDraftBody'),{
 canUse:()=>!vaultBusy&&!quickComposing&&!replyParent&&!(photos.pending()||pdf.pending()||audio.pending())&&!routeChoice.value&&!initialContext&&!location.hash,
 begin:()=>{resetQuickRecovery();return quickEpoch;},valid:epoch=>epoch===quickEpoch,
 onTransfer:text=>{$('quickDraftBody').value=text;$('quickDraftBody').dispatchEvent(new Event('input',{bubbles:true}));$('quickDraftStatus').textContent='선택한 표 본문 · 미등록 · 직접 확인 후 등록';$('quickDraftBody').focus();}
});
routeChoice.addEventListener('change',()=>{quickSession.scopeChanged();quickTable.scopeChanged();});
window.addEventListener('hashchange',()=>{quickSession.scopeChanged();quickTable.scopeChanged();});
window.addEventListener('pagehide',()=>{quickSession.preserveOnExit();pdf.clear();audio.clear();});

$('quickDraftForm').onsubmit=e=>{e.preventDefault();if(vaultBusy)return;if(quickComposing){$('quickDraftStatus').textContent='입력 조합을 마친 후 내용을 확인하고 등록하세요.';return;}try{const x=activeNumberedEvent(),linked=!replyParent&&x&&eventReopenLink($('quickDraftBody').value,x.ticker)===exactEventHref();const q=activePrivateQuery(),queryLinked=!replyParent&&q&&readPrivateQueryReference($('quickDraftBody').value,[q.ticker])?.reference===q.reference;const topic=linked||queryLinked?'market':initialContext&&waveContext?initialContext.topic:'other',tickers=linked?[x.ticker]:queryLinked?[q.ticker]:initialContext&&waveContext&&initialContext.ticker?[initialContext.ticker]:[];const options={id:crypto.randomUUID(),now:new Date().toISOString(),sourceUrl:quickSource.value};
 if(photos.busy())throw Error('사진 확인이 끝나면 등록하세요.');pdf.prepare();audio.prepare();
 options.route=routeChoice.value;
 const content=$('quickDraftBody').value;
 records=replyParent?appendPrivateReply(records,content,{...options,parent:replyParent,kind:replyKind.value,requestId:crypto.randomUUID()}):saveQuickDraft(records,content,{...options,topic,tickers});
 $('quickDraftBody').value='';quickTable.clear();const erased=quickSession.finish();photos.register(records.at(-1));pdf.register(records.at(-1));audio.register(records.at(-1));routeChoice.value='';resetReply();refreshQuickSources();resetQuickRecovery();display();select(records.at(-1));$('quickDraftStatus').textContent='비공개 초안 등록 완료 · 서버 전송 없음'+(erased?'':' · 임시 저장본 삭제 실패');}catch(e){$('quickDraftStatus').textContent=e.message;}};
const excerptMode=document.createElement('input');
excerptMode.type='checkbox';excerptMode.id='quickExcerptMode';
const excerptLabel=document.createElement('label');
excerptLabel.append(excerptMode,' 일부만 가져오기 · 음성 대화도 문자로 내보낸 .txt 파일을 사용하세요.');
$('quickTranscriptFile').before(excerptLabel);
const clipBox=document.createElement('section');
clipBox.hidden=true;
const clipText=document.createElement('textarea');
clipText.id='quickExcerpt';
clipText.readOnly=true;
clipText.rows=9;
clipText.autocomplete='off';
clipText.setAttribute('aria-label','대화 원문에서 가져올 부분 선택');
clipText.style.cssText='width:100%;box-sizing:border-box;font-size:17px';
const clipGuide=document.createElement('p');
clipGuide.textContent='원문에서 필요한 부분을 선택하세요. 선택이 어려우면 시작 줄과 끝 줄을 지정하세요. 5,000자까지 옮길 수 있습니다.';
clipBox.append(clipGuide,clipText);
function lineInput(id,label){
 const field=document.createElement('input');
 field.id=id;field.type='number';field.min='1';field.step='1';field.style.width='7em';
 const wrap=document.createElement('label');wrap.append(label,field);clipBox.append(wrap);
 return field;
}
const firstLine=lineInput('quickFirstLine','시작 줄 ');
const lastLine=lineInput('quickLastLine','끝 줄 ');
function clipButton(caption,run){
 const b=document.createElement('button');b.type='button';b.textContent=caption;
 b.style.minHeight='48px';b.onclick=run;clipBox.append(b);
}
function clearClip(){
 clipText.value='';firstLine.value=lastLine.value='';clipBox.hidden=true;
}
function moveExcerpt(byLines){
 const status=$('quickTranscriptStatus');
 try{
  if(vaultBusy||quickComposing||pdf.pending()||audio.pending()||!$('quickTranscriptConsent').checked||$('quickDraftBody').value!==''||clipBox.hidden)throw Error('빈 입력란과 본인 파일 확인 필요');
  const text=clipText.value;
  let from=clipText.selectionStart,to=clipText.selectionEnd;
  if(byLines){
   const a=firstLine.valueAsNumber,b=lastLine.valueAsNumber;
   const lines=text.split('\n');
   if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a||b>lines.length)throw Error('시작 줄과 끝 줄을 확인하세요. 전체 '+lines.length+'줄입니다.');
   from=a===1?0:lines.slice(0,a-1).join('\n').length+1;
   to=from+lines.slice(a-1,b).join('\n').length;
  }
  const selected=transcriptExcerpt(text,from,to);
  quickEpoch++;clearClip();
  $('quickDraftBody').value=selected;refreshQuickSources();quickSession.sync();
  status.textContent='선택한 부분만 옮겼습니다. 아직 등록하지 않음 · 내용을 확인해 주세요.';
  $('quickDraftBody').focus();
 }catch(e){status.textContent=e.message;}
}
clipButton('선택한 부분 옮기기',()=>moveExcerpt(false));
clipButton('지정한 줄 옮기기',()=>moveExcerpt(true));
clipButton('미리보기 지우기',()=>{clearClip();$('quickTranscriptStatus').textContent='';});
$('quickTranscriptFile').after(clipBox);
excerptMode.onchange=()=>{quickEpoch++;clearClip();$('quickTranscriptStatus').textContent='';};
function resetQuickTranscript(){clearClip();excerptMode.checked=false;$('quickTranscriptConsent').checked=false;$('quickTranscriptFile').value='';$('quickTranscriptStatus').textContent=''; }
function resetQuickRecovery(){quickEpoch++;$('quickRecoveryConsent').checked=false;$('quickRecoveryFile').value='';$('quickRecoveryStatus').textContent='';resetQuickTranscript();}
$('quickRecoveryConsent').onchange=()=>{quickTable.clear();clearClip();quickEpoch++;$('quickRecoveryFile').value='';$('quickTranscriptFile').value='';$('quickRecoveryStatus').textContent='';};
$('quickDraftBody').addEventListener('input',()=>{clearClip();refreshQuickSources();quickEpoch++;$('quickRecoveryFile').value='';$('quickRecoveryStatus').textContent='';$('quickTranscriptFile').value='';$('quickTranscriptStatus').textContent='';});
$('quickTranscriptConsent').onchange=()=>{quickTable.clear();clearClip();quickEpoch++;$('quickTranscriptFile').value='';$('quickRecoveryFile').value='';$('quickTranscriptStatus').textContent='';};
$('quickTranscriptFile').onchange=async()=>{quickTable.clear();clearClip();const f=$('quickTranscriptFile').files[0],token=++quickEpoch;$('quickRecoveryFile').value='';try{
 if(vaultBusy||quickComposing||pdf.pending()||audio.pending()||!$('quickTranscriptConsent').checked||$('quickDraftBody').value!==''||!f||f.size>MAX_TRANSCRIPT_PREVIEW_BYTES)throw Error('빈 입력란·본인 문자 파일 확인 필요 (512KB 이하)');
 const body=readTranscriptPreview(new Uint8Array(await f.arrayBuffer()),f.name);
 if(token!==quickEpoch||vaultBusy||quickComposing||pdf.pending()||audio.pending()||!$('quickTranscriptConsent').checked||$('quickDraftBody').value!=='')return;
 if(body.length>5000||excerptMode.checked){
  clipText.value=body;
  const count=body.split('\n').length;
  firstLine.max=lastLine.max=String(count);
  clipBox.hidden=false;
  $('quickTranscriptStatus').textContent='원문 '+count+'줄 · 선택한 내용만 옮길 수 있습니다. 아직 등록하지 않음';
  return;
 }
 $('quickDraftBody').value=body;refreshQuickSources();quickSession.sync();$('quickTranscriptStatus').textContent='문자 파일 읽기 완료 · 아직 등록하지 않음 · 직접 검토 후 등록';
 }catch(e){if(token===quickEpoch)$('quickTranscriptStatus').textContent=e.message||'파일을 읽을 수 없습니다. 다시 선택하세요.';}finally{if(token===quickEpoch)$('quickTranscriptFile').value='';}};
$('quickRecoverySave').onclick=()=>{try{
 if(vaultBusy)throw Error('보관함 처리 중');
 const raw=exportQuickRecovery($('quickDraftBody').value,{consent:$('quickRecoveryConsent').checked});
 const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-private-quick-entry.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('quickRecoveryStatus').textContent='작성내용 파일 저장 요청 · 암호화되지 않음 · 기기에서 저장 확인 필요'+(replyParent?' · 본문만 보존됩니다. 원본과 후속 기록 유형은 복원 후 다시 선택하세요.':'');
 }catch(e){$('quickRecoveryStatus').textContent=e.message;}};
$('quickRecoveryFile').onchange=async()=>{quickTable.clear();clearClip();const f=$('quickRecoveryFile').files[0],token=++quickEpoch;$('quickTranscriptFile').value='';try{
 if((photos.pending()||pdf.pending()||audio.pending())||routeChoice.value)throw Error('사진·PDF·음성과 수집 경로를 정리한 후 본문을 복원하세요.');
 if(replyParent)throw Error('기존 원본 연결을 취소한 뒤 복원 파일을 다시 선택하세요. 현재 입력은 유지됩니다.');
 if(vaultBusy||quickComposing||!$('quickRecoveryConsent').checked||$('quickDraftBody').value!==''||!f||f.size>MAX_QUICK_RECOVERY_BYTES)throw Error('빈 입력란·본인 파일·저장/복원 확인 필요');
 let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}catch{throw Error('작성내용 파일을 읽을 수 없습니다. UTF-8 JSON 파일을 확인하고 다시 선택하세요.');}if(token!==quickEpoch||vaultBusy||quickComposing||replyParent||!$('quickRecoveryConsent').checked)return;
 if((photos.pending()||pdf.pending()||audio.pending())||routeChoice.value)throw Error('파일을 읽는 동안 사진·PDF·음성 또는 수집 경로가 변경되었습니다. 정리 후 다시 선택하세요.');
 $('quickDraftBody').value=restoreQuickRecovery(raw,$('quickDraftBody').value,{consent:true});refreshQuickSources();quickSession.sync();
 $('quickRecoveryStatus').textContent='작성내용 복원 · 아직 등록하지 않음 · 출처와 연결 원본은 필요하면 다시 선택하세요.';
 $('quickDraftStatus').textContent='본문만 복원했습니다. 이어 쓰려면 원본의 해당 버전에서 이어 쓰기를 선택하세요.';
 }catch(e){if(token===quickEpoch)$('quickRecoveryStatus').textContent=e.message;}finally{if(token===quickEpoch)$('quickRecoveryFile').value='';}};
function captureDetail(){const draft=Object.fromEntries(keys.map(k=>[k,$(k).value]));draft.tickers=Array.from($('tickers').selectedOptions,o=>o.value);return draft;}
function applyDetail(draft){for(const k of keys)$(k).value=draft[k];for(const o of $('tickers').options)o.selected=draft.tickers.includes(o.value);}
detailSession=mountDetailSessionDraft($('draftForm'),$('detailRecovery'),{
 canUse:()=>!vaultBusy&&editId===null&&!initialContext&&!location.hash,
 isDirty:editorDirty,capture:captureDetail,
 apply:draft=>{resetDetailRecovery();applyDetail(draft);$('status').textContent='상세 초안 복원 · 아직 등록하지 않았습니다.';}
});
window.addEventListener('hashchange',()=>detailSession.scopeChanged());
window.addEventListener('pagehide',()=>detailSession.preserveOnExit());
function resetDetailRecovery(){detailEpoch++;$('detailRecoveryConsent').checked=false;$('detailRecoveryFile').value='';$('detailRecoveryStatus').textContent='';}
$('detailRecoveryConsent').onchange=()=>{detailEpoch++;$('detailRecoveryFile').value='';$('detailRecoveryStatus').textContent='';};
for(const event of ['input','change'])$('draftForm').addEventListener(event,()=>{detailEpoch++;$('detailRecoveryFile').value='';$('detailRecoveryStatus').textContent='';});
$('detailRecoverySave').onclick=()=>{try{
 if(vaultBusy)throw Error('보관함 처리 중');const draft=Object.fromEntries(keys.map(k=>[k,$(k).value]));draft.tickers=Array.from($('tickers').selectedOptions,o=>o.value);
 const raw=exportDetailRecovery(draft,{consent:$('detailRecoveryConsent').checked}),url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-private-detail-entry.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('detailRecoveryStatus').textContent='상세 작성내용 파일 저장 요청 · 암호화되지 않음 · 저장 확인 필요';
 }catch(e){$('detailRecoveryStatus').textContent=e.message;}};
$('detailRecoveryFile').onchange=async()=>{const f=$('detailRecoveryFile').files[0],token=++detailEpoch,initial=editorFingerprint();try{
 if(vaultBusy||editId!==null||editorDirty()||!$('detailRecoveryConsent').checked||!f||f.size>MAX_DETAIL_RECOVERY_BYTES)throw Error('비어 있는 새 초안·본인 파일·복원 확인 필요');
 let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}catch{throw Error('UTF-8 JSON 파일을 확인하고 다시 선택하세요.');}
 if(token!==detailEpoch||vaultBusy||!$('detailRecoveryConsent').checked||editorFingerprint()!==initial)return;
 const draft=restoreDetailRecovery(raw,{consent:true,empty:true});applyDetail(draft);detailSession.sync();
 $('detailRecoveryStatus').textContent='상세 작성내용 복원 · 새 초안 · 아직 등록하지 않음 · 직접 검토 후 등록';
 }catch(e){if(token===detailEpoch)$('detailRecoveryStatus').textContent=e.message;}finally{if(token===detailEpoch)$('detailRecoveryFile').value='';}};
$('brief-useCurrent').onclick=()=>connectCurrentBriefing(records);
$('newDraft').onclick=()=>{if(!vaultBusy&&confirmEditorReplacement())clearEditor();};
$('revise').onclick=()=>{const r=current();if(!r||vaultBusy||!confirmEditorReplacement())return;detailSession.finish();resetDetailRecovery();editId=r.id;for(const k of keys)$(k).value=r[k];for(const o of $('tickers').options)o.selected=r.tickers.includes(o.value);$('editorState').textContent='선택 자료의 새 버전 작성 · 이전 버전 유지';editorBaseline=editorFingerprint();detailSession.scopeChanged();$('title').focus();};
for(const id of ['query','filterTopic','filterTicker'])$(id).addEventListener(id==='query'?'input':'change',display);
$('clearAll').onclick=()=>{if(!confirm('현재 탭의 모든 초안과 AI 요청을 비울까요?'))return;if(vaultBusy)return;const erased=clearMemory();$('status').textContent='현재 탭 비움 · 저장된 보관함은 유지'+(erased?'':' · 임시 저장본 삭제 실패');};
$('makeRequest').onclick=()=>{try{request=caseAIRequest(current(),{requestId:crypto.randomUUID(),includeText:$('includeText').checked,consent:$('aiConsent').checked});response=null;$('aiRaw').value='';$('aiPreview').value=JSON.stringify(request,null,2);$('importResponse').disabled=false;$('appendResponse').disabled=true;$('aiResult').textContent='미리보기 생성 · 사용자가 검토 후 수동 복사';}catch(e){$('aiResult').textContent=e.message;}};
for(const id of ['aiConsent','includeText'])$(id).onchange=()=>{request=null;response=null;$('aiPreview').value='';$('aiRaw').value='';$('importResponse').disabled=true;$('appendResponse').disabled=true;$('aiResult').textContent='전달 옵션 변경 · 요청 다시 생성 필요';};
$('importResponse').onclick=()=>{response=null;$('appendResponse').disabled=true;try{response=parseAIResponse($('aiRaw').value,request);$('aiResult').textContent='형식 확인 완료 · 내용은 미검증\n'+response.summary+'\n반론: '+response.counterargument+'\n검증과제: '+response.verificationSteps;$('appendResponse').disabled=false;}catch(e){$('aiResult').textContent=e.message;}};
$('aiRaw').oninput=()=>{response=null;$('appendResponse').disabled=true;};
$('appendResponse').onclick=()=>{try{const r=current();if(!r||!response||!request)throw Error('응답 검토 필요');records=saveDraft(records,{kind:'ai_response',topic:r.topic,tickers:r.tickers,title:('AI 검토: '+r.title).slice(0,160),body:response.summary,sourceUrl:'',author:'사용자 입력 AI 답변',publishedDate:'',observedDate:r.observedDate,expiresDate:'',evidence:response.verificationSteps,counterargument:response.counterargument},{id:crypto.randomUUID(),now:new Date().toISOString(),related:{id:r.id,version:r.version,requestId:request.requestId}});const added=records.at(-1);display();select(added);$('status').textContent='AI 답변을 별도 미검증 초안으로 등록 · 원본 및 모델 변경 없음';}catch(e){$('aiResult').textContent=e.message;}};
display();

function clearMemory(){quickTable.clear();comparison.clear();photos.clear();pdf.clear();audio.clear();routeChoice.value='';resetReply();thread.replaceChildren();quickComposing=false;resetQuickRecovery();backupEpoch++;$('restoreConsent').checked=false;$('backupFile').value='';clearPeerPattern();clearForecastCaseImport();clearCurrentBriefing();$('quickDraftBody').value='';refreshQuickSources();$('quickDraftStatus').textContent='';records=[];privateReview.reset();selected=null;storedRecords=null;vaultVersion=null;clearEditor();resetExchange();$('selectedDetail').hidden=true;$('selectedTitle').textContent='';$('selectedBody').textContent='';$('versions').replaceChildren();$('makeRequest').disabled=true;display();const detailErased=detailSession.discard(),quickErased=quickSession.discard();return detailErased&&quickErased;}
function setVaultBusy(value){if(value){pdf.cancelPending();audio.cancelRead();resetDetailRecovery();quickEpoch++;backupEpoch++;resetQuickTranscript();$('quickRecoveryFile').value='';$('backupFile').value='';}vaultBusy=value;pdf.refresh();audio.refresh();detailSession.scopeChanged();quickSession.scopeChanged();quickTable.scopeChanged();for(const id of ['vaultOpen','vaultSave','vaultLock'])$(id).disabled=value;}
function takePassword(repeat=false){const pass=$('vaultPass').value,again=$('vaultRepeat').value;$('vaultPass').value='';$('vaultRepeat').value='';if(repeat&&pass!==again)throw Error('암호 확인이 일치하지 않습니다.');return pass;}
$('vaultOpen').onclick=async()=>{if(vaultBusy)return;const token=++vaultGeneration;try{if(records.length)throw Error('현재 기록을 먼저 저장 또는 백업하고 탭을 잠그세요.');if(editorDirty())throw Error('작성 중인 상세 입력을 먼저 등록하거나 새 초안으로 정리하세요.');const initialEditor=editorFingerprint(),pass=takePassword();const raw=readVault();if(!raw)throw Error('저장된 보관함 없음');setVaultBusy(true);$('vaultStatus').textContent='보관함 여는 중';const loaded=await decryptKnowledge(raw,pass);if(token!==vaultGeneration||records.length||readVault()!==raw||editorFingerprint()!==initialEditor)throw Error('기록·작성내용 또는 보관함 변경 · 작성내용 보존 후 다시 열기');records=loaded;vaultVersion=raw;storedRecords=records;clearEditor();display();$('vaultStatus').textContent='보관함 열림 · '+records.length+'개 버전';}catch(e){$('vaultStatus').textContent=e.message||'보관함을 열 수 없습니다. 암호 확인';}finally{setVaultBusy(false);}};
$('vaultSave').onclick=async()=>{if(vaultBusy)return;try{if(!records.length)throw Error('저장할 기록 없음');const pass=takePassword(true),snapshot=records;const expected=vaultVersion;setVaultBusy(true);$('vaultStatus').textContent='암호화 저장 중';vaultVersion=await saveVault(snapshot,pass,expected);storedRecords=snapshot;$('vaultStatus').textContent=records===snapshot?'암호화 저장 완료 · '+snapshot.length+'개 버전':'이전 상태 저장 완료 · 추가 변경 다시 저장 필요';}catch(e){$('vaultStatus').textContent=e.message||'암호화 저장 실패';}finally{setVaultBusy(false);}};
$('vaultLock').onclick=()=>{if(vaultBusy)return;if((comparison.dirty()||photos.active()||pdf.active()||audio.active()||(records.length&&records!==storedRecords)||$('quickDraftBody').value!==''||editorDirty())&&!confirm('저장하지 않은 현재 탭 기록과 작성내용을 비울까요? 기존 암호화 보관함은 유지됩니다.'))return;++vaultGeneration;takePassword();const erased=clearMemory();$('vaultStatus').textContent='현재 탭 잠김 · 저장된 보관함은 유지'+(erased?'':' · 임시 저장본 삭제 실패');};
window.addEventListener('storage',e=>{if(e.key===VAULT_KEY)$('vaultStatus').textContent='다른 탭에서 보관함 변경 · 백업 후 다시 열기';});
$('backupConsent').onchange=display;$('restoreConsent').onchange=()=>{backupEpoch++;$('backupFile').value='';display();};
$('backupSave').onclick=()=>{try{const raw=exportBackup(records,{consent:$('backupConsent').checked}),url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-private-knowledge-backup.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('backupStatus').textContent='사용자 기기 저장용 파일 생성 · 연구 본문 포함 · 사진·PDF 원본 제외 · 안전한 위치에 보관하세요.';}catch(e){$('backupStatus').textContent=e.message;}};
$('backupFile').onchange=async()=>{const f=$('backupFile').files[0],token=++backupEpoch;try{if(vaultBusy||!f||f.size>MAX_BACKUP_BYTES||!$('restoreConsent').checked)throw Error('백업 크기 또는 복원 확인 필요');if(editId!==null||editorDirty())throw Error('작성 중인 상세 입력을 먼저 보존하세요');const snapshot=JSON.stringify(keys.map(k=>$(k).value).concat([Array.from($('tickers').selectedOptions,o=>o.value),$('quickDraftBody').value,editId]));const raw=await f.text();if(token!==backupEpoch||vaultBusy||!$('restoreConsent').checked)return;if(snapshot!==JSON.stringify(keys.map(k=>$(k).value).concat([Array.from($('tickers').selectedOptions,o=>o.value),$('quickDraftBody').value,editId])))throw Error('입력 내용이 변경됨 · 작성내용 보존 후 다시 복원하세요');records=restoreBackup(raw,records,{consent:true});clearEditor();resetExchange();selected=null;$('selectedDetail').hidden=true;$('makeRequest').disabled=true;$('restoreConsent').checked=false;display();$('backupStatus').textContent='현재 탭에 '+records.length+'개 버전 복원 · 모두 비공개 미검증 · 서버 저장 없음';}catch(e){if(token===backupEpoch)$('backupStatus').textContent=e.message;}finally{if(token===backupEpoch)$('backupFile').value='';}};

let fkiEpoch=0,fkiPacket=null;
function clearForecastCaseImport(){
 ++fkiEpoch;fkiPacket=null;$('fkiConsent').checked=false;$('fkiFile').value='';$('fkiFile').disabled=true;$('fkiAdd').disabled=true;$('fkiPreview').textContent='';$('fkiStatus').textContent='';
}
$('fkiClear').onclick=clearForecastCaseImport;
$('fkiConsent').onchange=()=>{++fkiEpoch;fkiPacket=null;$('fkiFile').value='';$('fkiFile').disabled=!$('fkiConsent').checked;$('fkiAdd').disabled=true;$('fkiPreview').textContent='';$('fkiStatus').textContent='';};
$('fkiFile').onchange=async()=>{
 const f=$('fkiFile').files[0],token=++fkiEpoch;fkiPacket=null;$('fkiFile').value='';$('fkiAdd').disabled=true;$('fkiPreview').textContent='';$('fkiStatus').textContent='';
 try{if(!f||f.size>32000||!$('fkiConsent').checked||vaultBusy)throw Error('본인 파일 및 크기 확인');const raw=JSON.parse(await f.text());if(token!==fkiEpoch||!$('fkiConsent').checked||vaultBusy)return;if(raw?.format===PATTERN_CASE_FORMAT){
 const r=readPatternCase(raw,{consent:true,asOf:new Date().toISOString()}),c=r.packet.case,x=c.selected;fkiPacket=r.packet;
 $('fkiPreview').textContent=[researchIndexLabel(c.ticker)+' · 유사 사례 '+x.rank+'/'+c.matchCount,...patternPeriodLines(c),'수익률 '+x.forwardReturnPct.toFixed(2)+'% · 최대낙폭 '+x.maxDrawdownPct.toFixed(2)+'%',c.context?'기관·위험 시점 요약 5개':'기관·위험자료 미연결','원문 및 URL 제외 · 독립 검증 없음 · 자동 공유 없음'].join('\n');
 $('fkiAdd').disabled=false;$('fkiStatus').textContent='패턴 요약 형식 확인 완료 · 등록 전 검토';return;
 }
 if(raw?.format===INSTITUTION_CASE_FORMAT){
 const r=readInstitutionCase(raw,{consent:true,asOf:new Date().toISOString()}),c=r.packet.case,s=c.source;fkiPacket=r.packet;
 $('fkiPreview').textContent=[c.kind==='statement'?s.institution+' · '+researchIndexLabel(s.ticker)+' · '+s.target+' · '+(s.value??'정성 원문 제외'):s.form+' · CIK '+s.cik+' · '+s.period+' · 보고항목 '+s.reportedLineCount+'건 (보유내역 제외)','최초 확보 '+c.rootId+' / 선택 '+c.archiveId+' / 선행 '+(c.previousId??'없음'),'출처 후보 '+(c.sourceUrl||'미전달'),'독립 원본·권리·계보 검증 없음 · 자동 공유 없음'].join('\n');
 $('fkiAdd').disabled=false;$('fkiStatus').textContent='기관 사례 형식 확인 완료 · 등록 전 검토';return;
 }
 const r=readForecastCase(raw,{asOf:new Date().toISOString()}),c=r.packet.case;fkiPacket=r.packet;
 $('fkiPreview').textContent=[researchIndexLabel(c.ticker)+' · '+c.mode+' · '+researchModelLabel(c.modelId)+' v'+c.version,'예측 기준일 '+c.baseDate+' → 목표일 '+c.targetDate,'예측 '+c.predictedClose+' / 관측 '+c.observedClose+' · 오차 '+r.errorPoints.toFixed(2)+' 포인트 · '+(r.directionMatch?'방향 적중':'방향 불일치'),'독립 검증 없음 · 사후 연구용'].join('\n');$('fkiAdd').disabled=false;$('fkiStatus').textContent='형식 확인 완료 · 등록 전 검토';
 }catch(e){if(token===fkiEpoch)$('fkiStatus').textContent='등록 보류: '+e.message;}
};
$('fkiAdd').onclick=()=>{try{if(!fkiPacket||!$('fkiConsent').checked||vaultBusy)throw Error('사례 및 등록 조건 확인');const append=fkiPacket.format===PATTERN_CASE_FORMAT?appendPatternCase:fkiPacket.format===INSTITUTION_CASE_FORMAT?appendInstitutionCase:appendForecastCase;const r=append(records,fkiPacket,{consent:true,id:crypto.randomUUID(),now:new Date().toISOString()});records=r.records;display();select(records.find(x=>x.id===r.id&&x.version===1));$('fkiStatus').textContent=r.duplicate?'동일 사례 이미 등록됨 · 중복 없음':'비공개 연구노트 등록 · 서버 전송 없음';}catch(e){$('fkiStatus').textContent='등록 보류: '+e.message;}};

import {mountMissingReports} from './important-missing-reports.mjs';
mountMissingReports(document.getElementById('knowledgeBriefing'));
