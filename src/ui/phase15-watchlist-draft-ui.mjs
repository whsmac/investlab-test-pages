import {DRAFT_LIMIT} from '../market/phase15-watchlist-draft.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const button=(label,action)=>{const b=el('button','',label);b.type='button';b.onclick=action;return b;};
export function renderWatchlistDraft(root,controller,options={}){
 const view=controller.view(options);root.replaceChildren();
 root.append(el('p','muted','현재 탭 임시 편집 · 서버 영구 저장 미연결 · 탭 이탈/연결 변경 시 임시 목록 삭제'),el('p',view.status==='ready'?'muted':'warning',view.message));
 if(view.status==='inactive'){
  root.append(button('본인 인증 후 임시 편집',()=>void controller.open({consent:true})));return;
 }
 if(view.status==='checking'){
  root.append(button('확인 취소·임시 목록 지우기',()=>controller.clear()));return;
 }
 const field=el('div','phase15-watch-edit'),input=el('input');input.type='text';input.maxLength=25;input.autocomplete='off';input.placeholder='예: TSLA';input.setAttribute('aria-label','관심종목 티커');
 const add=button('추가',()=>void controller.edit({type:'add',ticker:input.value}));add.disabled=view.count>=DRAFT_LIMIT;
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!add.disabled)void controller.edit({type:'add',ticker:input.value});}});
 field.append(input,add);root.append(field,el('p','muted','임시 목록 '+view.count+'/'+DRAFT_LIMIT+'개 · 이미 확보한 종가만 표시, 추가 가격 수집 없음'));
 const list=el('ul','phase15-members');
 for(const [i,x] of view.items.entries()){
  const li=el('li','phase15-watch-row'),value=el('div');
  value.append(el('strong','',x.ticker),el('div','muted',(x.latest?num(x.latest.value)+' · '+x.latest.date:'가격 미확인')+' · '+(x.change?num(x.change.value)+' '+x.change.unit:'—')+' · '+x.status));
  if(x.baseline)value.append(el('span','muted','비교 '+x.baseline));
  if(x.source){const link=el('a','muted',x.source.label);link.href=x.source.url;link.target='_blank';link.rel='noopener noreferrer';value.append(link);}
  const controls=el('div','phase15-watch-edit');
  const earlier=button('위',()=>void controller.edit({type:'move',ticker:x.ticker,direction:-1})),later=button('아래',()=>void controller.edit({type:'move',ticker:x.ticker,direction:1}));
  earlier.disabled=i===0;later.disabled=i===view.items.length-1;earlier.setAttribute('aria-label',x.ticker+' 위로');later.setAttribute('aria-label',x.ticker+' 아래로');
  const remove=button('제거',()=>void controller.edit({type:'remove',ticker:x.ticker}));remove.setAttribute('aria-label',x.ticker+' 제거');controls.append(earlier,later,remove);li.append(value,controls);list.append(li);
 }
 root.append(list,button('임시 목록 지우기',()=>controller.clear()));
}
