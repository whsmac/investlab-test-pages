// Owner-only TEST archive; a separate explicit action, never a background upload.
import {existingReleaseClient,AUTH_STORAGE,CONFIG_STORAGE} from './phase2-stored-release-server-read.mjs';
import {createEventRevisionStore} from '../sync/event-revision-archive-store.mjs';
const add=(parent,tag,value='')=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;};
export function mountEventRevisionStore(anchor,{getPacket,restorePacket,localConsent,localEpoch,hasDraft}){
 const box=document.createElement('details');box.id='nbServerArchive';anchor.after(box);
 add(box,'summary','본인 전용 연구 판본 저장·복원');
 add(box,'p','기존 TEST 본인 계정만 조회·추가 가능. 원본 판본 수정·삭제 불가. 파일 첨부 원문은 로컬에만 보관하세요.');
 const label=add(box,'label','본인 연구 판본의 TEST 저장·조회 및 이용조건 확인 ');
 const consent=add(label,'input');consent.type='checkbox';
 const archiveLabel=add(box,'label','보관함 ID ');
 const archive=add(archiveLabel,'input');archive.value='policy-alternatives-20261223';archive.maxLength=80;archive.autocomplete='off';
 const buttons=add(box,'div');buttons.className='buttons';
 const read=add(buttons,'button','보관함 조회'),save=add(buttons,'button','신규 판본 추가'),restore=add(buttons,'button','빈 연구노트로 복원');
 for(const b of [read,save,restore])b.type='button';
 const status=add(box,'p','서버 미연결');status.setAttribute('role','status');
 let serial=0,known=undefined,busy=false;
 const allowed=()=>box.open&&box.closest('#nbStudy')?.querySelector(':scope > details')?.open&&consent.checked&&localConsent()&&/^[a-z0-9][a-z0-9_-]{0,79}$/.test(archive.value);
 function controls(){read.disabled=!allowed()||busy;save.disabled=!allowed()||busy||known===undefined;restore.disabled=!allowed()||busy||!known;}
 function reset(){++serial;known=undefined;busy=false;status.textContent='서버 미연결';controls();}
 function refresh(){if(!localConsent()){consent.checked=false;reset();}else controls();}
 async function operate(action){
  if(!allowed()||busy)return;
  const id=archive.value,t=++serial,e=localEpoch(),checkpoint=known?.checkpoint,packet=getPacket();
  const current=()=>t===serial&&allowed()&&archive.value===id&&localEpoch()===e;
  busy=true;controls();status.textContent='본인 계정 및 보관 판본 확인 중';
  try{
   if(action==='restore'&&(packet.entries.length||hasDraft()))throw Error('nonempty');
   if(action==='save'&&(known===undefined||!packet.entries.length||hasDraft()||packet.entries.some(x=>x.noteRef?.kind==='attachment')))throw Error('scope');
   const client=await existingReleaseClient();if(!current())return;
   const store=createEventRevisionStore(client,{isCurrent:current});
   const opts={consent:true,asOf:new Date().toISOString(),...(checkpoint?{checkpoint}:{})};
   const result=action==='save'?await store.append(id,packet,opts):await store.read(id,opts);
   if(!current())return;
   known=result;
   if(action==='restore'){
    if(!result||getPacket().entries.length||hasDraft())throw Error('restore');
    restorePacket(result.packet);
   }
   status.textContent=result?'보존 판본 '+result.count+'개 · '+(action==='save'?'신규 '+result.added+'개 · ':action==='restore'?'복원 완료 · ':'')+'체인 일치 · 자료 진위 및 운영수용 별도':'빈 보관함 · 신규 저장 가능';
  }catch{if(t===serial){known=undefined;status.textContent='처리 보류: 기존 본인 계정, 보관함 및 기준점, 빈 복원 대상, 첨부·초안 없는 저장 기록을 확인하세요.';}}
  finally{if(t===serial){busy=false;controls();}}
 }
 read.onclick=()=>void operate('read');save.onclick=()=>void operate('save');restore.onclick=()=>void operate('restore');
 consent.addEventListener('change',reset);archive.addEventListener('input',reset);
 new MutationObserver(records=>{if(!box.open||records.some(r=>r.oldValue!==null)){consent.checked=false;reset();}else controls();}).observe(box,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
 const outer=box.closest('#nbStudy')?.querySelector(':scope > details');if(outer)new MutationObserver(records=>{if(!outer.open||records.some(r=>r.oldValue!==null)){consent.checked=false;reset();}}).observe(outer,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
 window.addEventListener('storage',ev=>{if(ev.key===null||[AUTH_STORAGE,CONFIG_STORAGE].includes(ev.key)){consent.checked=false;reset();}});
 window.addEventListener('pagehide',()=>{consent.checked=false;reset();});
 controls();return {refresh};
}
