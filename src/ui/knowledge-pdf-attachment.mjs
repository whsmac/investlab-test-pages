import {inspectPrivatePdf,privatePdfReference,readPrivatePdfReferences,appendPrivatePdfReference,PDF_REFERENCE_LIMIT,PDF_TAB_BYTES} from '../analysis/knowledge-pdf-reference.mjs';
// Explicit rights consent; originals stay in the current tab only, not in AI requests or backups.
// A declared digest is not proof of source truth, rights, or a safe PDF.
export function mountKnowledgePdf(body,detail,isBusy,onChange=()=>{}){
 const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
 const btn=(text)=>{const b=el('button',text);b.type='button';return b;};
 const box=el('details');box.id='privatePdfPicker';box.style.overflowWrap='anywhere';
 box.append(el('summary','PDF 원본 연결 (선택)'),el('p','이용권한을 확인한 PDF만 선택하세요. 글당 최대 3개·파일당 10MB, 현재 탭 전체 30MB. 시작 형식과 파일 지문만 확인하며 PDF를 열거나 분석하지 않습니다. 백업에는 선언된 지문만 남고 원본 파일은 포함되지 않습니다.'));
 const label=el('label',' 본인 이용권한 확인'),consent=el('input');consent.type='checkbox';consent.autocomplete='off';label.prepend(consent);
 const file=el('input');file.type='file';file.accept='.pdf,application/pdf';file.disabled=true;file.setAttribute('aria-label','PDF 원본 선택');file.style.maxWidth='100%';
 const status=el('p');status.id='privatePdfStatus';status.setAttribute('role','status');
 const list=el('div'),forget=btn('등록 전 PDF 선택 해제');
 box.append(label,file,status,list,forget);body.after(box);
 const saved=new Map();let pending=[],generation=0,loading=false,detailEpoch=0;
 const key=r=>JSON.stringify([r.id,r.version]);
 const used=()=>[...saved.values()].flat().reduce((n,x)=>n+x.meta.size,0)+pending.reduce((n,x)=>n+x.meta.size,0);
 function paint(){
  list.replaceChildren();for(const p of pending){const row=el('p',p.file.name+' · '+p.meta.size+' bytes · 미등록');const remove=btn('선택 해제');remove.onclick=()=>{if(isBusy())return;pending=pending.filter(x=>x!==p);paint();};list.append(row,remove);}
  forget.disabled=!pending.length&&!loading;file.disabled=loading||!consent.checked||isBusy();onChange();
 }
 function cancel(){generation++;loading=false;file.value='';paint();}
 consent.onchange=()=>{if(!consent.checked){pending=[];cancel();status.textContent='원본 선택 해제 · 이미 입력한 지문은 본문에서 직접 수정할 수 있습니다.';}else paint();};
 forget.onclick=()=>{if(isBusy())return;pending=[];consent.checked=false;cancel();status.textContent='원본 선택 해제 · 기존 본문은 유지했습니다.';};
 file.onchange=async()=>{
  const chosen=file.files[0];file.value='';if(!chosen||!consent.checked||isBusy()||loading)return;
  const token=++generation,initialBody=body.value;loading=true;paint();status.textContent='파일 지문 확인 중';
  try{
   const meta=await inspectPrivatePdf(chosen);
   if(token!==generation||!consent.checked||isBusy())return;
   if(body.value!==initialBody){status.textContent='본문 변경 · 원본을 다시 선택하세요.';return;}
   if(pending.some(x=>x.meta.sha256===meta.sha256)){status.textContent='이미 같은 원본을 선택했습니다.';return;}
   if(pending.length>=PDF_REFERENCE_LIMIT||used()+meta.size>PDF_TAB_BYTES)throw Error('글당 PDF 3개 또는 탭 전체 30MB 한도 초과');
   const next=appendPrivatePdfReference(body.value,meta);
   if(next===null)throw Error('본문 지문·중복·길이 한도를 확인하세요. 기존 본문은 유지했습니다.');
   pending.push({meta,file:chosen});body.value=next;body.dispatchEvent(new Event('input',{bubbles:true}));
   status.textContent='원본 지문을 연결했습니다. 아직 미등록 · 원본은 이 탭에서만 보관합니다.';
  }catch(e){if(token===generation)status.textContent=e.message;}finally{if(token===generation){loading=false;paint();}}
 };
 function prepare(){
  if(loading)throw Error('PDF 지문 확인을 마친 후 등록하세요.');
  const refs=readPrivatePdfReferences(body.value);
  if(pending.length&&(!refs||pending.some(p=>!refs.some(x=>privatePdfReference(x)===privatePdfReference(p.meta)))))throw Error('선택한 PDF 지문과 본문이 다릅니다. 선택 해제 후 다시 연결하세요.');
 }
 function register(record){
  if(pending.length)saved.set(key(record),pending);pending=[];consent.checked=false;box.open=false;cancel();
 }
 function renderFor(record,target,valid=()=>true){
  target.replaceChildren();
  const refs=readPrivatePdfReferences(record.body);if(refs===null){target.append(el('p','PDF 지문 형식 또는 중복 불일치 · 원본 연결 보류'));return;}if(!refs.length)return;
  target.append(el('p','PDF 지문 '+refs.length+'개 · 원본은 현재 탭에서만 보관하며 지문 일치가 자료 진위 확인을 의미하지 않습니다.'));
  for(const ref of refs){
   const area=el('div');area.style.overflowWrap='anywhere';target.append(area);area.append(el('p','SHA-256 '+ref.sha256+' · '+ref.size+' bytes'));
   const p=(saved.get(key(record))??[]).find(x=>x.meta.sha256===ref.sha256&&x.meta.size===ref.size);
   if(p){
    area.append(el('p','원본 연결됨: '+p.file.name));const download=btn('연결한 원본 PDF 저장');
    download.onclick=()=>{if(!valid()||isBusy()||!area.isConnected)return;const url=URL.createObjectURL(p.file);const a=el('a');a.href=url;a.download=p.file.name;area.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};area.append(download);const release=btn('원본 연결 해제 · 지문 유지');release.onclick=()=>{if(!valid()||isBusy())return;if(!confirm('현재 탭의 연결 원본만 해제할까요? 본문 지문은 유지됩니다.'))return;const remain=(saved.get(key(record))??[]).filter(x=>x!==p);if(remain.length)saved.set(key(record),remain);else saved.delete(key(record));onChange();renderFor(record,target,valid);};area.append(release);
   }else{
    const rights=el('input');rights.type='checkbox';rights.autocomplete='off';const lab=el('label',' 이용권한 확인 후 동일 PDF 다시 선택');lab.prepend(rights);
    const f=el('input');f.type='file';f.accept='.pdf,application/pdf';f.disabled=true;f.setAttribute('aria-label','동일 PDF 다시 선택');f.style.maxWidth='100%';
    const note=el('p','원본 미연결 · 지문만 보존됨');note.setAttribute('role','status');area.append(note,lab,f);
    let rev=0;rights.onchange=()=>{rev++;f.value='';f.disabled=!rights.checked;};
    f.onchange=async()=>{const chosen=f.files[0],token=++rev,started=generation;f.value='';if(!chosen||!rights.checked||!valid()||isBusy())return;f.disabled=true;
     try{const meta=await inspectPrivatePdf(chosen);if(token!==rev||started!==generation||!valid()||!area.isConnected||!rights.checked||isBusy())return;if(privatePdfReference(meta)!==privatePdfReference(ref))throw Error('지문 또는 크기가 다릅니다. 기존 참조는 유지됩니다.');if(used()+meta.size>PDF_TAB_BYTES)throw Error('현재 탭 PDF 30MB 한도 초과');const prior=saved.get(key(record))??[];if(prior.some(x=>x.meta.sha256===meta.sha256))return;saved.set(key(record),[...prior,{meta,file:chosen}]);onChange();renderFor(record,target,valid);}catch(e){if(token===rev&&valid()&&area.isConnected)note.textContent=e.message;}finally{if(token===rev&&area.isConnected)f.disabled=!rights.checked;}};
   }
  }
 }
 const target=detail?el('section'):null;if(target){target.id='privatePdfDetail';detail.after(target);}
 return {busy:()=>loading,pending:()=>loading||pending.length>0,active:()=>loading||pending.length>0||saved.size>0,prepare,register,renderFor,
  show(record){const epoch=++detailEpoch;if(target)renderFor(record,target,()=>epoch===detailEpoch);},
  cancelPending:cancel,refresh:paint,clear(){detailEpoch++;pending=[];saved.clear();consent.checked=false;cancel();box.open=false;status.textContent='';target?.replaceChildren();}};
}
