// On-demand read-only contextual knowledge popup. No passphrase or plaintext persistence.
import {parseContext} from '../analysis/knowledge-context.mjs';
import {searchDrafts,knowledgeKstDay} from '../analysis/knowledge-drafts.mjs';
import {readVault,decryptKnowledge} from '../analysis/knowledge-vault.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
export function attachKnowledgePopup(a){
 const button=el('button','관련 지식 보기');button.type='button';button.className='kc-popup-trigger';a.after(button);
 button.onclick=()=>{
  const c=parseContext(new URL(a.href,location.href).hash);if(!c)return;
  const dialog=el('dialog');dialog.className='kc-context-popup';dialog.setAttribute('aria-label','관련 개인 연구기록');
  const close=el('button','닫기');close.type='button';
  const input=el('input');input.type='password';input.autocomplete='off';input.maxLength=256;input.setAttribute('aria-label','개인 보관함 암호');
  const open=el('button','보관함 검색');open.type='button';const status=el('p','암호화된 개인 보관함을 열어 검색합니다. 현재 저장된 지식이며 당시 알려진 사실이나 검증된 신호가 아닙니다.');
  const result=el('div');dialog.append(el('h2','관련 개인 연구기록'),status,input,open,close,result);document.body.append(dialog);
  let generation=0;
  function cleanup(){generation++;input.value='';result.replaceChildren();dialog.remove();}
  close.onclick=()=>{dialog.close();cleanup();};
  dialog.addEventListener('close',cleanup,{once:true});
  open.onclick=async()=>{const token=++generation;const pass=input.value;input.value='';open.disabled=true;result.replaceChildren();try{
   const raw=readVault();if(!raw)throw Error('지식센터에서 먼저 암호화 보관함을 저장하세요.');
   const records=await decryptKnowledge(raw,pass);if(token!==generation||!dialog.open)return;
   const matches=searchDrafts(records,{topic:c.topic,asOf:knowledgeKstDay(new Date().toISOString())}).filter(r=>!c.ticker||!r.tickers.length||r.tickers.includes(c.ticker));
   status.textContent='관련 '+matches.length+'건 · 현재 보관 기록 / 미검증';
   for(const r of matches){const d=el('details');d.append(el('summary',r.title+' · v'+r.version+(r.expired?' · 유효기간 경과':'')),el('p',r.body),el('p','근거: '+(r.evidence||'미입력')),el('p','반론: '+(r.counterargument||'미입력')),el('p','발표일: '+(r.publishedDate||'미확인')+' · 출처: '+(r.sourceUrl||'미입력')));result.append(d);}
   if(!matches.length)result.append(el('p','해당 분류의 저장 기록 없음'));
  }catch{if(token===generation&&dialog.open)status.textContent='보관함을 열 수 없습니다. 암호 또는 저장 여부 확인';}finally{if(token===generation)open.disabled=false;}};
  dialog.showModal();input.focus();
 };
}
