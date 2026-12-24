// Display rows only. Keep the original cohort, order and metrics intact.
export function showAuditList(root,records,title,format,options){
 showAuditRows(root,records,title,(parent,row)=>{
  const node=root.ownerDocument.createElement('p');
  node.textContent=format(row);parent.append(node);
 },options);
}
export function showAuditRows(root,records,title,render,{field='기준일',value=r=>r.anchor,search=false}={}){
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
 const label=add(panel,'label',title+' '+field+' ');
 const date=add(label,'input');date.type=search?'search':'date';date.style.cssText='max-width:100%;min-height:48px;font-size:17px;box-sizing:border-box';
 const button=(text,fn,fallback=()=>status)=>{
  const b=add(panel,'button',text);b.type='button';
  b.onclick=()=>{
   const focused=root.ownerDocument.activeElement===b;
   fn();
   // Disabling the active button at a page boundary must not lose the
   // keyboard user's place. Keep focus on enabled next/previous buttons.
   if(focused&&b.disabled)fallback().focus({preventScroll:true});
  };
  return b;
 };
 let offset=0,shown=records;
 const clear=button(search?'검색 해제':'전체 날짜',()=>{date.value='';filter();},()=>date);
 const first=button('처음',()=>{offset=0;draw();});
 const previous=button('이전 20건',()=>{offset-=size;draw();});
 const next=button('다음 20건',()=>{offset+=size;draw();});
 const last=button('마지막',()=>{offset=Math.max(0,Math.floor((shown.length-1)/size)*size);draw();});
 const status=add(panel,'p');status.setAttribute('role','status');status.tabIndex=-1;
 const rows=add(panel,'div');
 function draw(){
  first.disabled=previous.disabled=offset===0;
  last.disabled=next.disabled=offset+size>=shown.length;
  clear.disabled=!date.value;
  const page=shown.slice(offset,offset+size);
  status.textContent=(shown.length?(offset+1)+'~'+(offset+page.length)+' / '+shown.length+'건':'해당 '+field+' 없음')+
   (date.value.trim()?' · 전체 '+records.length+'건 중 표시 · 집계 유지':'');
  rows.replaceChildren();
  for(const row of page)render(rows,row);
 }
 function filter(){
  offset=0;
  const query=date.value.trim().toLowerCase();
  shown=query?records.filter(r=>search?String(value(r)??'').toLowerCase().includes(query):value(r)===query):records;
  draw();
 }
 if(search)date.oninput=filter;else date.onchange=filter;
 draw();
}
