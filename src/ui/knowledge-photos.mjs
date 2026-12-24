import {inspectResearchPhoto,boundedPhotoDimensions,PHOTO_FILE_LIMIT} from '../analysis/knowledge-photo-preflight.mjs';
// Private previews only. Keep pixels out of records, exports and AI requests.
export function mountKnowledgePhotos(body,detail,isBusy,onStateChange=()=>{},{requireConsent=false}={}){
 const make=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const box=make('details'),pending=make('div'),selected=make('div'),status=make('p');
 box.id='quickPhotos';selected.id='selectedPhotos';status.id='photoStatus';status.setAttribute('role','status');
 box.append(make('summary','사진·캡처 추가 (선택)'),make('p','본인이 이용할 수 있는 PNG·JPEG만 선택하세요. 본문에 캡처를 붙여넣을 수도 있습니다. 한 번에 최대 4장, 장당 8MB·3,200만 픽셀, 현재 탭 총 12장입니다. 본문과 함께 등록하세요.'));
 const warning='축소 사진은 현재 탭에서만 보입니다. 잠금·새로고침 시 사라지며 백업·보관함·AI 요청에 포함되지 않습니다.';
 const note=make('p',warning);note.className='kc-notice';box.append(note);
 const saved=new Map();
 let queue=[],generation=0,loading=false,total=0,consent=null;
 const picks=[];
 const permitted=()=>!requireConsent||consent.checked;
 function syncConsent(){for(const input of picks)input.disabled=!permitted();}
 const key=r=>JSON.stringify([r.id,r.version]);
 function render(){
  pending.replaceChildren();
  queue.forEach((photo,i)=>{
   const remove=make('button','사진 '+(i+1)+' 빼기');
   remove.type='button';remove.className='secondary';
   remove.onclick=()=>{queue.splice(i,1);render();};
   pending.append(photo,remove);
  });
  status.textContent=queue.length+'장 선택 · 탭에 등록한 사진 '+total+'장';onStateChange();
 }
 async function add(files){
  if(!files.length)return;
  box.open=true;
  if(!permitted()){status.textContent='본인 이용 권한을 확인한 후 사진을 선택하세요.';return;}
  if(loading||isBusy()){status.textContent='진행 중인 작업이 끝나면 다시 선택하세요.';return;}
  if(queue.length+files.length>4||total+queue.length+files.length>12){
   status.textContent='사진은 글당 4장, 탭 전체 12장까지 선택할 수 있습니다. 기존 선택은 유지했습니다.';return;
  }
  const token=++generation,batch=[];
  loading=true;status.textContent='사진 확인 중';onStateChange();
  try{
   for(const f of files){
    if(!['image/png','image/jpeg'].includes(f.type)||!f.size||f.size>PHOTO_FILE_LIMIT)throw Error();
    const bytes=new Uint8Array(await f.arrayBuffer());if(token!==generation)return;if(isBusy())throw Error();
    const dimensions=inspectResearchPhoto(bytes,f.type);
    const bitmap=await createImageBitmap(f);
    try{
     if(token!==generation)return;if(isBusy())throw Error();
     if(!boundedPhotoDimensions(bitmap.width,bitmap.height)||!((bitmap.width===dimensions.width&&bitmap.height===dimensions.height)||(bitmap.width===dimensions.height&&bitmap.height===dimensions.width)))throw Error();
     const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
     const canvas=make('canvas');
     canvas.width=Math.max(1,Math.round(bitmap.width*scale));
     canvas.height=Math.max(1,Math.round(bitmap.height*scale));
     canvas.setAttribute('role','img');canvas.setAttribute('aria-label','개인 연구 사진');
     canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
     batch.push(canvas);
    }finally{bitmap.close();}
   }
   queue.push(...batch);render();
  }catch{
   if(token===generation)status.textContent='이번 선택을 추가하지 못했습니다. 기존 선택은 유지했습니다. 8MB·3,200만 픽셀 이하 PNG·JPEG로 다시 시도하세요.';
  }finally{if(token===generation){loading=false;onStateChange();}}
 }
 if(requireConsent){
  const label=make('label',' 본인 이용 권한 확인 · 이 탭에서 사진 읽기');
  consent=make('input');consent.id='quickPhotoConsent';consent.type='checkbox';consent.autocomplete='off';
  label.prepend(consent);box.append(label);
  consent.onchange=()=>{
   if(!consent.checked){generation++;loading=false;queue=[];render();status.textContent='사진 선택을 해제했습니다. 등록한 사진은 유지됩니다.';}
   syncConsent();
  };
 }
 for(const camera of [false,true]){
  const label=make('label',camera?'카메라로 촬영':'사진 여러 장 선택');
  const input=make('input');input.type='file';input.accept='image/png,image/jpeg';
  if(camera)input.setAttribute('capture','environment');else input.multiple=true;
  input.onchange=()=>{const files=[...input.files];input.value='';add(files);};
  picks.push(input);label.append(input);box.append(label);
 }
 body.addEventListener('paste',e=>{
  const files=Array.from(e.clipboardData?.files??[]);
  if(files.length){e.preventDefault();add(files);}
 });
 syncConsent();
 box.append(status,pending);body.after(box);if(detail)detail.after(selected);
 function renderFor(r,target){
  const photos=saved.get(key(r))??[];
  target.replaceChildren();
  if(!photos.length)return;
  const discard=make('button','이 버전의 사진만 지우기');
  discard.type='button';discard.className='secondary';
  discard.onclick=()=>{
   if(isBusy()||!target.contains(discard)||!confirm('현재 버전의 사진을 모두 지울까요? 글과 다른 버전은 유지됩니다. 사진은 복원할 수 없습니다.'))return;
   if(saved.delete(key(r)))total-=photos.length;
   target.replaceChildren(make('p','이 버전의 사진을 지웠습니다. 글은 유지됩니다.'));
   if(!loading)render();
  };
  target.append(make('p','사진 '+photos.length+'장 · '+warning),...photos,discard);
 }
 return {
  busy:()=>loading,
  pending:()=>loading||queue.length>0,
  active:()=>loading||queue.length>0||total>0,
  register(r){
   if(!queue.length)return 0;
   const count=queue.length;saved.set(key(r),queue);total+=count;queue=[];
   if(consent){consent.checked=false;syncConsent();}
   render();box.open=false;return count;
  },
  show(r){renderFor(r,selected);},
  renderFor,
  cancelPendingRead(){if(loading){generation++;loading=false;render();status.textContent='닫기 전에 완료한 사진만 유지했습니다.';}},
  clear(){
   generation++;loading=false;queue=[];saved.clear();total=0;if(consent){consent.checked=false;syncConsent();}render();selected.replaceChildren();box.open=false;
  }
 };
}
