export const fmt=(n,d=2)=>n.toLocaleString('ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d});
export const sign=(n,d=2)=>(n>0?'+':'')+fmt(n,d);
export const date=(s,long=false)=>s.slice(long?2:5).replaceAll('-','.');
export const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const colors=['#58e4c0','#87aeff','#ffcc79'];
const txt=(x,y,s,c='#aabdd1',a='middle')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+a+'">'+safe(s)+'</text>';
const svg=(w,h,label,content)=>'<svg class="mb-chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+safe(label)+'">'+content+'</svg>';
export function trajectory(lines,{mini=false,tall=false,low=false}={}){
 const pts=lines[0].points;
 if(pts.length<2)return '';
 const vals=lines.flatMap(l=>l.points.map(p=>p.value));
 const max=Math.max(...vals),min=Math.min(...vals),W=mini?120:322,H=mini?38:tall?198:156;
 const left=5,right=W-(mini?5:43),bottom=H-(mini?5:31);
 const x=i=>left+(right-left)*i/(pts.length-1);
 const y=v=>bottom-(bottom-9)*(max===min ? 0.5 : (v-min)/(max-min));
 let out='';
 if(!mini){
  for(const v of new Set([min,0,max])){
   if(v!==0&&Math.abs(y(v)-y(0))<12)continue;
   out+='<path d="M5 '+y(v)+'H'+right+'" stroke="#314459" stroke-dasharray="'+(v?'0':'2 3')+'"/>'+txt(W-1,y(v)+4,(v?sign(v,1):'0')+'%',undefined,'end');
  }
  for(const i of new Set(pts.length<=3?[0,pts.length-1]:[0,Math.floor((pts.length-1)/2),pts.length-1]))
   out+=txt(x(i),H-9,date(pts[i].date,pts[0].date.slice(0,4)!==pts.at(-1).date.slice(0,4)),undefined,i===0?'start':i===pts.length-1?'end':'middle');
  out+='<defs><linearGradient id="mb-fade" x2="0" y2="1"><stop stop-color="#58e4c0" stop-opacity=".22"/><stop offset="1" stop-color="#58e4c0" stop-opacity="0"/></linearGradient></defs>';
 }
 lines.forEach(({points},j)=>{
  const color=colors[mini?2:j];
  const d='M'+points.map((p,i)=>x(i).toFixed(2)+' '+y(p.value).toFixed(2)).join('L');
  if(!mini&&!j&&points.length>3)out+='<path d="'+d+'V'+bottom+'H5Z" fill="url(#mb-fade)"/>';
  const trough=low?Math.min(...points.map(a=>a.value)):null;
  const i=low?points.findIndex(p=>p.value===trough):points.length-1;
  out+='<path d="'+d+'" stroke="'+color+'" stroke-width="2" stroke-linejoin="round" fill="none"/><circle cx="'+x(i)+'" cy="'+y(points[i].value)+'" r="'+(low?5:3.4)+'" fill="'+color+'" stroke="#091321"/>';
 });
 return svg(W,H,mini?'미 국채 10년물 금리 추이':'나스닥100과 S&P 500 공통 관측일 등락률 비교',out);
}
export function bars(rows,unit='%'){
 const dense=rows.length>4,quantity=unit!=='%'&&unit!=='주';
 const ns=rows.flatMap(r=>[r.lo,r.hi,r.near]).filter(Number.isFinite);
 if(!ns.length&&!rows.some(r=>r.direction))return '<div class="mb-empty">복원된 발표 자료가 없습니다.</div>';
 const max=Math.max(1,...ns),min=Math.min(0,...ns);
 const cap=Math.ceil(max/(max>20?10:2))*(max>20?10:2);
 const y=v=>128-99*(v-min)/(cap-min),z=y(0),step=(322-(dense?0:32))/rows.length;
 let out='',aria=[];
 for(const v of new Set([cap,cap/2,0,min])){
  out+='<path d="M32 '+y(v)+'H322" stroke="#304660" stroke-dasharray="2 3"/>';
  if(!dense&&!quantity)out+=txt(27,y(v)+4,v+unit,undefined,'end');
 }
 rows.forEach((r,i)=>{
  const x=322-step*(rows.length-i-.5),w=dense?24:32;
  const col=r.kind==='전망'?(dense?colors[2]:colors[1]):r.kind==='추정'?colors[2]:colors[0];
  if(dense&&i&&rows[i-1].label!==r.label)out+='<path d="M'+(x-step/2)+' 12v120" stroke="#8fa6bf" stroke-dasharray="3 3"/>';
  const label=r.window||(dense?(r.quarter.slice(2,4)+'.'+r.quarter.at(-1)+'Q'):r.quarter.at(-1)+'분기');
  let value='미확인';
  if(Number.isFinite(r.lo)&&Number.isFinite(r.hi)||Number.isFinite(r.near)){
   const lo=r.lo??r.near,hi=r.hi??r.near;
   value=(r.near!=null?'약 '+hi:lo===hi?String(hi):lo+'~'+hi)+(dense?'':unit);
   out+='<g fill="'+col+'"><rect x="'+(x-w/2)+'" y="'+Math.min(z,y(hi))+'" width="'+w+'" height="'+Math.abs(z-y(hi))+'" opacity=".25"/>';
   if(r.near==null)out+='<rect x="'+(x-w/2)+'" y="'+y(hi)+'" width="'+w+'" height="'+Math.max(1,y(lo)-y(hi))+'" rx="2"/>';
   else out+='<path d="M'+(x-w/2)+' '+y(hi)+'h'+w+'" stroke="'+col+'" stroke-width="2" stroke-dasharray="3 2"/>';
   // Exact values remain in the accessible label and the linked report.
   const shown=quantity&&value.length>8?'':value;
   out+='</g>'+txt(x,Math.min(y(hi),z)-8,shown,col);
  }else if(r.direction){
   value=r.direction;
   out+='<path d="M'+x+' 108v-28m-6 7l6-7 6 7" fill="none" stroke="'+col+'" stroke-width="2"/>'+txt(x,69,value,col);
  }else out+=txt(x,95,value);
  out+=txt(x,147,label,'#f3f7ff')+txt(x,167,r.kind||'',col);
  aria.push(label+' '+value+' '+(r.kind||''));
 });
 return svg(322,175,unit+' · '+aria.join(', '),out);
}
