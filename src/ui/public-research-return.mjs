import {readPublicResearchReturn,publicResearchCoordinatesEqual} from '../analysis/knowledge-research-reference.mjs';
import {currentResearchComposeSelection,onResearchComposeSelection} from './shared-compose-selection.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
// A user must activate this panel. Opening a link never runs calculations,
// loads a file, writes storage or restores undisclosed/private assumptions.
export function mountPublicResearchReturn(module,anchor,apply){
 if(!anchor)return;
 const hash=location.hash,requested=readPublicResearchReturn(module,hash);
 if(!requested)return;
 const box=el('section');box.id='publicResearchReturn';box.className='panel';box.setAttribute('aria-label','저장 연구의 공개 조회조건');
 const desc=el('p',requested.description);desc.style.whiteSpace='pre-wrap';
 const button=el('button','공개 조회조건 적용');button.type='button';button.id='publicResearchReturnApply';button.style.minHeight='48px';
 const status=el('p','직접 적용하기 전에는 현재 화면을 변경하지 않습니다.');status.id='publicResearchReturnStatus';status.setAttribute('role','status');
 const match=el('p','');match.id='publicResearchReturnMatch';match.setAttribute('role','status');
 box.append(el('h3','저장 연구의 공개 조회조건'),desc,el('p','가격·원본 파일·개인 자산·비공개 가정은 전달되지 않습니다. 공개 좌표가 일치해도 원래 분석 결과나 당시 가용 자료가 같다는 의미가 아닙니다.'));
 if(module==='10')box.append(el('p','적용하면 현재 지수수준·수익률·개인 자산 가정 입력값을 비웁니다. 필요한 경우 먼저 현재 화면의 입력을 정리하세요.'));
 box.append(button,status,match);
 anchor.before(box);
 function update(){
  const live=location.hash===hash;
  box.hidden=!live;if(!live)return;
  const current=currentResearchComposeSelection(module);
  match.textContent=current?(publicResearchCoordinatesEqual(module,requested.context,current)?'현재 표시 결과의 공개 좌표 일치 · 원자료·결과 동일 여부 미확인':'현재 표시 결과의 공개 좌표 다름'):'현재 계산 결과 없음 · 공개 좌표 일치 미확인';
 }
 button.onclick=()=>{if(location.hash!==hash)return;try{status.textContent=apply(requested.context);}catch(e){status.textContent='적용 보류 · '+e.message;}update();};
 onResearchComposeSelection(update);window.addEventListener('hashchange',update);update();
 return box;
}
