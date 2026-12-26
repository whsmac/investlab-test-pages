// Render original stored units and version metadata; never confuse derived display with raw source values.
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export function renderScalarRevisions(root,item,selectedDate,onSelect=()=>{}){
 root.replaceChildren();const revisions=item.revisions||[],groups=new Map();
 if(!revisions.length)return;
 for(const row of revisions){const group=groups.get(row.date)||[];group.push(row);groups.set(row.date,group);}
 const dates=[...groups.keys()].sort().reverse(),date=groups.has(selectedDate)?selectedDate:dates[0],label=d=>item.datePrecision==='month'?d.slice(0,7):d;
 const wrap=el('label','phase15-edition-select','원천 관측 '+(item.datePrecision==='month'?'월':'일')),select=el('select');
 for(const d of dates){const o=el('option','',label(d)+' · '+groups.get(d).length+'개 보존판');o.value=d;select.append(o);}
 select.value=date;select.onchange=()=>{onSelect(select.value);renderScalarRevisions(root,item,select.value,onSelect);root.children[0]?.children?.[0]?.focus?.();};wrap.append(select);root.append(wrap,el('p','muted','원천 보존값과 원 단위 · 환산된 표시값이 아님'));
 const list=el('ul','phase15-members');
 for(const r of groups.get(date)){
  const li=el('li','',label(r.date)+' · '+r.value.toLocaleString('ko-KR',{maximumFractionDigits:8})+' '+r.unit+' · '+r.version+' · 수집 '+r.collectedAt+(r.estimated?' · 추정':''));
  const a=el('a','muted',' · '+r.source);a.href=r.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';li.append(a);list.append(li);
 }
 root.append(list);
}
