import {axisFont,axisTicks,positions,levelScale} from './chart-axis.mjs';
export function el(parent,tag,text=''){
 const node=document.createElement(tag);
 node.textContent=text;
 parent.append(node);
 return node;
}
export function fold(parent,title){
 const box=el(parent,'details');
 el(box,'summary',title);
 return box;
}
export function select(parent,label,entries){
 const node=el(el(parent,'label',label+' '),'select');
 for(const [key,name] of Object.entries(entries))el(node,'option',name).value=key;
 return node;
}
export function input(parent,label,type='text',value=''){
 const node=el(el(parent,'label',label),'input');
 node.type=type;node.required=true;node.value=value;
 if(type==='number'){node.step='any';node.min=0;}
 return node;
}
export const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
export function linkIndex(picker){
 const key='phase25.index';
 picker.dataset.publicIndex='';
 const saved=sessionStorage.getItem(key);
 if(Object.hasOwn(indices,saved))picker.value=saved;
 picker.addEventListener('change',()=>sessionStorage.setItem(key,picker.value));
}
export const indices={NDX:'나스닥100',SPX:'S&P 500'};

// Navigate actual samples, including sparse calendars, without interpolating dates.
export function pointControls(reading,move){
 const bar=document.createElement('div');
 bar.className='point-controls';
 bar.setAttribute('role','group');
 bar.setAttribute('aria-label','차트 관측값 이동');
 reading.after(bar);
 let current,anchor,limit;
 function action(text,title,index){
  const button=el(bar,'button',text);
  button.type='button';
  button.setAttribute('aria-label',title);
  button.onclick=()=>move(index());
  return button;
 }
 const prev=action('‹','이전 지점',()=>current-1);
 const reset=action('기준점','차트 기준점',()=>anchor);
 const end=action('마지막','차트 마지막 지점',()=>limit);
 const next=action('›','다음 지점',()=>current+1);
 return (i,last,base)=>{
  current=i;limit=last;anchor=base;
  bar.hidden=last<1;
  prev.disabled=i===0;
  next.disabled=end.disabled=i===last;
  reset.hidden=base<0||base===last;
  reset.disabled=i===base;
 };
}

// Touch starts undecided. Let the browser handle vertical pan without
// overwriting the selected observation or the synchronized comparison.
export function chartPointer(node,pick){
 let touch;
 node.onpointerdown=e=>{
  if(e.pointerType!=='touch'){
   if(e.button===0){
    node.setPointerCapture?.(e.pointerId);
    pick(e);
   }
   return;
  }
  touch=e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
 };
 function move(e,release){
  if(touch?.id!==e.pointerId)return;
  const dx=Math.abs(e.clientX-touch.x),dy=Math.abs(e.clientY-touch.y);
  if(!touch.drag&&Math.max(dx,dy)>=7){
   if(dy>=dx){touch=null;return;}
   touch.drag=true;
  }
  if(release||touch.drag)pick(e);
  if(release)touch=null;
 }
 node.onpointermove=e=>{
  if(e.pointerType==='touch')move(e,false);
  else if(e.pointerType==='mouse'||e.buttons)pick(e);
 };
 node.onpointerup=e=>move(e,true);
 node.onpointercancel=()=>{touch=null;};
}

