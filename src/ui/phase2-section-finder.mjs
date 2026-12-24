import {attachInlineResearch} from './phase2-inline-research.mjs';
// Navigate only to visible headings and named controls. Opening disclosures can clear other panels.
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
 // A recently collapsed disclosure may still report cached layout rectangles.
 for(let parent=node.closest('details:not([open])');parent;parent=parent.parentElement?.closest('details:not([open])')){
  if(parent.querySelector(':scope > summary')!==node)return false;
 }
 return node.isConnected && !node.closest('[hidden],[inert],[aria-hidden="true"],dialog')
  && node.getClientRects().length>0 && getComputedStyle(node).visibility==='visible';
}
function moveTo(node){
 if(!node.hasAttribute('tabindex')&&!node.matches('summary,textarea,input,select')){
  node.tabIndex=-1;
  node.addEventListener('blur',()=>node.removeAttribute('tabindex'),{once:true});
 }
 node.focus({preventScroll:true});
 node.scrollIntoView({block:'start',behavior:'instant'});
}
const normalize=text=>text.normalize('NFC').toLowerCase().replace(/\s+/g,'');
// Use fixed names only. Never copy values, option lists, consent or file inputs.
const fields={
 overviewPeriod:'시장 흐름 조회기간',oeStart:'사건 표시 시작일',oeKind:'사건 표시 유형',
 symbol:'분석 종목',window:'패턴 비교 기간',horizon:'이후 분석 기간',caseCount:'유사 사례 수',
 windowStart:'패턴 시작일',windowEnd:'패턴 종료일',fixedFrom:'유사도 비교 시작일',
 fixedTo:'유사도 비교 종료일',fixedCaseSelect:'최초 사례별 거리 변화',
 historyDate:'예측 이력 기준일',historyIndex:'예측 이력 분석 지수',historyWindow:'예측 이력 관측 기간',
 historyHorizon:'예측 이력 이후 기간',historyThreshold:'예측 이력 하락 기준',historyCohort:'누적 비교 표본',
 lcProfile:'복합 유사패턴 비교 조건',arCompare:'누적 수익률 비교 전략',
 rgTicker:'국면 비교 지수',rgMethod:'판단 방법 버전',lsTicker:'중장기 지수',lsHorizon:'전망기간',
 ticker:'지수 또는 종목',mode:'연구 종류',edIndex:'이벤트 지수',
 fvTicker:'예측 지수',fvMode:'기록 유형',fvBase:'예측 기준일',fvTarget:'예측 목표일',fvVersion:'예측 버전',
 quickDraftBody:'간편 등록 연구 내용',quickRoute:'수집 경로',quickReplyKind:'답글 종류',
 institutionTab:'기관 전망 조회 영역',ifSearch:'종목명·CUSIP·거래 코드 검색',iaSearch:'기관명·CIK·자료 ID 검색'
};
const sectionTitle=node=>node.innerText.trim().replace(/\s+/g,' ');
function available(item){
 return visible(item.node)&&(!item.field||!item.node.matches(':disabled,[readonly]'));
}
function findSections(content,opener){
 const dialog=element('dialog');
 dialog.className='phase2-finder';
 const title=element('h2','이 화면에서 찾기');
 title.id='phase2FinderTitle';
 dialog.setAttribute('aria-labelledby',title.id);
 const close=action('닫기');
 const label=element('label','항목 제목·입력 항목 검색');
 const input=element('input');
 input.type='search';input.autocomplete='off';input.autofocus=true;
 label.append(input);
 const status=element('p');
 status.setAttribute('role','status');
 const list=element('div');
 list.className='phase2-finder-list';
 dialog.append(title,close,label,status,list);
 // Include visible subsection headings, not headings inside charts, tables or navigation.
 // Rebuild at each search: an asynchronously updated panel can replace its headings.
 const sections=()=>Array.from(content.querySelectorAll('h2,h3,h4,h5,h6,details > summary'))
  .filter(node=>!node.closest('table,svg,nav')&&visible(node))
  .map(node=>({node,title:sectionTitle(node)})).filter(item=>item.title);
 const controls=()=>Array.from(content.querySelectorAll('select[id],textarea[id],input[type=date][id],input[type=search][id]'))
  .filter(node=>Object.hasOwn(fields,node.id))
  .map(node=>({node,title:fields[node.id],field:true})).filter(available);
 const filter=action('입력 항목만 보기');
 filter.hidden=!controls().length;
 filter.className='phase2-fields-only';
 filter.setAttribute('aria-pressed','false');
 filter.onclick=()=>{
  const active=filter.getAttribute('aria-pressed')!=='true';
  filter.setAttribute('aria-pressed',String(active));
  filter.textContent=active?'전체 항목 보기':'입력 항목만 보기';
  render();
 };
 status.before(filter);
 function render(){
  list.replaceChildren();
  const query=normalize(input.value);
  const currentControls=controls(),fieldsOnly=filter.getAttribute('aria-pressed')==='true';
  filter.hidden=!fieldsOnly&&!currentControls.length;
  const items=fieldsOnly?currentControls:[...sections(),...currentControls];
  for(const item of items){
   if(!normalize(item.title).includes(query)||!available(item))continue;
   const button=action(item.field?'입력 · '+item.title:item.title);
   if(item.field)button.dataset.field=item.node.id;
   button.onclick=()=>{
    if(!available(item)||!content.contains(item.node)||(!item.field&&sectionTitle(item.node)!==item.title)){
     render();input.focus();return;
    }
    dialog.close();
    dialog.remove();
    moveTo(item.node);
   };
   list.append(button);
  }
  list.scrollTop=0;
  status.textContent=list.childElementCount?'현재 화면의 항목 '+list.childElementCount+'개 · 선택하면 해당 위치로 이동합니다.':'일치하는 항목이 없습니다.';
 }
 list.onkeydown=event=>{
  if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
  const node=event.target;
  const next={ArrowDown:node.nextElementSibling,ArrowUp:node.previousElementSibling||input,
   Home:list.firstElementChild,End:list.lastElementChild};
  if(!Object.hasOwn(next,event.key))return;
  event.preventDefault();next[event.key]?.focus();
 };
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
