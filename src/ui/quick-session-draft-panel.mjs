import {readQuickSession,writeQuickSession,discardQuickSession} from '../analysis/quick-session-draft.mjs';

export function mountQuickSessionDraft(body,{canUse=()=>true,onRestore=()=>{}}={}){
 const scope=location.pathname;
 // Access itself may throw when storage is blocked.
 const storage={getItem:k=>sessionStorage.getItem(k),setItem:(k,v)=>sessionStorage.setItem(k,v),removeItem:k=>sessionStorage.removeItem(k)};
 const panel=document.createElement('details');
 panel.dataset.sessionDraft='';
 panel.innerHTML='<summary>화면 이동 전 본문 임시 저장</summary><p>선택한 경우에만 현재 탭에 본문을 암호화 없이 저장합니다. 마지막 저장 2시간 후 열 때 삭제하며 탭 복제 시 복사될 수 있습니다. 민감한 정보는 입력하지 마세요. 사진·연결 정보·등록한 글은 저장하지 않습니다.</p><label class="check"><input type="checkbox" autocomplete="off"> 현재 탭에서 작성 중인 본문 임시 저장</label><button type="button" data-restore-session>저장한 본문 복원</button><button type="button" data-erase-session>임시 저장본 지우기</button><p role="status"></p>';
 body.after(panel);
 const allow=panel.querySelector('input'),restore=panel.querySelector('[data-restore-session]'),erase=panel.querySelector('[data-erase-session]'),note=panel.querySelector('[role=status]');
 let active=false,composing=false;
 const blocked='임시 저장소를 사용할 수 없습니다. 작성 중인 본문을 파일로 보관하세요.';
 function render(message=''){
  const saved=readQuickSession(storage,scope);
  allow.checked=active;allow.disabled=!active&&(!canUse()||saved.status==='available'||saved.status==='unavailable');
  restore.disabled=!canUse()||composing||body.value!==''||active||saved.status!=='available';
  erase.disabled=saved.status!=='available'&&saved.status!=='unavailable'&&!active;
  note.textContent=message||(saved.status==='available'?'임시 저장한 본문이 있습니다. 빈 입력란에서 직접 복원할 수 있습니다.':saved.status==='expired'?'임시 저장 시간이 지나 삭제했습니다.':saved.status==='invalid'?'손상된 임시 저장본을 지웠습니다.':saved.status==='unavailable'?blocked:'현재 저장된 본문 없음');
 }
 function discard(message=''){
  active=false;
  const result=discardQuickSession(storage,scope);
  render(result.status==='empty'?message:'임시 저장본 삭제 실패 · 브라우저 탭을 닫거나 저장소를 직접 확인하세요.');
  return result.status==='empty';
 }
 function sync(){
  if(!active){render();return;}
  if(!canUse()){discard('사진 또는 연결 정보가 있는 작성내용은 자동 보존하지 않습니다. 본문은 현재 입력란에 유지됩니다.');return;}
  if(composing)return;
  const result=writeQuickSession(storage,scope,body.value,{consent:true});
  render(result.status==='saved'?'현재 본문 임시 저장 완료':result.status==='empty'?'빈 입력란 · 저장본 없음':result.status==='invalid'?'현재 본문 저장 실패 · 1~5,000자로 입력하세요. 이전 저장본이 남을 수 있습니다.':blocked);
 }
 allow.onchange=()=>{
  if(!allow.checked){discard('임시 저장 해제 · 입력란은 유지됩니다.');return;}
  const saved=readQuickSession(storage,scope);
  if(!canUse()||saved.status==='available'||saved.status==='unavailable'){render();return;}
  active=true;sync();
 };
 restore.onclick=()=>{
  if(!canUse()||composing||active||body.value!=='')return;
  const saved=readQuickSession(storage,scope);
  if(saved.status!=='available'){render();return;}
  if(!discard())return;
  body.value=saved.body;onRestore();render('본문 복원 완료 · 아직 등록하지 않았습니다. 다시 임시 저장하려면 선택하세요.');body.focus();
 };
 erase.onclick=()=>discard('임시 저장본 삭제 · 입력란은 유지됩니다.');
 body.addEventListener('compositionstart',()=>{composing=true;render();});
 body.addEventListener('compositionend',()=>{composing=false;sync();});
 body.addEventListener('input',sync);
 function scopeChanged(){if(active&&!canUse())discard('연결 정보 또는 사진이 있는 작성내용은 파일로 보관하세요. 입력란은 유지됩니다.');else render();}
 function hasSavedCurrent(){const saved=readQuickSession(storage,scope);return !composing&&canUse()&&saved.status==='available'&&saved.body===body.value;}
 function preserveOnExit(){if(active&&!composing)sync();active=false;allow.checked=false;}
 // On revisit, offer restoration without inserting any text automatically.
 window.addEventListener('pageshow',()=>render());
 render();
 return {sync,discard,finish:()=>{if(active)return discard();render();return true;},scopeChanged,hasSavedCurrent,preserveOnExit,refresh:render};
}