export function plot(root,lines,labels,marks=[],{calendar=false,sources=[],reference=-1,breaks=[],solid=false,step=false,formatValue=fmt,onRead,readingNote,legendLabels=[]}={}){
 const palette=['#6bcaff','#ffcb74','#76efb8','#ef92d4'];
 const names=Object.keys(lines),data=Object.values(lines),values=data.flat().filter(Number.isFinite);
 if(!values.length||!labels.length)return;
 const forecast=names.findIndex(name=>/전망|모델 추정/.test(name));
 const dash=solid?-1:forecast>=0?forecast:1;
 const colors=palette.slice();
 if(forecast>1)[colors[1],colors[forecast]]=[colors[forecast],colors[1]];
 const canvas=el(root,'canvas');
 const legend=el(root,'div');legend.className='plot-legend';
 const reading=el(root,'output');reading.className='plot-reading';
 names.forEach((name,i)=>el(legend,'span',(i===dash?'┄ ':'━ ')+(legendLabels[i]??name)).style.color=colors[i]);
 const ratios=positions(labels,calendar);
 const sameDate=calendar&&new Set(labels).size!==labels.length;
 const sync=pointControls(reading,selectPoint);
 let selected=reference>0?reference:labels.length-1,pixels=[],axes;
 canvas.tabIndex=0;
 canvas.setAttribute('role','slider');
 canvas.setAttribute('aria-label',names.join(' · '));
 canvas.setAttribute('aria-valuemin','0');
 canvas.setAttribute('aria-valuemax',labels.length-1);
 function draw(){
  if(!canvas.isConnected){observer.disconnect();return;}
  const w=canvas.clientWidth,h=canvas.clientHeight,d=devicePixelRatio;
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*d))canvas.width=Math.round(w*d);
  if(canvas.height!==Math.round(h*d))canvas.height=Math.round(h*d);
  const c=canvas.getContext('2d');
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  c.font=axisFont(w);c.lineJoin='round';
  const measure=text=>c.measureText(text).width;
  const top=marks.length?30:12,bottom=h-30;
  // Pointer movement changes the reading, not the chart geometry.
  if(!axes||axes.w!==w||axes.h!==h||axes.top!==top||axes.d!==d){
   const scale=levelScale(values,bottom-top);
   const levels=scale.ticks.map(v=>({v,text:scale.format(v)}));
   const left=Math.ceil(Math.max(...levels.map(t=>measure(t.text)))+10),right=w-8;
   pixels=ratios.map(t=>left+(right-left)*t);
   const ticks=axisTicks(labels,i=>pixels[i],left,right,measure,reference>=0?reference:marks[0]?.[0]);
   axes={w,h,top,d,scale,levels,left,right,ticks};
  }
  const {scale,levels,left,right,ticks}=axes;
  const x=i=>pixels[i],y=v=>top+(bottom-top)*scale.ratio(v);
  if(reference>=0&&reference<labels.length-1){
   c.fillStyle='#ffcb7410';c.fillRect(x(reference),top,right-x(reference),bottom-top);
  }
  c.textAlign='right';c.fillStyle='#d5e2f5';
  for(const {v,text} of levels){
   c.fillText(text,left-7,y(v)+4);
   c.strokeStyle='#354862';c.lineWidth=1;c.beginPath();c.moveTo(left,y(v));c.lineTo(right,y(v));c.stroke();
  }
  c.textAlign='left';
  for(const tick of ticks){
   c.fillStyle='#d5e2f5';c.fillText(tick.text,tick.start,h-8);
   c.fillStyle='#94a9ca26';c.fillRect(x(tick.i),top,1,bottom-top);
  }
  const marked=marks.filter(([i])=>Number.isFinite(x(i)));
  let edge=0;
  for(const [i,text] of marked.slice().sort((a,b)=>a[0]-b[0])){
   c.fillStyle='#a6bad588';c.fillRect(x(i),top,1,bottom-top);
   const width=measure(text),start=Math.max(0,Math.min(w-width,x(i)-width/2));
   if(start>=edge){c.fillStyle='#fff';c.fillText(text,start,17,w);edge=start+width+8;}
  }
  c.fillStyle='#b3d7ff88';c.fillRect(x(selected),top,1,bottom-top);
  const highlights=[];
  const details=[labels[selected],...marked.filter(([i])=>i===selected).map(m=>m[1])];
  data.forEach((line,j)=>{
   const color=colors[j];
   c.strokeStyle=color;c.lineWidth=2.4;c.setLineDash(j===dash?[6,4]:[]);
   c.beginPath();
   line.forEach((v,i)=>{
    if(!Number.isFinite(v))return;
    if(sameDate||breaks[i]||!Number.isFinite(line[i-1]))c.moveTo(x(i),y(v));
    else{
     if(step&&v!==line[i-1])c.lineTo(x(i),y(line[i-1]));
     c.lineTo(x(i),y(v));
    }
   });
   c.stroke();c.setLineDash([]);
   line.forEach((v,i)=>{
    if(!Number.isFinite(v))return;
    // The projection starts on the observed close for line continuity only.
    if(j===forecast&&i===reference&&data[0][i]===v)return;
    const active=calendar?labels[i]===labels[selected]:i===selected;
    if(active){
     highlights.push({i,v,color});
     details.push((sources[i]||names[j])+' '+formatValue(v));
     return;
    }
    // Keep the full path and hit targets. Only thin dots inside continuous runs.
    if(Number.isFinite(line[i+1])&&Number.isFinite(line[i-1])){
     if(!calendar&&line.length>14)return;
     if(calendar&&!sameDate&&!breaks[i]&&!breaks[i+1]&&Math.min(x(i)-x(i-1),x(i+1)-x(i))<9)return;
    }
    c.fillStyle=color;c.beginPath();c.arc(x(i),y(v),2.9,0,Math.PI*2);c.fill();
   });
  });
  for(const {i,v,color} of highlights){
   c.fillStyle=color;c.beginPath();c.arc(x(i),y(v),4.5,0,Math.PI*2);c.fill();
   c.strokeStyle='#101b2d';c.lineWidth=1.5;c.stroke();
  }
  const note=readingNote?.(selected);
  if(note)details.push(note);
  const text=details.join(' · ');
  if(reading.textContent!==text)reading.textContent=text;
  if(canvas.getAttribute('aria-valuenow')!==String(selected))onRead?.(selected);
  sync(selected,labels.length-1,reference);
  canvas.setAttribute('aria-valuenow',selected);
  canvas.setAttribute('aria-valuetext',text);
 }
 function selectPoint(index){
  if(!Number.isInteger(index)||index<0||index>=labels.length||selected===index)return;
  selected=index;draw();
 }
 function pick(event){
  const offset=event.clientX-canvas.getBoundingClientRect().left;
  const index=pixels.reduce((best,x,i)=>Math.abs(x-offset)<Math.abs(pixels[best]-offset)?i:best,0);
  selectPoint(index);
 }
 chartPointer(canvas,pick);
 canvas.onkeydown=e=>{
  const index={ArrowLeft:selected-1,ArrowDown:selected-1,ArrowRight:selected+1,ArrowUp:selected+1,Home:0,End:labels.length-1}[e.key];
  if(!Number.isInteger(index))return;
  e.preventDefault();selectPoint(index);
 };
 const observer=new ResizeObserver(draw);observer.observe(canvas);
 return selectPoint;
}
