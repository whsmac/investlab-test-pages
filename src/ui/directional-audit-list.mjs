// Display rows only. Keep the original cohort, order and metrics intact.
export function showAuditList(root,records,title,format){
 showAuditRows(root,records,title,(parent,row)=>{
  const node=root.ownerDocument.createElement('p');
  node.textContent=format(row);parent.append(node);
 });
}
export function showAuditRows(root,records,title,render){
 const add=(parent,tag,text='')=>{
  const node=root.ownerDocument.createElement(tag);
  node.textContent=text;parent.append(node);return node;
 };
 const size=20;
 if(records.length<=size){
  for(const row of records)render(root,row);
  return;
 }
 const panel=add(root,'div');
 panel.dataset.auditList=title;
 panel.setAttribute('role','group');panel.setAttribute('aria-label',title);
 const label=add(panel,'label',title+' 기준일 ');
 const date=add(label,'input');date.type='date';
 const button=(text,fn)=>{
  const b=add(panel,'button',text);b.type='button';b.onclick=fn;return b;
 };
 let offset=0,shown=records;
 const clear=button('전체 날짜',()=>{date.value='';filter();});
 const previous=button('이전 20건',()=>{offset-=size;draw();});
 const next=button('다음 20건',()=>{offset+=size;draw();});
 const status=add(panel,'p');status.setAttribute('role','status');
 const rows=add(panel,'div');
 function draw(){
  previous.disabled=offset===0;
  next.disabled=offset+size>=shown.length;
  clear.disabled=!date.value;
  const page=shown.slice(offset,offset+size);
  status.textContent=(shown.length?(offset+1)+'~'+(offset+page.length)+' / '+shown.length+'건':'해당 기준일 없음')+
   (date.value?' · 전체 '+records.length+'건 중 표시 · 집계 유지':'');
  rows.replaceChildren();
  for(const row of page)render(rows,row);
 }
 function filter(){
  offset=0;
  shown=date.value?records.filter(r=>r.anchor===date.value):records;
  draw();
 }
 date.onchange=filter;
 draw();
}
