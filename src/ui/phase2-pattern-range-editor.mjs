import {drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {resizePatternWindow} from '../analysis/phase2-pattern-window.mjs';
const svg=(tag,attrs={},txt)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;return n;};
const markerSetters=new WeakMap();
export function updatePatternRangeEvents(root,events,select){markerSetters.get(root)?.(events,select);}
export function drawPatternRangeEditor(root,rows,range,onCommit){
 markerSetters.delete(root);root.replaceChildren();if(!range||!rows?.length)return;
 const narrow=matchMedia('(max-width:600px)').matches,w=360,h=narrow?260:182,l=narrow?38:30,r=l,t=narrow?82:45,b=narrow?82:48;
 // Local date context; future observed dates may be used for navigation but their prices stay hidden.
 const lo=Math.max(0,range.startIndex-40),hi=Math.min(rows.length-1,range.endIndex+40),span=Math.max(1,hi-lo);
 const x=i=>l+(w-l-r)*(i-lo)/span;
 const shown=rows.slice(lo,range.endIndex+1).filter(p=>Number.isFinite(p.close)),min=Math.min(...shown.map(p=>p.close)),max=Math.max(...shown.map(p=>p.close)),y=v=>h-b-(h-t-b)*(v-min)/(max-min||1);
 const g=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'group','data-range-plot-span':w-l-r,'aria-label':'분석 구간 시작 및 종료 경계 직접 조절'});g.style.cssText='width:100%;display:block;height:auto;max-width:680px';
 g.append(svg('rect',{x:l,y:t,width:w-l-r,height:h-t-b,fill:'#101a2b'}));
 let path='',previous=false;for(let i=lo;i<=range.endIndex;i++){const v=rows[i].close;if(!Number.isFinite(v)){previous=false;continue;}path+=(previous?'L':'M')+x(i)+' '+y(v)+' ';previous=true;}g.append(svg('path',{d:path,fill:'none',stroke:'#80b6ff','stroke-width':1.5,'data-range-price-through':range.end}));
 if(hi>range.endIndex)g.append(svg('text',{x:(x(range.endIndex)+x(hi))/2,y:t+13,'text-anchor':'middle','font-size':10,fill:'#bac8df'},'이후 가격 숨김'));
 const shade=svg('rect',{y:t,height:h-t-b,fill:'#80b6ff','fill-opacity':.15,stroke:'#c6d3ea','stroke-dasharray':'4 3'});g.append(shade);
 const markerLayer=svg('g',{'data-range-event-layer':''});g.append(markerLayer);const dateIndex=new Map(rows.slice(lo,range.endIndex+1).map((v,i)=>[v.date,lo+i]).filter(([date,i])=>Number.isFinite(rows[i].close)&&rows[i].close>0));markerSetters.set(root,(events,select)=>{markerLayer.replaceChildren();drawHistoricalEventMarkers(markerLayer,events,date=>dateIndex.has(date)?x(dateIndex.get(date)):null,t,h-b,select);});
 let preview=range,drag=null;const handles={};
 const status=document.createElement('p');status.className='muted';status.setAttribute('aria-live','polite');
 function update(v){
 preview=v;shade.setAttribute('x',x(v.startIndex));shade.setAttribute('width',Math.max(1,x(v.endIndex)-x(v.startIndex)));
 for(const edge of ['start','end']){const node=handles[edge],i=edge==='start'?v.startIndex:v.endIndex;node.setAttribute('transform','translate('+x(i)+' 0)');node.setAttribute('aria-valuenow',i);node.setAttribute('aria-valuetext',rows[i].date);node.setAttribute('aria-valuemin',edge==='start'?Math.max(lo,v.endIndex-239):v.startIndex+2);node.setAttribute('aria-valuemax',edge==='start'?v.endIndex-2:Math.min(hi,v.startIndex+239));}
 status.textContent=v.start+' ~ '+v.end+' · '+v.length+' 관측 거래일'+(drag?' · 놓으면 재분석':'');
 }
 for(const edge of ['start','end']){
 const yy=edge==='start'?(narrow?39:22):h-b+(narrow?39:24),node=svg('g',{role:'slider',tabindex:0,'aria-label':edge==='start'?'분석 시작 경계':'분석 종료 경계','data-range-edge':edge});handles[edge]=node;node.style.cssText='touch-action:none;cursor:ew-resize;outline-offset:2px';
 node.append(svg('line',{x1:0,x2:0,y1:t,y2:h-b,stroke:'#e9b66e','stroke-width':2,'pointer-events':'none'}),svg('rect',{x:narrow?-38:-30,y:yy-(narrow?38:22),width:narrow?76:60,height:narrow?76:44,rx:6,fill:'#294b76',stroke:'#e9b66e'}),svg('text',{x:0,y:yy+(narrow?9:4),fill:'#fff','font-size':narrow?26:10,'text-anchor':'middle','pointer-events':'none'},edge==='start'?'시작':'끝'));
 node.addEventListener('pointerdown',e=>{if(drag||e.button!==0)return;e.preventDefault();node.setPointerCapture(e.pointerId);drag={edge,id:e.pointerId};update(range);});
 node.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const matrix=g.getScreenCTM();if(!matrix)return;const point=g.createSVGPoint();point.x=e.clientX;point.y=e.clientY;const local=point.matrixTransform(matrix.inverse());const i=Math.max(lo,Math.min(hi,Math.round(lo+(local.x-l)/(w-l-r)*span)));update(resizePatternWindow(rows,range,edge,i));});
 node.addEventListener('pointerup',e=>{if(drag?.id!==e.pointerId)return;const next=preview;drag=null;update(next);if(next.start!==range.start||next.end!==range.end)onCommit(next);});
 for(const name of ['pointercancel','lostpointercapture'])node.addEventListener(name,e=>{if(drag?.id===e.pointerId){drag=null;update(range);}});
 node.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const i=edge==='start'?range.startIndex:range.endIndex,idx=e.key==='Home'?lo:e.key==='End'?hi:Math.max(lo,Math.min(hi,i+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?5:1)));const next=resizePatternWindow(rows,range,edge,idx);if(next.start!==range.start||next.end!==range.end){onCommit(next);root.querySelector('[data-range-edge="'+edge+'"]')?.focus();}});
 g.append(node);
 }
 root.append(g,status);update(range);
}
