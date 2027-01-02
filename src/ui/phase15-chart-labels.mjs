// The major index cards use a 12 CSS-pixel axis font in a measured viewBox.
// Fixed viewBox charts shrink with their container; normalize numeric labels
// against the same *rendered* size rather than the unscaled SVG font-size.
export const CHART_LABEL_FLOOR=12;
export function chartLabelSize(base,scale,floor=CHART_LABEL_FLOOR){
 return Number.isFinite(base)&&base>0&&Number.isFinite(scale)&&scale>0?Math.max(base,Math.ceil(floor/scale*100)/100):null;
}
const selector='svg[viewBox]:not(.tracker-sector-map)';
function chart(node){
 return node?.matches?.(selector)&&!/(히트맵|비중)/.test(node.getAttribute('aria-label')||'');
}
const active=new WeakMap();
export function installChartLabels(root){
 if(!root||active.has(root)||typeof ResizeObserver==='undefined'||typeof MutationObserver==='undefined')return;
 const tracked=new Set(),baseStyles=new WeakMap(),pending=new Set();
 let frame=0;
 function flush(){
  frame=0;
  for(const svg of pending){
   if(!root.contains(svg)||!svg.getBoundingClientRect().width)continue;
   for(const label of svg.querySelectorAll('text')){
    if(!/\d/.test(label.textContent||''))continue; // numeric ticks, dates and value labels
    const m=label.getScreenCTM();if(!m)continue;
    const scale=Math.min(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d));if(!(scale>0))continue;
    if(!baseStyles.has(label))baseStyles.set(label,label.style.fontSize);
    label.style.fontSize=baseStyles.get(label);
    const base=parseFloat(getComputedStyle(label).fontSize),size=chartLabelSize(base,scale);
    if(size!==null&&size>base)label.style.fontSize=size+'px';
   }
  }
  pending.clear();
 }
 const queue=svg=>{pending.add(svg);if(!frame)frame=requestAnimationFrame(flush);};
 const resize=new ResizeObserver(entries=>{for(const e of entries)queue(e.target);});
 function register(node){
  if(!chart(node)||tracked.has(node))return;
  tracked.add(node);resize.observe(node);queue(node);
 }
 const scan=node=>{
  if(node.nodeType!==1)return;
  register(node);
  node.querySelectorAll(selector).forEach(register);
  const parent=node.closest('svg');if(chart(parent))queue(parent);
 };
 const changes=new MutationObserver(records=>{
  for(const r of records){
   const target=r.target.nodeType===1?r.target:r.target.parentElement;
   const parent=target?.closest('svg');if(chart(parent))queue(parent);
   for(const n of r.addedNodes)scan(n);
  }
  for(const svg of tracked)if(!root.contains(svg)){resize.unobserve(svg);tracked.delete(svg);pending.delete(svg);}
 });
 root.querySelectorAll(selector).forEach(register);
 changes.observe(root,{subtree:true,childList:true,characterData:true});
 active.set(root,{resize,changes});
}
