import {RESEARCH_MODEL_DEFINITIONS,researchModelTopics} from '../analysis/phase2-model-definitions.mjs';

// Seed research controls only. No model scores, weights or forecast changes.
export function mountPatternModelChoices(controls,choices,detail){
 const add=(p,t,value='')=>{const el=document.createElement(t);el.textContent=value;p.append(el);return el;};
 const root=document.createElement('section');root.id='patternModelChoices';
 const pick=add(add(root,'label','연구모델별 비교 항목 '),'select');
 pick.style.maxWidth='100%';pick.id='patternModelChoice';
 pick.add(new Option('직접 선택',''));
 for(const d of RESEARCH_MODEL_DEFINITIONS)pick.add(new Option(d.id+' · '+d.label,d.id));
 const show=add(root,'button','비교 항목 열기');show.type='button';show.disabled=true;
 const note=add(root,'p');note.setAttribute('role','status');
 const boxes=[...choices.querySelectorAll('input')];
 function subset(){
  const topics=researchModelTopics(pick.value)?.components??[];
  return topics.flatMap(x=>x.key==='technical'?['price','moving-average']:[x.key]);
 }
 function explain(){
  show.disabled=!pick.value;
  note.textContent=pick.value?researchModelTopics(pick.value).components.map(x=>x.label).join(' · ')+
   ' — 기술적 조건은 주가와 이동평균선입니다. 거래량과 기관 조건은 직접 선택한 상태를 유지합니다. 모델 가중치와 예측은 적용하지 않습니다.':'';
 }
 pick.onchange=explain;
 show.onclick=()=>{
  if(!pick.value)return;
  const ids=subset();
  for(const input of boxes){
   if(['volume','institution-cycle','institution-flow'].includes(input.value))continue;
   const wanted=ids.includes(input.value);
   if(input.checked!==wanted){
    input.checked=wanted;
    input.dispatchEvent(new Event('change'));
   }
  }
  controls.open=detail.open=true;
  note.textContent='비교 항목 준비 · 선택 내용과 필요한 자료를 확인한 뒤 별도 검색을 실행하세요. 실제 모델은 변경하지 않습니다.';
  detail.querySelector('summary').focus();
 };
 choices.addEventListener('change',()=>{pick.value='';explain();});
 controls.before(root);
}
