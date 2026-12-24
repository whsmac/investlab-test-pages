import {exactPrivateResearchContext,exactPrivateResearchHistory} from '../analysis/knowledge-research-reference.mjs';
import {knowledgeKstDay} from '../analysis/knowledge-drafts.mjs';
import {readVault,decryptKnowledge,VAULT_KEY} from '../analysis/knowledge-vault.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function currentExactResearchAnchorContext(a){
 if(!a?.isConnected||!a.getClientRects().length||a.closest('[hidden],[inert],[aria-hidden="true"],details:not([open])')||a.closest('dialog:not([open])'))return null;
 try{
  const url=new URL(a.getAttribute('href')??'',location.href),target=new URL('knowledge-center.html',location.href);
  if(url.origin!==target.origin||url.pathname!==target.pathname||url.search)return null;
  return exactPrivateResearchContext(url.hash);
 }catch{return null;}
}
function makeButton(label){
 const b=el('button',label);b.type='button';b.className='kc-popup-trigger';b.style.cssText='min-height:48px;font-size:17px;max-width:100%;white-space:normal;overflow-wrap:anywhere';return b;
}
function recordDetail(item,label=''){
 const r=item.record,d=el('details');
 const name=r.kind==='ai_response'?' · 사용자 입력 AI 답변':'';
 d.append(el('summary',label+r.title+' · v'+r.version+(item.latest?' · 현재 판본':' · 이전 판본')+(item.expired?' · 유효기간 경과':'')+name));
 const body=el('p',r.body);body.style.whiteSpace='pre-wrap';
 d.append(body,el('p','등록 시각: '+r.createdAt+' · 발표일: '+(r.publishedDate||'미확인')),
  el('p','출처: '+(r.sourceUrl||'미입력')),el('p','근거: '+(r.evidence||'미입력')),el('p','반론: '+(r.counterargument||'미입력')));
 return d;
}
// Explicit read-only search of the user's current encrypted local vault.
// No passphrase/plaintext persistence, server requests, external links or writes.
export function attachExactKnowledgeLookup(anchor,{dynamic=false}={}){
 if(!anchor)return;
 const trigger=makeButton('동일 조회조건 개인 기록');trigger.dataset.exactKnowledgeLookup='';trigger.setAttribute('aria-haspopup','dialog');anchor.after(trigger);
 function refresh(){
  // Attribute visibility is observed too; while the containing details is
  // closed the button is naturally hidden, but may still be enabled on open.
  let context=null;
  try{
   const href=anchor.getAttribute('href'),u=href?new URL(href,location.href):null,target=new URL('knowledge-center.html',location.href);
   if(!anchor.hidden&&u&&u.origin===target.origin&&u.pathname===target.pathname&&!u.search)context=exactPrivateResearchContext(u.hash);
  }catch{}
  trigger.hidden=!context;trigger.textContent=context?.kind==='event'?'동일 사건번호 개인 기록':'동일 조회조건 개인 기록';
 }
 refresh();
 if(dynamic){const observer=new MutationObserver(refresh);observer.observe(anchor,{attributes:true,attributeFilter:['href','hidden']});}
 trigger.onclick=()=>{
  const context=currentExactResearchAnchorContext(anchor);if(!context)return;
  const dialog=el('dialog');dialog.className='kc-context-popup';dialog.id='exactKnowledgePopup';dialog.setAttribute('aria-label','동일 조건 개인 연구기록');
  const close=makeButton('닫기'),input=el('input');input.type='password';input.autocomplete='off';input.maxLength=256;input.setAttribute('aria-label','개인 보관함 암호');
  const search=makeButton('암호화 보관함 검색'),status=el('p','같은 좌표를 명시한 현재 저장 연구글만 검색합니다. 당시 가용성·원인·검증 여부는 확인되지 않았습니다.');status.setAttribute('role','status');
  const description=el('p',context.description);description.style.whiteSpace='pre-wrap';
  const result=el('div');result.id='exactKnowledgeResults';dialog.append(el('h2',trigger.textContent),description,status,input,search,close,result);
  let epoch=0,closed=false;
  const valid=()=>!closed&&dialog.open&&currentExactResearchAnchorContext(anchor)?.reference===context.reference;
  function wipe(){epoch++;input.value='';result.replaceChildren();search.disabled=false;}
  const observer=new MutationObserver(()=>{if(dialog.open&&!valid())dialog.close();});
  function storageChanged(e){if(e.key===VAULT_KEY||e.key===null){wipe();status.textContent='보관함이 다른 탭에서 변경되었습니다. 새 암호 입력으로 다시 검색하세요.';}}
  function cleanup(){if(closed)return;closed=true;wipe();observer.disconnect();window.removeEventListener('storage',storageChanged);window.removeEventListener('pagehide',cleanup);if(dialog.open)dialog.close();dialog.remove();if(trigger.isConnected&&!trigger.hidden)trigger.focus({preventScroll:true});}
  dialog.addEventListener('close',cleanup,{once:true});close.onclick=()=>dialog.close();
  window.addEventListener('storage',storageChanged);window.addEventListener('pagehide',cleanup,{once:true});
  document.body.append(dialog);dialog.showModal();input.focus();
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href','hidden','open','inert','aria-hidden','class','style']});
  search.onclick=async()=>{
   if(!valid())return;const token=++epoch,pass=input.value;input.value='';result.replaceChildren();search.disabled=true;status.textContent='암호화 보관함 확인 중';
   try{
    const raw=readVault();if(!raw){status.textContent='지식센터에서 암호화 보관함을 먼저 저장하세요.';return;}
    const records=await decryptKnowledge(raw,pass);
    if(token!==epoch||!valid())return;
    if(readVault()!==raw){wipe();status.textContent='보관함 변경 · 다시 검색하세요.';return;}
    const matches=exactPrivateResearchHistory(records,context,knowledgeKstDay(new Date().toISOString()));
    status.textContent='정확히 선언한 '+matches.length+'개 판본 · 현재 보관 기록 / 미검증';
    for(const match of matches){
     const d=recordDetail(match);
     if(match.replies.length){
      const thread=el('details');thread.append(el('summary','이 판본에 연결된 후속 기록 '+match.replies.length+'개'),el('p','원본 판본과 연결된 기록입니다. 별도 조회좌표의 일치 또는 AI 답변의 검증을 의미하지 않습니다.'));
      for(const reply of match.replies)thread.append(recordDetail(reply,'연결 원본 '+reply.parentTitle+' v'+reply.parentVersion+' · '));
      d.append(thread);
     }
     result.append(d);
    }
    if(!matches.length)result.append(el('p','동일 조회조건을 명시한 기록 없음 · 다른 조건으로 대체하지 않습니다.'));
   }catch{if(token===epoch&&valid())status.textContent='보관함을 열 수 없습니다. 암호 또는 저장 여부 확인';}
   finally{if(token===epoch&&valid())search.disabled=false;}
  };
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!search.disabled){e.preventDefault();search.click();}});
 };
 return trigger;
}
