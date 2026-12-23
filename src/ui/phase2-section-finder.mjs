import {attachInlineResearch} from './phase2-inline-research.mjs';
// Navigate only to visible headings. Opening disclosures can clear other panels.
function element(tag,text){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 return node;
}
function action(label){
 const button=element('button',label);
 button.type='button';
 return button;
}
function visible(node){
 return node.isConnected && !node.closest('[hidden],[inert],[aria-hidden="true"],dialog')
  && node.getClientRects().length>0 && getComputedStyle(node).visibility==='visible';
}
function moveTo(node){
 if(!node.hasAttribute('tabindex')&&!node.matches('summary,textarea')){
  node.tabIndex=-1;
  node.addEventListener('blur',()=>node.removeAttribute('tabindex'),{once:true});
 }
 node.focus({preventScroll:true});
 node.scrollIntoView({block:'start',behavior:'instant'});
}
const normalize=text=>text.normalize('NFC').toLowerCase().replace(/\s+/g,'');
function findSections(content,opener){
 const dialog=element('dialog');
 dialog.className='phase2-finder';
 const title=element('h2','이 화면에서 찾기');
 title.id='phase2FinderTitle';
 dialog.setAttribute('aria-labelledby',title.id);
 const close=action('닫기');
 const label=element('label','항목 제목 검색');
 const input=element('input');
 input.type='search';input.autocomplete='off';input.autofocus=true;
 label.append(input);
 const status=element('p');
 status.setAttribute('role','status');
 const list=element('div');
 list.className='phase2-finder-list';
 dialog.append(title,close,label,status,list);
 const sections=Array.from(content.querySelectorAll('h2,details > summary'))
  .filter(visible).map(node=>({node,title:node.innerText.trim().replace(/\s+/g,' ')}))
  .filter(item=>item.title);
 function render(){
  list.replaceChildren();
  const query=normalize(input.value);
  for(const item of sections){
   if(!normalize(item.title).includes(query)||!visible(item.node))continue;
   const button=action(item.title);
   button.onclick=()=>{
    if(!visible(item.node)){render();return;}
    dialog.close();
    dialog.remove();
    moveTo(item.node);
   };
   list.append(button);
  }
  list.scrollTop=0;
  status.textContent=list.childElementCount?'현재 화면의 제목 '+list.childElementCount+'개 · 선택하면 제목으로 이동합니다.':'일치하는 제목이 없습니다.';
 }
 input.oninput=render;
 input.onkeydown=event=>{
  if(event.isComposing)return;
  if(event.key==='ArrowDown'){event.preventDefault();list.firstElementChild?.focus();}
  if(event.key==='Enter'&&list.childElementCount===1){event.preventDefault();list.firstElementChild.click();}
 };
 close.onclick=()=>dialog.close();
 dialog.onclose=()=>{
  if(!dialog.isConnected)return;
  dialog.remove();
  opener.focus();
 };
 document.body.append(dialog);
 render();
 dialog.showModal();
}
const menu=document.querySelector('.phase2-menu');
const content=document.querySelector('.phase2-content');
const heading=content?.querySelector('h1');
if(menu&&heading){
 const actions=element('div');
 actions.className='phase2-jump';
 const skip=action('본문으로'),search=action('항목 찾기');
 skip.onclick=()=>moveTo(heading);
 search.setAttribute('aria-haspopup','dialog');
 search.onclick=()=>findSections(content,search);
 actions.append(skip,search);
 const reading=element('div');
 reading.className='phase2-reading-actions';
 const zoom=action('본문 글자 키우기');
 zoom.setAttribute('aria-pressed','false');
 zoom.onclick=()=>{
  const large=content.classList.toggle('phase2-large-text');
  zoom.setAttribute('aria-pressed',String(large));
  zoom.textContent=large?'기본 글자로 복원':'본문 글자 키우기';
 };
 reading.append(zoom);
 const draft=content.querySelector('#quickDraftBody');
 if(draft){
  const write=action('간편 입력으로');
  write.onclick=()=>{
   if(visible(draft))moveTo(draft);
  };
  reading.append(write);
 }else{
  const write=action("간편 입력");
  attachInlineResearch(write);
  reading.append(write);
 }
 menu.prepend(actions,reading);
}
