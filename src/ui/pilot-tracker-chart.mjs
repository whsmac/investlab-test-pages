import {groupVisibleMarkers,EVENT_MARKER_STYLES} from '../analysis/phase2-display-range.mjs';
// Responsive SVG with explicit missing-point breaks, keyboard focus and native tooltips.
const ns='http://www.w3.org/2000/svg',svg=(tag,attrs={},txt)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;return n};
export function trackerDateTicks(length,capacity=9){
 if(length<=0)return [];if(length<=capacity)return Array.from({length},(_,i)=>i);return [...new Set(Array.from({length:capacity},(_,i)=>Math.round(i*(length-1)/(capacity-1))))];
}
import {researchDateTicks,observedChangeText} from './phase2-date-axis.mjs';
const observers=new WeakMap();
export function trackerAxisLabel(date){
 return /^\d{4}-\d{2}-\d{2}$/.test(date)?date.slice(5).replace('-','/'):date==='실제 체결'?'체결':String(date).startsWith('현재')?'현재':String(date);
}
// Conservative label widths in CSS pixels, including a minimum gap.
export function trackerVisibleLabels(rows,width,left,right){
 const n=rows.length;if(!n)return [];
 const x=i=>left+(n===1?(width-left-right)/2:i*(width-left-right)/(n-1));
 const candidates=rows.map((row,i)=>{
  const label=trackerAxisLabel(row.date),anchor=n===1?'middle':i===0?'start':i===n-1?'end':'middle';
  const w=[...label].reduce((s,c)=>s+(/[^\x00-\x7f]/.test(c)?12:8),0);
  const start=x(i)-(anchor==='end'?w:anchor==='middle'?w/2:0);
  return {i,label,anchor,start,end:start+w};
 });
 if(n===1)return candidates;
 const chosen=[candidates[0],candidates[n-1]],gap=10;
 const capacity=Math.max(2,Math.floor((width-left-right)/54)+1);
 for(const i of trackerDateTicks(n,capacity)){
  if(i===0||i===n-1)continue;
  const c=candidates[i];
  if(chosen.every(a=>c.end+gap<=a.start||c.start>=a.end+gap))chosen.push(c);
 }
 return chosen.sort((a,b)=>a.i-b.i);
}
export function drawTrackerChart(root,rows,series,{title='성과 추세',digits=1,onSelect=null,selectedIndex=null,band=null,emphasisKey=null,researchDates=false,markers=[],fixedBounds=null,onMarkerSelect=null,groupDenseMarkers=false,selectMarkerDate=false}={}){
 observers.get(root)?.disconnect();observers.delete(root);
 root.replaceChildren();const numbers=rows.flatMap(r=>series.map(s=>r[s.key])).filter(Number.isFinite);
 if(!rows.length||!numbers.length){root.textContent='확인 가능한 자료 없음';return;}
 const width=Math.max(220,Math.round(root.clientWidth||720)),height=researchDates?266:250,r=12,t=20,b=researchDates?52:36;let min=Math.min(...numbers),max=Math.max(...numbers);if(Array.isArray(fixedBounds)&&fixedBounds.length===2&&fixedBounds.every(Number.isFinite)&&fixedBounds[0]<=min&&fixedBounds[1]>=max&&fixedBounds[0]<fixedBounds[1]){[min,max]=fixedBounds;}if(min===max){const delta=Math.max(Math.abs(min)*.05,1);min-=delta;max+=delta}
 const l=Math.min(Math.floor(width*.35),Math.max(72,Math.max(...[min,max].map(v=>v.toLocaleString('en-US',{maximumFractionDigits:digits}).length))*8+12));
 const x=i=>l+(rows.length===1?(width-l-r)/2:i*(width-l-r)/(rows.length-1)),y=v=>height-b-(v-min)/(max-min)*(height-t-b);
 const f=v=>v.toLocaleString('en-US',{maximumFractionDigits:digits}),g=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':title});g.style.cssText='width:100%;height:auto;display:block';
 for(let k=0;k<=4;k++){const v=min+(max-min)*k/4,yy=y(v);g.append(svg('line',{x1:l,x2:width-r,y1:yy,y2:yy,stroke:'#34415e'}),svg('text',{x:l-8,y:yy+4,'text-anchor':'end',fill:'#bac8df','font-size':12,'data-axis-label':'y','data-axis-value':v},f(v)))}
 for(const tick of (researchDates?researchDateTicks(rows,width,l,r,{fontSize:12}):trackerVisibleLabels(rows,width,l,r))){g.append(svg('text',{x:x(tick.i),y:height-(researchDates?22:10)+(tick.line??0)*14,'text-anchor':tick.anchor,fill:'#bac8df','font-size':12,'data-axis-label':'x'},tick.label));}
 if(band){const points=rows.map((row,i)=>({i,lo:row[band.lower],hi:row[band.upper]}));let group=[];const flush=()=>{if(group.length>1){const coords=[...group.map(p=>x(p.i)+' '+y(p.hi)),...group.slice().reverse().map(p=>x(p.i)+' '+y(p.lo))];g.append(svg('polygon',{points:coords.join(' '),fill:band.color||'#61d7a8','fill-opacity':.14,'data-percentile-band':'true','pointer-events':'none'}));}group=[];};for(const p of points){if(Number.isFinite(p.lo)&&Number.isFinite(p.hi)&&p.lo<=p.hi)group.push(p);else flush();}flush();}
 const colors=['#80b6ff','#61d7a8','#e9b66e','#c5a2f5','#f38b9e','#a5b5d0'];
 series.forEach((s,j)=>{let d='',prev=false;const color=s.color||colors[j%colors.length];for(let i=0;i<rows.length;i++){const v=rows[i][s.key];if(!Number.isFinite(v)){prev=false;continue}d+=(prev?'L':'M')+x(i)+' '+y(v)+' ';prev=true;if(rows.length===1||!Number.isFinite(rows[i-1]?.[s.key])&&!Number.isFinite(rows[i+1]?.[s.key]))g.append(svg('circle',{cx:x(i),cy:y(v),r:3,fill:color}));}g.append(svg('path',{d,fill:'none',stroke:color,'stroke-width':s.key===emphasisKey?3.6:2.4,'data-series':s.key,'stroke-dasharray':s.dashed?'5 4':'none'}))});
 const dateIndex=new Map();for(const [i,row] of rows.entries())if(!dateIndex.has(row.date))dateIndex.set(row.date,i);
 const displayedMarkers=groupDenseMarkers?groupVisibleMarkers(markers,rows,x):markers;
 for(const [j,m] of displayedMarkers.entries()){const i=dateIndex.get(m.date);if(i===undefined)continue;const style=m.groupedMarkers&&m.groupedMarkers.some(x=>x.family)?{family:'mixed',...EVENT_MARKER_STYLES.mixed}:m;g.append(svg('line',{x1:x(i),x2:x(i),y1:t,y2:height-b,stroke:style.color||'#e9b66e','stroke-dasharray':'3 3','pointer-events':'none','data-event-marker':m.label,'data-marker-family':style.family??''}));const marker=style.symbol?svg('text',{x:x(i),y:t+10+(j%3)*9,'text-anchor':'middle','font-size':14,fill:style.color,'data-marker-symbol':style.symbol,'data-marker-family':style.family??'','pointer-events':'none'},style.symbol):svg('circle',{cx:x(i),cy:t+5+(j%3)*9,r:3,fill:style.color||'#e9b66e'});marker.append(svg('title',{},m.label+' '+m.date));if(typeof onMarkerSelect==='function'){const target=svg('g',{'data-event-marker-button':m.date,'data-marker-group-size':m.groupedMarkers?.length??1,'data-marker-family':style.family??'',role:'button',tabindex:0,'aria-label':m.date+' '+m.label+' 상세 보기'});target.style.cursor='pointer';target.append(svg('circle',{cx:x(i),cy:t+5+(j%3)*9,r:groupDenseMarkers?22:10,fill:'transparent',stroke:'none'}),marker);if(m.groupedMarkers)target.append(svg('text',{x:x(i),y:t+5+(j%3)*9-5,'text-anchor':'middle','font-size':11,fill:'#edf3ff','pointer-events':'none'},m.groupedMarkers.length));const activate=e=>{e.stopPropagation();if(selectMarkerDate)selected=pick(i);onMarkerSelect(m);};target.addEventListener('click',activate);target.addEventListener('pointerdown',e=>e.stopPropagation());target.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(e);}});g.append(target);}else g.append(marker);}
 const cursor=svg('line',{x1:l,x2:l,y1:t,y2:height-b,stroke:'#c3cfe2','stroke-dasharray':'4 4',visibility:'hidden'});g.append(cursor);const detail=document.createElement('p');detail.className='muted';detail.setAttribute('aria-live','polite');
 function pick(i){i=Math.max(0,Math.min(rows.length-1,i));const row=rows[i];cursor.setAttribute('x1',x(i));cursor.setAttribute('x2',x(i));cursor.setAttribute('visibility','visible');detail.textContent=row.date+' · '+series.map(s=>s.label+' '+(Number.isFinite(row[s.key])?f(row[s.key]):'미확인')).join(' / ')+(researchDates&&rows.length&&/^\d{4}-\d{2}-\d{2}$/.test(row.date)?' · '+series.map(s=>s.label+' '+observedChangeText(rows,i,s.key,s.changeUnit??'',digits,{relativePercent:s.relativePercent!==false})).join(' / '):'');if(typeof onSelect==='function')onSelect(row);return i}
 let selected=selectedIndex===null?rows.length-1:Math.max(0,Math.min(rows.length-1,selectedIndex));g.setAttribute('tabindex','0');const selectPointer=event=>{const rect=g.getBoundingClientRect();if(rect.width>0)selected=pick(Math.round(((event.clientX-rect.left)*width/rect.width-l)/(width-l-r)*(rows.length-1)))};g.addEventListener('pointermove',selectPointer);g.addEventListener('pointerdown',selectPointer);g.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();selected=pick(selected+(e.key==='ArrowRight'?1:-1))}});
 const legend=document.createElement('p');series.forEach((s,j)=>{const span=document.createElement('span');span.style.color=s.color||colors[j%colors.length];span.textContent='● '+s.label+'　';legend.append(span)});root.append(g,legend,detail);pick(selected);
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(()=>{
   if(g.parentNode!==root){observer.disconnect();return;}
   const actual=root.clientWidth;
   if(actual>=220&&Math.abs(actual-width)>2)drawTrackerChart(root,rows,series,{title,digits,onSelect,selectedIndex:selected,band,emphasisKey,researchDates,markers,fixedBounds,onMarkerSelect,groupDenseMarkers,selectMarkerDate});
  });
  observers.set(root,observer);observer.observe(root);
 }
}
