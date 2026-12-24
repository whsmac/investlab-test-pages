// Shared local source selector. Only explicit complete public HTTPS lines
// are offered; no clipboard permission, navigation, or destination retrieval.
import {quickDraftSources} from '../analysis/knowledge-drafts.mjs';
export function mountQuickSourcePicker(body,{id='quickSource',onChange=()=>{}}={}){
 const box=document.createElement('div'),select=document.createElement('select'),label=document.createElement('label'),note=document.createElement('p');
 select.id=id;select.style.cssText='width:100%;max-width:100%;min-width:0;min-height:48px;font-size:17px';
 label.htmlFor=id;label.textContent='본문에서 출처 선택 (선택 사항)';
 note.style.overflowWrap='anywhere';note.setAttribute('role','status');
 box.append(label,select,note);body.after(box);
 function describe(){
  note.textContent=select.value?'출처로 기록할 주소 · '+select.value:'출처를 선택하지 않아도 등록할 수 있습니다. 링크를 열거나 내용을 수집하지 않습니다.';
 }
 select.onchange=()=>{describe();onChange();};
 function refresh({clear=false}={}){
  const sources=quickDraftSources(body.value),prior=clear?'':select.value;
  select.replaceChildren(new Option('본문만 등록',''));
  for(const url of sources)select.add(new Option(url,url));
  if(sources.includes(prior))select.value=prior;
  box.hidden=!sources.length;describe();
 }
 refresh();
 return {select,refresh,clear:()=>refresh({clear:true})};
}
