import {showAuditRows} from './directional-audit-list.mjs';

export function showInputDifferences(box,r){
 box.replaceChildren();
 const add=(parent,tag,text)=>{
  const node=box.ownerDocument.createElement(tag);
  node.textContent=text;parent.append(node);return node;
 };
 const rows=r.differences;
 add(box,'p',r.through+'까지 이전 '+r.previous+'건 · 현재 '+r.current+'건 · 다른 날짜 '+rows.length+'건');
 if(!rows.length)return;
 const labels={added:'추가',removed:'누락',open:'시가',high:'고가',low:'저가',close:'종가',volume:'거래량'};
 const field=add(add(box,'label','변경 항목 '),'select','');
 field.style.minHeight='48px';
 add(field,'option','전체 날짜').value='';
 for(const [key,label] of Object.entries(labels)){
  const n=rows.filter(x=>x.changed.includes(key)).length;
  if(n)add(field,'option',label+' '+n+'건').value=key;
 }
 add(box,'p','한 날짜에 여러 항목이 달라질 수 있습니다. 목록을 좁혀도 일괄 기록은 계속 보류됩니다.');
 const view=add(box,'div','');
 function draw(){
  const group=field.value?rows.filter(x=>x.changed.includes(field.value)):rows;
  view.replaceChildren();
  add(view,'p',group[0].date+' ~ '+group.at(-1).date+' · '+group.length+'건');
  showAuditRows(view,group,'시세 차이',(root,x)=>{
   const line=add(root,'p',x.date+' · '+x.changed.map(k=>labels[k]).join(', '));
   line.dataset.diffDate=x.date;
  },{field:'변경일',value:x=>x.date});
 }
 field.onchange=draw;draw();
}
