import {readDetailSession,writeDetailSession,discardDetailSession} from '../analysis/detail-session-draft.mjs';
import {exportDetailRecovery} from '../analysis/knowledge-backup.mjs';

export function mountDetailSessionDraft(form,anchor,{canUse,isDirty,capture,apply}){
 const scope=location.pathname;
 const storage={getItem:k=>sessionStorage.getItem(k),setItem:(k,v)=>sessionStorage.setItem(k,v),removeItem:k=>sessionStorage.removeItem(k)};
 const panel=document.createElement('details');panel.id='detailSessionDraft';
 panel.innerHTML='<summary>상세 작성내용 임시 저장</summary><p>선택한 경우에만 새 상세 초안의 입력 항목을 현재 탭에 암호화 없이 저장합니다. 마지막 저장 2시간 후 열 때 삭제하며 탭 복제 시 복사될 수 있습니다. 민감정보·자격증명은 입력하지 마세요. 기존 자료의 수정본, 연결 문맥, 사진이나 등록한 글은 저장하지 않습니다.</p><label class="check"><input id="detailSessionConsent" type="checkbox" autocomplete="off"> 현재 탭에서 새 상세 초안 임시 저장</label><button type="button" id="detailSessionRestore">저장한 상세 초안 복원</button><button type="button" id="detailSessionErase">상세 임시 저장본 지우기</button><p id="detailSessionStatus" role="status"></p>';
 anchor.after(panel);
 const $=id=>panel.querySelector('#'+id),allow=$('detailSessionConsent'),restore=$('detailSessionRestore'),erase=$('detailSessionErase'),status=$('detailSessionStatus');
 let active=false,composing=false;
 const unavailable='임시 저장소를 사용할 수 없습니다. 상세 작성내용 파일 저장을 이용하세요.';
 function refresh(message=''){
  const saved=readDetailSession(storage,scope);
  allow.checked=active;
  allow.disabled=!active&&(!canUse()||saved.status==='available'||saved.status==='unavailable');
  restore.disabled=!canUse()||isDirty()||active||composing||saved.status!=='available';
  erase.disabled=!active&&!['available','unavailable'].includes(saved.status);
  status.textContent=message||(saved.status==='available'?'저장한 새 상세 초안이 있습니다. 빈 새 초안에서 직접 복원하세요.':saved.status==='expired'?'임시 저장 시간이 지나 삭제했습니다.':saved.status==='invalid'?'손상된 임시 저장본을 지웠습니다.':saved.status==='unavailable'?unavailable:'현재 저장한 상세 초안 없음');
 }
 function discard(message=''){
  active=false;const result=discardDetailSession(storage,scope);
  refresh(result.status==='empty'?message:'상세 임시 저장 삭제 실패 · 브라우저 탭을 닫거나 저장소를 직접 확인하세요.');
  return result.status==='empty';
 }
 function sync(){
  if(!active){refresh();return;}
  if(!canUse()){discard('작성 조건이 변경되어 임시 저장을 해제했습니다. 현재 입력은 유지됩니다.');return;}
  if(composing)return;
  const result=writeDetailSession(storage,scope,isDirty()?capture():null,{consent:true});
  refresh(result.status==='saved'?'현재 상세 초안 임시 저장 완료':result.status==='empty'?'빈 새 초안 · 저장본 없음':result.status==='invalid'?'상세 입력의 형식 또는 길이를 확인하세요. 이전 저장본이 남을 수 있습니다.':unavailable);
 }
 allow.onchange=()=>{
  if(!allow.checked){discard('상세 임시 저장 해제 · 입력은 유지됩니다.');return;}
  const saved=readDetailSession(storage,scope);
  if(!canUse()||saved.status==='available'||saved.status==='unavailable'){refresh();return;}
  active=true;sync();
 };
 restore.onclick=()=>{
  if(!canUse()||isDirty()||composing||active)return;
  const saved=readDetailSession(storage,scope);
  if(saved.status!=='available'){refresh();return;}
  if(!discard())return;
  apply(saved.draft);refresh('상세 초안 복원 완료 · 아직 미등록입니다. 다시 임시 저장하려면 선택하세요.');
  form.querySelector('#title')?.focus();
 };
 erase.onclick=()=>discard('상세 임시 저장본 삭제 · 입력은 유지됩니다.');
 form.addEventListener('compositionstart',()=>{composing=true;refresh();});
 form.addEventListener('compositionend',()=>{composing=false;sync();});
 for(const event of ['input','change'])form.addEventListener(event,sync);
 function scopeChanged(){if(active&&!canUse())discard('현재 작성 조건에서는 상세 임시 저장을 사용할 수 없습니다. 입력은 유지됩니다.');else refresh();}
 function hasSavedCurrent(){
  if(composing||!canUse()||!isDirty())return false;
  const saved=readDetailSession(storage,scope);
  try{return saved.status==='available'&&saved.raw===exportDetailRecovery(capture(),{consent:true});}catch{return false;}
 }
 function preserveOnExit(){if(active&&!composing)sync();active=false;allow.checked=false;}
 window.addEventListener('pageshow',()=>refresh());
 refresh();
 return {sync,discard,finish:()=>active?discard():(refresh(),true),scopeChanged,hasSavedCurrent,preserveOnExit,refresh};
}
