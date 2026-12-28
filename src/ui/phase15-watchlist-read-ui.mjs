const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const button=(label,action)=>{const b=el('button','',label);b.type='button';b.onclick=action;return b;};
export function renderWatchlistRead(root,controller,options={}){
 const view=controller.view(options);root.replaceChildren();
 root.append(el('p','muted','통합원장의 기존 서버 저장 목록만 조회 · 관심종목 편집은 통합원장에서만 · 추가 시세 수집 없음'),el('p',view.status==='ready'?'muted':'warning',view.message));
 const edit=el('a','muted','통합원장 관심종목 관리');edit.href='./pilot-ledger.html#watchManagement';root.append(edit);
 if(view.status==='inactive'){root.append(button('본인 인증 후 관심종목 불러오기',()=>void controller.open({consent:true})));return;}
 if(view.status==='checking'){root.append(button('조회 취소',()=>controller.clear()));return;}
 if(view.updatedAt)root.append(el('p','muted','원장 저장 시각 '+view.updatedAt+' · '+view.count+'개'));
 const known=view.items.filter(x=>x.latest&&x.source).length,comparable=view.items.filter(x=>x.change&&x.source).length;
 root.append(el('p','muted','기존 종가 확인 '+known+'/'+view.count+' · 선택 기간 비교 '+comparable+'/'+view.count+' · 종목별 가격 기준일·원천 아래 표시'));
 const list=el('ul','phase15-members');
 for(const x of view.items){
  const li=el('li','phase15-watch-row'),value=el('div');
  value.append(el('strong','',x.ticker),el('div','muted',(x.latest?num(x.latest.value)+' · '+x.latest.date:'가격 미확인')+' · '+(x.change?num(x.change.value)+' '+x.change.unit:'—')+' · '+x.status));
  if(x.baseline)value.append(el('span','muted','비교 '+x.baseline));
  if(x.source){const link=el('a','muted',x.source.label);link.href=x.source.url;link.target='_blank';link.rel='noopener noreferrer';value.append(link);}
  li.append(value);list.append(li);
 }
 root.append(list,button('다시 조회',()=>void controller.open({consent:true})),button('본인 목록 해제',()=>controller.clear()));
}

