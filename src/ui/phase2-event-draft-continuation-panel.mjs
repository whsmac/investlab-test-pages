import {existingReleaseClient,AUTH_STORAGE,CONFIG_STORAGE} from './phase2-stored-release-server-read.mjs';
import {eventDraftEqual} from '../analysis/phase2-event-draft-continuation.mjs';
import {createEventDraftStore} from '../sync/event-draft-continuation-store.mjs';
const add=(p,t,v='')=>{const e=document.createElement(t);e.textContent=v;p.append(e);return e;};
export function mountEventDraftContinuation(anchor,{localConsent,viewToken,snapshot,canRestore,restore}){
 const box=document.createElement('details');box.id='nbDraftContinuation';anchor.after(box);
 add(box,'summary','작성 중 연구 초안 · 다른 기기에서 이어쓰기');
 add(box,'p','본인 TEST 보관함에 미등록 초안 판본만 직접 저장합니다. 계정과 사건·연구판본을 맞춘 뒤 빈 작성란에서 복원하세요. 기존 판본은 삭제되지 않습니다. 민감정보·첨부 원본은 저장하지 마세요. 자동 업로드·자동 등록 없음.');
 const allow=add(add(box,'label','미등록 초안의 본인 전용 TEST 보존·조회 동의 '),'input');allow.type='checkbox';allow.autocomplete='off';
 const buttons=add(box,'div');buttons.className='buttons';
 const read=add(buttons,'button','초안 조회'),save=add(buttons,'button','임시 판본 저장'),resume=add(buttons,'button','빈 작성란 복원'),retire=add(buttons,'button','초안 사용 종료');
 for(const b of [read,save,resume,retire])b.type='button';
 const status=add(box,'p','초안 보관함 미연결');status.setAttribute('role','status');
 let serial=0,known=null,busy=false,subscription=null;
 const outer=box.closest('#nbStudy')?.querySelector(':scope > details');
 const allowed=()=>box.open&&outer?.open&&localConsent()&&allow.checked&&!box.closest('#evtPanel2')?.hidden;
 function controls(){
  read.disabled=!allowed()||busy;let valid=false;try{snapshot();valid=true;}catch{}
  save.disabled=!allowed()||busy||!known||!valid;
  resume.disabled=!allowed()||busy||!known?.ready||!canRestore(known.latest.draft);
  retire.disabled=!allowed()||busy||!known?.ready;
 }
 function reset(){++serial;known=null;busy=false;subscription?.unsubscribe();subscription=null;status.textContent='초안 보관함 미연결';controls();}
 function refresh(){if(!localConsent()){allow.checked=false;reset();}else controls();}
 async function run(action){
  if(!allowed()||busy)return;
  const t=++serial,token=viewToken(),prior=known;
  const current=()=>t===serial&&allowed()&&viewToken()===token;
  busy=true;controls();status.textContent='본인 초안 보관함 확인 중';
  try{
   const draft=action==='save'?snapshot():undefined;
   if(action!=='read'&&!prior)throw Error('read first');
   if(action==='restore'&&(!prior.ready||!canRestore(prior.latest.draft)))throw Error('scope');
   const c=await existingReleaseClient();if(!current())return;
   subscription?.unsubscribe();subscription=null;
   const a=c.auth.onAuthStateChange(event=>{if(['SIGNED_OUT','SIGNED_IN','USER_UPDATED','PASSWORD_RECOVERY'].includes(event)){allow.checked=false;reset();}});
   if(!current()){a.data.subscription.unsubscribe();return;}subscription=a.data.subscription;
   const store=createEventDraftStore(c,{isCurrent:current});
   const opts={consent:true,asOf:new Date().toISOString(),...(prior?{checkpoint:prior.checkpoint}:{}),...(draft?{draft}:{})};
   const result=await (action==='restore'||action==='read'?store.read(opts):action==='save'?store.save(opts):store.retire(opts));
   if(!current())return;
   known=result;
   if(action==='restore'){
    if(!eventDraftEqual(prior.checkpoint,result.checkpoint)||!result.ready||!canRestore(result.latest.draft))throw Error('latest changed');
    restore(result.latest.draft);
   }
   status.textContent=(result.count?'보존 초안 판본 '+result.count+'개 · ':'빈 초안 보관함 · ')+(result.ready?'최신 '+result.latest.draft.context.event.date+' · '+result.latest.draft.context.event.ticker+' · '+(result.latest.draft.context.recordId??'신규 연구')+' · '+result.latest.draft.context.action+' · ':'사용 중인 초안 없음 · ')+(action==='restore'?'작성란 복원 완료 · 미등록':action==='save'?'신규 '+result.added+'개 저장 · 미등록':action==='retire'?'사용 종료 표시 · 이전 판본 그대로 보존':'최신 판본 조회 · 미등록');
  }catch{if(t===serial){known=null;status.textContent='처리 보류: 본인 계정·최신 판본·동일 사건/연구 버전·빈 작성란을 확인하세요. 입력은 지우지 않았습니다. 다시 조회하세요.';}}
  finally{if(t===serial){busy=false;controls();}}
 }
 for(const [b,a] of [[read,'read'],[save,'save'],[resume,'restore'],[retire,'retire']])b.onclick=()=>void run(a);
 allow.onchange=reset;
 const hide=()=>{allow.checked=false;reset();};
 for(const p of [box,outer].filter(Boolean))new MutationObserver(()=>{if(!p.open)hide();else controls();}).observe(p,{attributes:true,attributeFilter:['open']});
 const panel=box.closest('#evtPanel2');if(panel)new MutationObserver(()=>{if(panel.hidden)hide();else controls();}).observe(panel,{attributes:true,attributeFilter:['hidden']});
 window.addEventListener('storage',e=>{if(e.key===null||[AUTH_STORAGE,CONFIG_STORAGE].includes(e.key))hide();});window.addEventListener('pagehide',hide);
 controls();return {refresh};
}
