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
 const saved=sessionStorage.getItem(key);
 if(Object.hasOwn(indices,saved))picker.value=saved;
 picker.addEventListener('change',()=>sessionStorage.setItem(key,picker.value));
}
export const indices={NDX:'나스닥100',SPX:'S&P 500'};
export function plot(root,lines,labels,marks=[]){
 const colors=['#6bcaff','#ffcb74','#76efb8','#ef92d4'];
 const canvas=el(root,'canvas');
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',Object.keys(lines).join(' · '));
 Object.keys(lines).forEach((name,i)=>el(root,'span','━ '+name+'　').style.color=colors[i]);
 const data=Object.values(lines),values=data.flat().filter(Number.isFinite);
 const lo=Math.min(...values),hi=Math.max(...values);
 const draw=()=>{
  if(!canvas.isConnected){observer.disconnect();return;}
  const w=canvas.clientWidth,h=canvas.clientHeight,d=devicePixelRatio;
  canvas.width=w*d;canvas.height=h*d;
  const c=canvas.getContext('2d');c.scale(d,d);
  const x=i=>64+(w-74)*i/Math.max(1,labels.length-1);
  const y=v=>hi===lo?h/2:28+(h-66)*(hi-v)/(hi-lo);
  c.font='12px sans-serif';c.fillStyle='#bbcee8';c.strokeStyle='#32435c';
  for(let i=0;i<=4;i++){
   const v=lo+(hi-lo)*i/4;
   c.fillText(fmt(v),0,y(v)+4,60);c.fillRect(62,y(v),w-67,.35);
   if(lo===hi)break;
  }
  c.fillText(labels[0],61,h-9,(w-74)/2);c.textAlign='right';
  c.fillText(labels.at(-1),w-5,h-9,(w-74)/2);
  data.forEach((line,j)=>{
   c.strokeStyle=c.fillStyle=colors[j];c.lineWidth=2;c.setLineDash(j===1?[6,3]:[]);
   c.beginPath();
   line.forEach((v,i)=>{
    if(!Number.isFinite(v))return;
    if(!Number.isFinite(line[i-1]))c.moveTo(x(i),y(v));else c.lineTo(x(i),y(v));
    if(line.length<15)c.fillRect(x(i)-2,y(v)-2,4,4);
   });c.stroke();
  });
  c.setLineDash([]);c.textAlign='center';
  for(const [i,text] of marks){
   c.fillStyle='#fff';c.fillText(text,Math.min(w-25,Math.max(25,x(i))),16);
   c.fillRect(x(i),22,1,h-50);
  }
 };
 const observer=new ResizeObserver(draw);observer.observe(canvas);
}
