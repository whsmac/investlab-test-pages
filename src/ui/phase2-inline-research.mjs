// Same local record and backup format as the knowledge center. No automatic persistence.
import {saveQuickDraft} from '../analysis/knowledge-drafts.mjs';
import {exportBackup} from '../analysis/knowledge-backup.mjs';

export function attachInlineResearch(trigger){
 let records=[],composing=false;
 const dialog=document.createElement('dialog');
 dialog.className='phase2-inline-research';
 dialog.setAttribute('aria-labelledby','inlineResearchTitle');
 dialog.innerHTML=`
  <button type="button" data-close>닫기</button>
  <h2 id="inlineResearchTitle">간편 연구자료 등록</h2>
  <p>현재 화면에만 남습니다. 화면 이동·새로고침 전에 등록한 글을 파일로 보관하세요. 계좌정보와 비밀번호는 입력하지 마세요.</p>
  <label for="inlineResearchBody">연구 내용 (최대 5,000자)</label>
  <textarea id="inlineResearchBody" autocomplete="off" spellcheck="false" rows="5"></textarea>
  <button type="button" data-add>비공개 초안 등록</button>
  <p role="status"></p>
  <section hidden>
   <h3>이 화면에서 등록한 글</h3>
   <div data-list></div>
   <p>등록한 글 전체를 암호화하지 않은 파일로 저장합니다. 지식센터의 비어 있는 탭에서 복원할 수 있습니다.</p>
   <label><input type="checkbox" autocomplete="off"> 원문 전체 저장에 동의합니다</label>
   <button type="button" data-download disabled>등록한 글 저장</button>
  </section>
  <button type="button" data-clear>작성 중인 글과 등록한 글 모두 지우기</button>`;
 const get=s=>dialog.querySelector(s);
 const body=get('textarea'),status=get('[role=status]'),list=get('[data-list]');
 const consent=get('input'),download=get('[data-download]');
 const reset=()=>{consent.checked=false;download.disabled=true;};
 const clear=()=>{
  records=[];body.value='';composing=false;status.textContent='';
  list.replaceChildren();get('section').hidden=true;reset();
 };
 trigger.setAttribute('aria-haspopup','dialog');
 trigger.onclick=()=>{
  if(!dialog.isConnected)document.body.append(dialog);
  reset();dialog.showModal();dialog.scrollTop=0;body.focus();
 };
 get('[data-close]').onclick=()=>dialog.close();
 dialog.onclose=()=>{if(!dialog.open){reset();composing=false;dialog.remove();}};
 body.addEventListener('compositionstart',()=>{composing=true;});
 body.addEventListener('compositionend',()=>{composing=false;});
 get('[data-add]').onclick=()=>{
  if(composing){status.textContent='글자 입력을 마친 뒤 등록하세요.';return;}
  if(!body.value.trim()||body.value.length>5000){status.textContent='내용을 1~5,000자로 입력하세요.';return;}
  try{
   records=saveQuickDraft(records,body.value,{id:crypto.randomUUID(),now:new Date().toISOString()});
   const record=records.at(-1),entry=document.createElement('details');
   const title=document.createElement('summary'),text=document.createElement('p');
   title.textContent=record.title;text.textContent=record.body;
   entry.append(title,text);list.prepend(entry);get('section').hidden=false;
   body.value='';reset();status.textContent=records.length+'건 등록 · 미검증 · 서버 전송 없음';
  }catch(error){status.textContent=error.message;}
 };
 consent.onchange=()=>{download.disabled=!consent.checked;};
 download.onclick=()=>{
  if(!consent.checked||!records.length)return;
  try{
   const raw=exportBackup(records,{consent:consent.checked});
   const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
   const link=document.createElement('a');
   link.href=url;link.download='INVESTLAB-private-knowledge-backup.json';
   dialog.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   status.textContent='등록한 글 '+records.length+'건의 파일을 만들었습니다. 기기에서 저장 여부를 확인하세요.';
  }catch(error){status.textContent=error.message;}finally{reset();}
 };
 get('[data-clear]').onclick=()=>{
  if(!confirm('이 화면의 작성 중인 글과 등록한 글을 모두 지울까요?'))return;
  clear();status.textContent='이 화면의 글을 지웠습니다.';body.focus();
 };
 window.addEventListener('beforeunload',event=>{
  if(records.length||body.value.trim()){event.preventDefault();event.returnValue=true;}
 });
 window.addEventListener('pagehide',()=>{dialog.close();clear();dialog.remove();});
}
