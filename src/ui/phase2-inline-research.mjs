import {mountQuickSourcePicker} from './quick-source-picker.mjs';
import {mountKnowledgeAudio} from './knowledge-audio-attachment.mjs';
import {currentExactResearchAnchorContext} from './knowledge-exact-lookup.mjs';
import {appendPrivateQueryReference,declaredExactPrivateResearchContext} from '../analysis/knowledge-research-reference.mjs';
import {mountKnowledgePdf} from './knowledge-pdf-attachment.mjs';
import {mountKnowledgePhotos} from './knowledge-photos.mjs';
// Same local record and backup format as the knowledge center; explicit tab-local draft opt-in.
import {mountQuickSessionDraft} from './quick-session-draft-panel.mjs';
import {mountKnowledgeTableImport} from './knowledge-table-import.mjs';
import {saveQuickDraft,COLLECTION_ROUTES} from '../analysis/knowledge-drafts.mjs';
import {exportBackup,exportQuickRecoveryWithMetadata,restoreQuickRecoveryWithMetadata,MAX_QUICK_RECOVERY_BYTES} from '../analysis/knowledge-backup.mjs';

export function attachInlineResearch(trigger){
 let records=[],composing=false;
 const dialog=document.createElement('dialog');
 dialog.className='phase2-inline-research';
 dialog.setAttribute('aria-labelledby','inlineResearchTitle');
 dialog.innerHTML=`
  <button type="button" data-close>닫기</button>
  <h2 id="inlineResearchTitle">간편 연구자료 등록</h2>
  <p>등록한 글은 현재 화면에만 남으므로 화면 이동·새로고침 전에 파일로 보관하세요. 사진·PDF·음성 원본은 파일에 포함되지 않습니다. 계좌정보와 비밀번호는 입력하지 마세요.</p>
  <p>다른 앱에서 링크를 복사한 뒤 본문에 붙여넣으세요. 공개 HTTPS 주소를 한 줄에 하나씩 넣으면 출처를 선택할 수 있으며 링크는 열지 않습니다.</p>
  <label for="inlineResearchBody">연구 내용 (최대 5,000자)</label>
  <textarea id="inlineResearchBody" autocomplete="off" spellcheck="false" rows="5"></textarea>
  <div data-inline-context hidden>
   <label>현재 공개 연구 조회조건<select data-inline-context-select aria-label="연결할 현재 연구 조회조건"></select></label>
   <p data-inline-context-description class="muted"></p>
   <button type="button" data-inline-context-add disabled>현재 조회조건 본문에 연결</button>
  </div>
  <button type="button" data-add>비공개 초안 등록</button>
  <p role="status"></p>
  <details data-recovery>
   <summary>작성 중인 글 저장·복원</summary>
   <p>등록 전 본문과 직접 선택한 출처·수집 경로를 저장합니다. 사진·PDF·음성 원본은 포함하지 않습니다. 암호화되지 않으므로 본인 기기에서만 이용하세요.</p>
   <label><input type="checkbox" autocomplete="off"> 본인 작성내용 파일 저장·복원 확인</label>
   <button type="button" data-save-body disabled>작성 중인 글 저장</button>
   <label>빈 입력란에 작성내용 복원<input type="file" accept=".json,application/json" disabled></label>
   <p role="status"></p>
  </details>
  <section data-records-section hidden>
   <h3>이 화면에서 등록한 글</h3>
   <div data-list></div>
   <p>등록한 글 전체를 암호화하지 않은 파일로 저장합니다. 사진·PDF·음성 원본은 제외됩니다. 지식센터의 비어 있는 탭에서 복원할 수 있습니다.</p>
   <label><input type="checkbox" data-records-consent autocomplete="off"> 원문 전체 저장에 동의합니다</label>
   <button type="button" data-download disabled>등록한 글 저장</button>
  </section>
  <button type="button" data-clear>작성 중인 글과 등록한 글 모두 지우기</button>`;
 const get=s=>dialog.querySelector(s);
 const body=get('textarea'),status=get('[role=status]'),list=get('[data-list]');
 const recordsSection=get('[data-records-section]'),consent=get('[data-records-consent]'),download=get('[data-download]');
 const contextPanel=get('[data-inline-context]'),contextSelect=get('[data-inline-context-select]'),contextDescription=get('[data-inline-context-description]'),contextAdd=get('[data-inline-context-add]');
 let contextChoices=new Map();
 function liveContexts(){
  const candidates=['commonResearchEntry','fvComposeLink','edOpinionLink'].map(id=>currentExactResearchAnchorContext(document.getElementById(id))).filter(Boolean);
  return new Map(candidates.map(x=>[x.reference,x]));
 }
 function describeContext(){
  const x=contextChoices.get(contextSelect.value);contextAdd.disabled=!x;
  contextDescription.textContent=x?x.description.replace(/\n/g,' · '):'연결할 조회조건을 선택하세요. 원자료·실제 성과는 미검증입니다.';
 }
 function refreshContext(){
  const prior=contextSelect.value;contextChoices=liveContexts();contextPanel.hidden=!contextChoices.size;contextSelect.replaceChildren();
  if(!contextChoices.size){contextAdd.disabled=true;contextDescription.textContent='';return;}
  contextSelect.add(new Option('선택하지 않음',''));
  for(const x of contextChoices.values())contextSelect.add(new Option((x.kind==='event'?'사건번호':'조회조건')+' · '+x.ticker+' · '+(x.description.split('\n')[1]??'공개 좌표'),x.reference));
  contextSelect.value=contextChoices.has(prior)?prior:contextChoices.size===1?[...contextChoices.keys()][0]:'';
  describeContext();
 }
 contextSelect.onchange=describeContext;
 contextAdd.onclick=()=>{
  if(!dialog.open||composing)return;
  const x=contextChoices.get(contextSelect.value),live=liveContexts();
  if(!x||!live.has(x.reference)){refreshContext();status.textContent='조회조건 변경 · 다시 확인하세요. 본문은 유지했습니다.';return;}
  const r=appendPrivateQueryReference(body.value,x);
  if(r.status==='added'){body.value=r.body;body.dispatchEvent(new Event('input',{bubbles:true}));}
  status.textContent={added:'조회조건을 명시했습니다. 아직 미등록입니다.',same:'이미 같은 조회조건을 명시했습니다.',conflict:'기존 조회조건 참조가 있습니다. 직접 확인하세요.',empty:'연구 본문을 먼저 작성하세요.','too-long':'본문 5,000자 한도'}[r.status]||'조회조건 연결 보류';
 };
 function downloadFile(raw,name){
   const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
   const link=document.createElement('a');
   link.href=url;link.download=name;
   dialog.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const panel=get('[data-recovery]'),allow=get('[data-recovery] input[type=checkbox]');
 const save=get('[data-save-body]'),file=get('input[type=file]'),note=get('[data-recovery] p[role=status]');
 let epoch=0,table=null,session=null,photos=null,pdf=null,audio=null;
 const routeLabel=document.createElement('label'),route=document.createElement('select');
 route.id='inlineQuickRoute';routeLabel.htmlFor=route.id;routeLabel.textContent='수집 경로 (선택)';
 route.style.cssText='width:100%;max-width:100%;min-width:0;min-height:48px;font-size:17px';
 route.add(new Option('지정하지 않음',''));for(const name of COLLECTION_ROUTES)route.add(new Option(name,name));
 routeLabel.append(route);body.before(routeLabel);
 const source=mountQuickSourcePicker(body,{id:'inlineQuickSource',onChange:()=>{session?.scopeChanged();table?.scopeChanged();}});
 route.onchange=()=>{session?.scopeChanged();table?.scopeChanged();cancelRead();};
 function clearMetadata(){route.value='';source.clear();}

 function cancelRead(){
  epoch++;file.value='';note.textContent='';
  save.disabled=file.disabled=!allow.checked;
 }
 const reset=()=>{
  table?.clear();consent.checked=false;download.disabled=true;
  allow.checked=false;cancelRead();panel.open=false;
 };
 allow.onchange=()=>{table?.clear();cancelRead();};
 body.addEventListener('input',()=>{cancelRead();source.refresh();});
 panel.addEventListener('toggle',()=>{if(!panel.open){allow.checked=false;cancelRead();}});
 save.onclick=()=>{
  if(!allow.checked||composing)return;
  try{
   downloadFile(exportQuickRecoveryWithMetadata(body.value,{consent:true,sourceUrl:source.select.value,route:route.value}),'INVESTLAB-quick-entry.json');
   allow.checked=false;cancelRead();note.textContent='본문 파일 저장 요청 · 기기에서 저장 여부를 확인하세요.';
  }catch{note.textContent='작성 중인 글을 확인하고 다시 저장하세요. 본문은 1~5,000자까지 가능합니다.';}
 };
 file.onchange=async()=>{
  table?.clear();const selected=file.files[0],token=++epoch;
  file.value='';
  if(!selected)return;
  if(!allow.checked||body.value!==''||route.value||source.select.value||composing||(photos.pending()||pdf?.pending()||audio?.pending())){note.textContent='작성 중인 글을 먼저 보관하고 출처·수집 경로를 해제한 빈 입력란에서 다시 선택하세요.';return;}
  try{
   if(selected.size>MAX_QUICK_RECOVERY_BYTES)throw Error();
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
   if(token!==epoch||!dialog.open||!panel.open||!allow.checked||route.value||source.select.value||composing||(photos.pending()||pdf?.pending()||audio?.pending()))return;
   const draft=restoreQuickRecoveryWithMetadata(raw,body.value,{consent:true});body.value=draft.body;source.refresh();source.select.value=draft.sourceUrl;source.refresh();route.value=draft.route;session.sync();table.scopeChanged();
   allow.checked=false;cancelRead();note.textContent='본문 복원 완료 · 출처·수집 경로는 다시 확인하세요. 아직 등록하지 않았습니다.';
   body.focus();
  }catch{
   if(token===epoch)note.textContent='작성내용 파일을 열 수 없습니다. 임시 저장한 JSON 파일을 다시 선택하세요.';
  }
 };
 photos=mountKnowledgePhotos(body,null,()=>!dialog.open||composing,()=>{
  if(photos?.pending())cancelRead();
  session?.scopeChanged();table?.scopeChanged();
 },{requireConsent:true});
 pdf=mountKnowledgePdf(body,null,()=>!dialog.open||composing,()=>{if(pdf?.pending())cancelRead();session?.scopeChanged();table?.scopeChanged();});
 audio=mountKnowledgeAudio(body,null,()=>!dialog.open||composing,()=>{if(audio?.pending())cancelRead();session?.scopeChanged();table?.scopeChanged();});
 session=mountQuickSessionDraft(body,{canUse:()=>!route.value&&!source.select.value&&!(photos.pending()||pdf?.pending()||audio?.pending()),onRestore:()=>{clearMetadata();table?.clear();allow.checked=false;cancelRead();}});
 table=mountKnowledgeTableImport(body,{
  canUse:()=>dialog.open&&!composing&&!route.value&&!source.select.value&&!(photos.pending()||pdf?.pending()||audio?.pending()),
  begin:()=>{allow.checked=false;cancelRead();return epoch;},valid:t=>t===epoch,
  onTransfer:text=>{body.value=text;body.dispatchEvent(new Event('input',{bubbles:true}));status.textContent='선택한 표 본문 · 미등록';body.focus();}
 });
 const clear=(discard=true)=>{
  records=[];body.value='';clearMetadata();photos.clear();pdf.clear();audio.clear();
  const erased=!discard||session.discard();composing=false;status.textContent='';
  list.replaceChildren();recordsSection.hidden=true;reset();return erased;
 };
 trigger.setAttribute('aria-haspopup','dialog');
 trigger.onclick=()=>{
  if(!dialog.isConnected)document.body.append(dialog);
  reset();source.refresh();session.refresh();refreshContext();dialog.showModal();pdf.refresh();audio.refresh();dialog.scrollTop=0;body.focus();
 };
 get('[data-close]').onclick=()=>dialog.close();
 dialog.onclose=()=>{if(!dialog.open){photos.cancelPendingRead();pdf.cancelPending();audio.cancelRead();reset();composing=false;dialog.remove();}};
 body.addEventListener('compositionstart',()=>{composing=true;audio.cancelRead();table.scopeChanged();});
 body.addEventListener('compositionend',()=>{composing=false;source.refresh();audio.refresh();});
 get('[data-add]').onclick=()=>{
  if(composing||photos.busy()||pdf.busy()||audio.busy()){status.textContent='글자 입력과 사진·PDF·음성 확인을 마친 뒤 등록하세요.';return;}
  if(!body.value.trim()||body.value.length>5000){status.textContent='내용을 1~5,000자로 입력하세요.';return;}
  try{
   pdf.prepare();audio.prepare();const context=declaredExactPrivateResearchContext(body.value);records=saveQuickDraft(records,body.value,{id:crypto.randomUUID(),now:new Date().toISOString(),sourceUrl:source.select.value,route:route.value,...(context?{topic:'market',tickers:[context.ticker]}:{})});
   const record=records.at(-1),entry=document.createElement('details');
   const title=document.createElement('summary'),text=document.createElement('p');
   title.textContent=record.title;text.textContent=record.body;
   const details=document.createElement('div');details.dataset.inlineSourceMetadata='';details.textContent='출처: '+(record.sourceUrl||'미입력')+' · '+(record.evidence||'수집 경로 미지정');
   entry.append(title,text,details);if(photos.register(record)){const area=document.createElement('div');area.dataset.researchPhotos='';entry.append(area);photos.renderFor(record,area);}pdf.register(record);const pdfArea=document.createElement('div');entry.append(pdfArea);pdf.renderFor(record,pdfArea,()=>dialog.open&&entry.isConnected);audio.register(record);const audioArea=document.createElement('div');audioArea.dataset.researchAudio='';entry.append(audioArea);audio.renderFor(record,audioArea,()=>dialog.open&&entry.isConnected);list.prepend(entry);recordsSection.hidden=false;
   body.value='';clearMetadata();const erased=session.finish();reset();status.textContent=records.length+'건 등록 · 미검증 · 서버 전송 없음'+(erased?'':' · 임시 저장본 삭제 실패');
  }catch(error){status.textContent=error.message;}
 };
 consent.onchange=()=>{download.disabled=!consent.checked;};
 download.onclick=()=>{
  if(!consent.checked||!records.length)return;
  try{
   const raw=exportBackup(records,{consent:consent.checked});
   downloadFile(raw,'INVESTLAB-private-knowledge-backup.json');
   status.textContent='등록한 글 '+records.length+'건의 파일을 만들었습니다. 기기에서 저장 여부를 확인하세요. 사진·PDF·음성 원본은 제외됩니다.';
  }catch(error){status.textContent=error.message;}finally{reset();}
 };
 get('[data-clear]').onclick=()=>{
  if(!confirm('이 화면의 작성 중인 글과 등록한 글을 모두 지울까요?'))return;
  const erased=clear();status.textContent=erased?'이 화면의 글을 지웠습니다.':'현재 입력은 지웠으나 임시 저장본 삭제에 실패했습니다.';body.focus();
 };
 window.addEventListener('beforeunload',event=>{
  if(records.length||photos.active()||pdf.active()||audio.active()||(body.value!==''&&!session.hasSavedCurrent())){event.preventDefault();event.returnValue=true;}
 });
 window.addEventListener('pagehide',()=>{session.preserveOnExit();dialog.close();clear(false);dialog.remove();});
}
