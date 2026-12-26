import {m2EditionView} from '../market/phase15-m2-edition-history.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const comparison=s=>({'new-to-stored-history':'보관 이력 첫 등장',unchanged:'직전 보관값 동일',revised:'직전 보관값 수정'}[s]||'미확인');
function select(label,values,selected,change){
 const wrap=el('label','muted',label+' '),input=el('select');
 input.setAttribute('aria-label',label);
 for(const v of values){const o=el('option','',v);o.value=v;input.append(o);}
 input.value=selected;input.onchange=()=>change(input.value);wrap.append(input);return wrap;
}
function link(url){const a=el('a','muted','공식 보관 발표 출처');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
export function renderM2History(root,history,selection={},onSelect=()=>{}){
 root.replaceChildren();let v=m2EditionView(history,selection);
 if(!v.edition)v=m2EditionView(history);
 if(!v.edition){root.append(el('p','warning','본인 보관 발표본 미확인'));return;}
 root.append(el('p','muted','같은 기존 H.6 보관 발표자료 · 날짜 단위 비교 · 최초 공표/가용 시각 미확인 · 개인 연구용'));
 const controls=el('div','phase15-watch-edit');
 controls.append(select('보관 발표일',v.releaseDates,v.edition.releaseDate,d=>onSelect({releaseDate:d})),select('관측월',v.months,v.month,m=>onSelect({releaseDate:v.edition.releaseDate,month:m})));
 root.append(controls,link(v.edition.sourceUrl));
 const table=el('table','phase15-table'),head=el('thead'),tr=el('tr');
 for(const label of ['관측월','선택 발표값(USD 십억)','직전 보관값','비교']){const th=el('th','',label);th.scope='col';tr.append(th);}
 head.append(tr);table.append(head);const body=el('tbody');
 for(const r of v.edition.rows){const row=el('tr');for(const val of [r.month,r.value,r.priorValue??'—',comparison(r.comparison)])row.append(el('td','',val));body.append(row);}
 table.append(body);const scroll=el('div','phase15-table-scroll');scroll.append(table);root.append(scroll,el('h4','','선택 관측월 '+v.month+' · 수정 이력'));
 const historyList=el('ul','phase15-members');
 for(const row of v.monthHistory){const li=el('li','',row.releaseDate+' · '+row.value+' USD 십억 · '+comparison(row.comparison)+(row.priorRelease?' · 직전 '+row.priorRelease+' / '+row.priorValue:''));li.append(link(row.sourceUrl));historyList.append(li);}
 root.append(historyList);
}
