export const fmt=(n,d=2)=>n.toLocaleString('ko-KR',{minimumFractionDigits:d,maximumFractionDigits:d});
export const sign=(n,d=2)=>(n>0?'+':'')+fmt(n,d);
export const date=(s,long=false)=>s.slice(long?2:5).replaceAll('-','.');
export const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const colors=['#58e4c0','#87aeff','#ffcc79'];
const txt=(x,y,s,c='#aabdd1',a='middle')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+a+'">'+safe(s)+'</text>';
const svg=(w,h,label,content)=>'<svg class="mb-chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+safe(label)+'">'+content+'</svg>';
export function trajectory(lines,{mini=false,tall=false,low=false,label=null,color:singleColor=null}={}){
 const pts=lines[0].points;
 if(pts.length<2)return '';
 const vals=lines.flatMap(l=>l.points.map(p=>p.value));
 const max=Math.max(...vals),min=Math.min(...vals),W=mini?120:322,H=mini?38:tall?198:156;
 const left=5,right=W-(mini?5:43),bottom=H-(mini?5:31);
 const t0=Date.parse(pts[0].date),t1=Date.parse(pts.at(-1).date);
 const x=i=>left+(right-left)*(t1>t0?(Date.parse(pts[i].date)-t0)/(t1-t0):i/(pts.length-1));
 const y=v=>bottom-(bottom-9)*(max===min ? 0.5 : (v-min)/(max-min));
 let out='';
 if(!mini){
  for(const v of new Set([min,0,max])){
   if(v!==0&&Math.abs(y(v)-y(0))<12)continue;
   out+='<path d="M5 '+y(v)+'H'+right+'" stroke="#314459" stroke-dasharray="'+(v?'0':'2 3')+'"/>'+txt(W-1,y(v)+4,(v?sign(v,1):'0')+'%',undefined,'end');
  }
  for(const i of new Set(pts.length<=3?[0,pts.length-1]:[0,Math.floor((pts.length-1)/2),pts.length-1]))
   out+=txt(x(i),H-9,date(pts[i].date,pts[0].date.slice(0,4)!==pts.at(-1).date.slice(0,4)),undefined,i===0?'start':i===pts.length-1?'end':'middle');
  if(lines.length>1)out+='<defs><linearGradient id="mb-fade" x2="0" y2="1"><stop stop-color="#58e4c0" stop-opacity=".22"/><stop offset="1" stop-color="#58e4c0" stop-opacity="0"/></linearGradient></defs>';
 }
 lines.forEach(({points},j)=>{
  const color=singleColor||colors[mini?2:j];
  const d='M'+points.map((p,i)=>x(i).toFixed(2)+' '+y(p.value).toFixed(2)).join('L');
  if(!mini&&!j&&lines.length>1&&points.length>3)out+='<path d="'+d+'V'+bottom+'H5Z" fill="url(#mb-fade)"/>';
  const trough=low?Math.min(...points.map(a=>a.value)):null;
  const i=low?points.findIndex(p=>p.value===trough):points.length-1;
  out+='<path d="'+d+'" stroke="'+color+'" stroke-width="2" stroke-linejoin="round" fill="none"/><circle cx="'+x(i)+'" cy="'+y(points[i].value)+'" r="'+(low?5:3.4)+'" fill="'+color+'" stroke="#091321"/>';
 });
 return svg(W,H,label||(mini?'미 국채 10년물 금리 추이':'나스닥100과 S&P 500 공통 관측일 등락률 비교'),out);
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

// Compact contract chart for the six-quarter comparison only. Numeric ranges,
// directional reports and forecasts have separate marks; zero and negatives
// are visible against the same baseline. No broader-product value is inferred.
export function contractQuarterBars(rows){
 const W=340,H=184,left=31,right=337,top=29,bottom=125;
 const values=rows.flatMap(r=>[r.lo,r.hi,r.near]).filter(Number.isFinite);
 const high=Math.max(0,...values),low=Math.min(0,...values);
 const cap=Math.max(10,Math.ceil(high/10)*10),floor=low<0?Math.floor(low/5)*5:0;
 const y=v=>bottom-(v-floor)/(cap-floor)*(bottom-top),zero=y(0);
 const step=(right-left)/rows.length,x=i=>left+step*(i+.5);
 let out='',aria=[];
 // The gridlines and bars always use the original linear scale. Only label
 // positions are separated when adjacent ticks would collide (e.g. 0 and -5).
 const ticks=[...new Set([cap,0,floor])];
 const labelY=ticks.map(v=>y(v)+4);
 for(let i=labelY.length-2;i>=0;i--)labelY[i]=Math.min(labelY[i],labelY[i+1]-18);
 ticks.forEach((v,i)=>{
  const tickY=y(v),label=labelY[i],shifted=Math.abs(label-(tickY+4))>0.01;
  out+='<path d="M'+left+' '+tickY+'H'+right+'" stroke="#3b5068" stroke-width="'+(v===0?1.4:1)+'" stroke-dasharray="'+(v===0?'0':'2 3')+'"/>';
  if(shifted)out+='<path class="tracker-contract-axis-leader" d="M'+(left-5)+' '+(label-4)+'L'+left+' '+tickY+'" stroke="#8fa6bf" stroke-width="1" fill="none"/>';
  out+='<text class="tracker-contract-axis-label" x="'+(left-(shifted?7:4))+'" y="'+label+'" fill="#aabdd1" text-anchor="end">'+v+'%</text>';
 });
 rows.forEach((r,i)=>{
  const cx=x(i),w=25,color=r.kind==='전망'?colors[1]:r.kind==='추정'?colors[2]:colors[0];
  const status=r.secondary?'인용 전망':r.cfm?'CFM 전망':r.kind||'';
  let value='미확인';
  if(i&&r.quarter==='2027-Q1')out+='<path d="M'+(cx-step/2)+' 12V'+(bottom+3)+'" stroke="#8fa6bf" stroke-dasharray="3 3"/>';
  if(Number.isFinite(r.lo)&&Number.isFinite(r.hi)||Number.isFinite(r.near)){
   const lo=r.lo??r.near,hi=r.hi??r.near;
   value=(Number.isFinite(r.near)?'약 '+r.near:lo===hi?String(hi):lo+'~'+hi)+'%';
   const barTop=y(Math.max(0,hi)),barBottom=y(Math.min(0,lo));
   out+='<rect x="'+(cx-w/2)+'" y="'+barTop+'" width="'+w+'" height="'+Math.max(1,barBottom-barTop)+'" fill="'+color+'" opacity=".25"/>';
   if(Number.isFinite(r.near))out+='<path d="M'+(cx-w/2)+' '+y(hi)+'h'+w+'" stroke="'+color+'" stroke-width="2" stroke-dasharray="3 2"/>';
   else out+='<rect x="'+(cx-w/2)+'" y="'+(y(hi)-(lo===hi?1.5:0))+'" width="'+w+'" height="'+Math.max(3,y(lo)-y(hi))+'" rx="2" fill="'+color+'"/>';
   // Keep negative ranges and zero forecast labels above zero, not at a false positive height.
   out+=txt(cx,Math.min(y(hi),zero)-8,value,color);
  }else if(r.direction){
   value=r.direction;
   const labels=r.direction==='상승폭 확대 전망'?['상승폭','확대']:['상승'];
   labels.forEach((label,j)=>{out+=txt(cx,52+j*13,label,color)});
   out+='<path d="M'+cx+' 99V79m-6 6l6-6 6 6" fill="none" stroke="'+color+'" stroke-width="2"/>';
  }else out+=txt(cx,81,value);
  const label=r.quarter.slice(2,4)+'.'+r.quarter.at(-1)+'Q';
  out+=txt(cx,148,label,'#f3f7ff')+txt(cx,167,status,color);
  aria.push(label+' '+value+' '+status);
 });
 return svg(W,H,'계약가격 변화율(전분기 대비) · '+aria.join(', '),out);
}

// Actual quarter-end carrying amounts, with compact labels above each bar.
export function inventoryAmountBars(rows,unit,digits){
 const W=322,H=164,left=8,right=314,top=29,bottom=119;
 const cap=Math.max(1,...rows.map(r=>r.value))*1.14;
 const step=(right-left)/rows.length,x=i=>left+step*(i+.5),y=v=>bottom-v/cap*(bottom-top);
 let out='',aria=[];
 for(const v of [0,cap/2,cap])out+='<path d="M'+left+' '+y(v)+'H'+right+'" stroke="#31465e" stroke-dasharray="2 3"/>';
 rows.forEach((r,i)=>{
  const cx=x(i),v=r.value,py=y(v),value=fmt(v,digits),w=34;
  out+='<rect x="'+(cx-w/2)+'" y="'+py+'" width="'+w+'" height="'+(bottom-py)+'" fill="'+colors[0]+'" opacity=".28" rx="2"/><path d="M'+(cx-w/2)+' '+py+'h'+w+'" stroke="'+colors[0]+'" stroke-width="1.5"/>';
  out+='<text class="tracker-inventory-value" x="'+cx+'" y="'+(py-8)+'" fill="#edf5ff" text-anchor="middle">'+safe(value)+'</text>'+txt(cx,141,r.date.slice(2).replaceAll('-','.'),'#c0cfe1');
  aria.push(r.date+' '+value+' '+unit);
 });
 return svg(W,H,'보고 재고금액 · '+aria.join(', '),out);
}
