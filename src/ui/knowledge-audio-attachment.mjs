import {inspectPrivateAudio,privateAudioReference,readPrivateAudioReference,appendPrivateAudioReference,AUDIO_TAB_LIMIT} from '../analysis/knowledge-audio-reference.mjs';
// Audio bytes are never embedded in the record, backup, vault, AI request or server.
// The user may keep the selected File in memory until leaving this tab.
export function mountKnowledgeAudio(body,detail,isBusy,onChange=()=>{}){
 const el=(t,s='')=>{const e=document.createElement(t);e.textContent=s;return e;};
 const button=s=>{const b=el('button',s);b.type='button';return b;};
 const check=(label,id)=>{const l=el('label',label),c=el('input');c.type='checkbox';c.id=id;c.autocomplete='off';l.prepend(c);return [l,c];};
 const box=el('details');box.id='quickAudio';box.append(el('summary','음성파일 추가 (선택)'),el('p','본인이 이용할 수 있는 음성파일만 선택하세요. 받아쓰기 텍스트나 연구 메모가 있으면 확인·수정하세요. 파일만 선택해도 등록할 수 있습니다. WAV·M4A·MP3 한 개, 16MB 이하. 음성 내용은 자동 변환하지 않습니다.'));
 const [rightsLabel,rights]=check(' 본인 이용권 확인 · 이 탭에서 읽기','quickAudioConsent'),[keepLabel,keep]=check(' 원본을 등록 후 현재 탭에 유지 (선택)','quickAudioKeep');
 const file=el('input');file.type='file';file.id='quickAudioFile';file.accept='.wav,.m4a,.mp3,audio/wav,audio/mp4,audio/mpeg';file.setAttribute('aria-label','음성파일 선택');file.style.maxWidth='100%';
 const status=el('p');status.id='quickAudioStatus';status.setAttribute('role','status');
 const forget=button('음성 선택 해제');forget.id='quickAudioForget';
 box.append(el('p','파일 지문(형식·크기·SHA-256)만 본문에 기록됩니다. 원본은 백업·보관함·AI 요청에 포함되지 않으며 탭 종료·잠금 시 사라집니다. 원본 유지 선택을 하지 않으면 등록 직후 해제됩니다. 메모가 없으면 음성 지문만 남습니다.'),rightsLabel,keepLabel,file,forget,status);body.after(box);
 const target=detail?el('section'):null;if(target){target.id='privateAudioDetail';detail.after(target);}
 const saved=new Map();let pending=null,loading=false,epoch=0,selection=0;
 const key=r=>JSON.stringify([r.id,r.version]),used=()=>Array.from(saved.values()).reduce((n,x)=>n+x.meta.size,0);
 function refresh(){file.disabled=isBusy()||!rights.checked||loading||!!pending;keep.disabled=isBusy()||!rights.checked||loading;forget.disabled=isBusy()||(!pending&&!loading);onChange();}
 function cancelRead(){epoch++;loading=false;file.value='';refresh();}
 function dropPending(){pending=null;keep.checked=false;cancelRead();}
 rights.onchange=()=>{if(!rights.checked){dropPending();status.textContent='선택한 원본을 해제했습니다. 본문에 적은 지문은 직접 수정할 수 있습니다.';}else refresh();};
 forget.onclick=()=>{if(isBusy())return;rights.checked=false;dropPending();status.textContent='원본 선택을 해제했습니다. 본문은 유지했습니다.';};
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f||!rights.checked||isBusy()||loading||pending)return;
  const initial=body.value,t=++epoch;loading=true;refresh();status.textContent='음성파일 헤더와 지문 확인 중';
  try{
   const meta=await inspectPrivateAudio(f);
   if(t!==epoch||!rights.checked||isBusy())return;
   if(initial!==body.value){status.textContent='본문 변경 · 음성파일을 다시 선택하세요.';return;}
   const next=appendPrivateAudioReference(initial,meta);
   if(next===null)throw Error('음성 지문 중복 또는 본문 길이를 확인하세요.');
   pending={meta,file:f};body.value=next;body.dispatchEvent(new Event('input',{bubbles:true}));status.textContent='지문 연결 완료 · 내용 미검증 · 등록 전 원본 유지 여부를 선택하세요.';
  }catch(e){if(t===epoch)status.textContent=e.message;}finally{if(t===epoch){loading=false;refresh();}}
 };
 function prepare(){
  if(loading)throw Error('음성파일 확인 후 등록하세요.');
  const ref=readPrivateAudioReference(body.value);
  if(pending&&privateAudioReference(ref)!==privateAudioReference(pending.meta))throw Error('음성 지문과 선택 원본이 다릅니다. 확인 후 등록하세요.');
  if(pending&&keep.checked&&used()+pending.meta.size>AUDIO_TAB_LIMIT)throw Error('현재 탭 음성 원본 40MB 한도 · 기존 원본을 해제하거나 원본 유지 선택을 해제하세요.');
 }
 function register(r){if(pending&&keep.checked)saved.set(key(r),pending);dropPending();rights.checked=false;refresh();box.open=false;status.textContent='';}
 function renderFor(r,area,valid=()=>true){
  area.replaceChildren();
  const ref=readPrivateAudioReference(r.body);if(ref===undefined){area.append(el('p','음성 지문 형식 불일치 · 원본 연결 보류'));return;}if(!ref)return;
  area.append(el('p','음성 원본 지문 · '+ref.format.toUpperCase()+' · '+ref.size+' bytes · 내용 미검증'));
  const sr=saved.get(key(r)),matches=sr&&privateAudioReference(sr.meta)===privateAudioReference(ref);
  if(matches){
   area.append(el('p','이 탭에 연결한 원본: '+sr.file.name));const save=button('음성 원본 기기에 저장'),release=button('이 버전의 음성 원본 해제');
   save.onclick=()=>{if(!valid()||isBusy()||!area.isConnected)return;const url=URL.createObjectURL(sr.file),a=el('a');a.href=url;a.download=sr.file.name;area.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
   release.onclick=()=>{if(!valid()||isBusy()||!area.isConnected)return;saved.delete(key(r));renderFor(r,area,valid);refresh();};area.append(save,release);
  }else{
   const note=el('p','원본 미연결 · 지문과 연구 메모만 보존됨');note.setAttribute('role','status');
   const label=el('label',' 본인 이용권 확인 후 동일 원본 다시 연결'),ok=el('input');ok.type='checkbox';ok.autocomplete='off';label.prepend(ok);
   const pick=el('input');pick.type='file';pick.accept=file.accept;pick.disabled=true;pick.setAttribute('aria-label','동일 음성파일 다시 선택');pick.style.maxWidth='100%';let attempt=0;
   ok.onchange=()=>{attempt++;pick.value='';pick.disabled=!ok.checked;};
   pick.onchange=async()=>{const f=pick.files[0],t=++attempt,start=epoch;pick.value='';if(!f||!ok.checked||!valid()||isBusy())return;pick.disabled=true;
    try{const meta=await inspectPrivateAudio(f);if(t!==attempt||start!==epoch||!ok.checked||!valid()||isBusy()||!area.isConnected)return;
     if(privateAudioReference(meta)!==privateAudioReference(ref))throw Error('지문·크기 또는 형식이 다릅니다. 기존 기록은 유지됩니다.');
     if(used()+meta.size>AUDIO_TAB_LIMIT)throw Error('현재 탭 음성 원본 40MB 한도');
     saved.set(key(r),{meta,file:f});renderFor(r,area,valid);refresh();
    }catch(e){if(t===attempt&&valid()&&area.isConnected)note.textContent=e.message;}finally{if(t===attempt&&ok.checked&&valid())pick.disabled=false;}
   };area.append(note,label,pick);
  }
 }
 refresh();
 return {busy:()=>loading,pending:()=>loading||!!pending,active:()=>loading||!!pending||saved.size>0,prepare,register,renderFor,refresh,cancelRead,
  show(r){const n=++selection;if(target)renderFor(r,target,()=>n===selection);},
  clear(){selection++;saved.clear();dropPending();rights.checked=false;refresh();status.textContent='';box.open=false;target?.replaceChildren();}
 };
}
