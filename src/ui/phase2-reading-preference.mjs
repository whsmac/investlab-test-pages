// Non-sensitive display preference: same-tab research navigation only.
// No account, research, selected dates, chart state, or permanent storage.
export const PHASE2_READING_KEY='investlab_phase2_reading_size_v1';
function read(scope){
 try{return scope.sessionStorage.getItem(PHASE2_READING_KEY)==='large';}
 catch{return null;}
}
export function mountReadingPreference(content,button,scope=window){
 const apply=large=>{
  content.classList.toggle('phase2-large-text',large);
  button.setAttribute('aria-pressed',String(large));
  button.textContent=large?'기본 글자로 복원':'본문 글자 키우기';
 };
 const sync=()=>{const value=read(scope);if(value!==null)apply(value);};
 apply(false);sync();
 button.onclick=()=>{
  const large=button.getAttribute('aria-pressed')!=='true';
  apply(large);
  try{
   if(large)scope.sessionStorage.setItem(PHASE2_READING_KEY,'large');
   else scope.sessionStorage.removeItem(PHASE2_READING_KEY);
  }catch{/* Storage unavailable: the current screen remains usable. */}
 };
 // Back/forward cache can restore a previously mounted screen; do not restore
 // its stale preference if "기본 글자로 복원" was selected on another screen.
 scope.addEventListener('pageshow',event=>{if(event.persisted)sync();});
}
