import {groupVisibleMarkers,EVENT_MARKER_STYLES,filterDisplayMarkers} from '../analysis/phase2-display-range.mjs';
import {drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {mountMarkerTypes} from './phase2-marker-types.mjs';
const hiddenMarkerTypes=new WeakMap();
// Responsive SVG with explicit missing-point breaks, keyboard focus and native tooltips.
const ns='http://www.w3.org/2000/svg',svg=(tag,attrs={},txt)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;return n};
export function trackerDateTicks(length,capacity=9){
 if(length<=0)return [];if(length<=capacity)return Array.from({length},(_,i)=>i);return [...new Set(Array.from({length:capacity},(_,i)=>Math.round(i*(length-1)/(capacity-1))))];
}
import {researchDateTicks,observedChangeText,visibleValueBounds,valueAxisFraction,valueAxisTick} from './phase2-date-axis.mjs';
const observers=new WeakMap(),historicalEventSetters=new WeakMap(),expandedHistoricalEventSetters=new WeakMap(),expandedHistoricalScopes=new WeakMap();
export function updateTrackerHistoricalEvents(root,events,onEventSelect){if(root)historicalEventSetters.get(root)?.(events,onEventSelect);}
export function updateTrackerExpandedHistoricalEvents(root,events,onEventSelect){if(root)expandedHistoricalEventSetters.get(root)?.(events,onEventSelect);}
export function projectTrackerExpandedHistoricalEvents(root,project,onEventSelect){if(!root)return;const rows=expandedHistoricalScopes.get(root);updateTrackerExpandedHistoricalEvents(root,rows&&project?project(rows,{isValid:r=>Number.isFinite(r.value)}).markers:[],onEventSelect);}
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
// Display-only compression: each occupied pixel bucket keeps first/last and exact
// min/max observations in chronological order. Never merge across an input gap.
export function trackerPathGroups(rows,key,plotPixels){
 const width=Math.max(1,Math.floor(plotPixels)),dense=rows.length>4*width,groups=[];
 let run=[],bucket=null;
 function flushBucket(){if(!bucket)return;const list=[...new Set([bucket.first,bucket.min,bucket.max,bucket.last])].sort((a,b)=>a-b);run.push(...list);bucket=null;}
 function flushRun(){flushBucket();if(run.length)groups.push(run);run=[];}
 for(const [i,r] of rows.entries()){
  if(r.gapBefore)flushRun();
  const v=r[key];if(!Number.isFinite(v)){flushRun();continue;}
  if(!dense){run.push(i);continue;}
  const pixel=Math.min(width-1,Math.floor(i*width/rows.length));
  if(!bucket||pixel!==bucket.pixel){flushBucket();bucket={pixel,first:i,last:i,min:i,max:i};}
  else{bucket.last=i;if(v<rows[bucket.min][key])bucket.min=i;if(v>rows[bucket.max][key])bucket.max=i;}
 }
 flushRun();return {groups,dense,rendered:groups.reduce((n,r)=>n+r.length,0)};
}
export function drawTrackerChart(root,rows,series,{title='성과 추세',digits=1,onSelect=null,selectedIndex=null,band=null,emphasisKey=null,researchDates=false,markers=[],fixedBounds=null,onMarkerSelect=null,groupDenseMarkers=false,selectMarkerDate=false,historicalEvents=[],onHistoricalEventSelect=()=>{},historicalMarkerTopOffset=0,expandedHistoricalEvents=[],onExpandedHistoricalSelect=()=>{},onPlot=null}={}){
 observers.get(root)?.disconnect();observers.delete(root);historicalEventSetters.delete(root);expandedHistoricalEventSetters.delete(root);expandedHistoricalScopes.delete(root);
 root.replaceChildren();const bounds=visibleValueBounds(rows,series.map(s=>s.key),{fixed:fixedBounds});
 if(!rows.length||!bounds){root.textContent='확인 가능한 자료 없음';return;}
 const width=Math.max(220,Math.round(root.clientWidth||720)),height=researchDates?266:250,r=12,t=20,b=researchDates?52:36;const [min,max]=bounds;
 const l=Math.min(Math.floor(width*.35),Math.max(72,Math.max(...[min,max].map(v=>v.toLocaleString('en-US',{maximumFractionDigits:digits}).length))*8+12));
 const x=i=>l+(rows.length===1?(width-l-r)/2:i*(width-l-r)/(rows.length-1)),y=v=>height-b-valueAxisFraction(v,min,max)*(height-t-b);
 const f=v=>v.toLocaleString('en-US',{maximumFractionDigits:digits}),g=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':title});g.style.cssText='width:100%;height:auto;display:block';
 for(let k=0;k<=4;k++){const v=valueAxisTick(min,max,k/4),yy=y(v);g.append(svg('line',{x1:l,x2:width-r,y1:yy,y2:yy,stroke:'#34415e'}),svg('text',{x:l-8,y:yy+4,'text-anchor':'end',fill:'#bac8df','font-size':12,'data-axis-label':'y','data-axis-value':v},f(v)))}
 for(const tick of (researchDates?researchDateTicks(rows,width,l,r,{fontSize:12,calendarCadence:true}):trackerVisibleLabels(rows,width,l,r))){g.append(svg('text',{x:x(tick.i),y:height-(researchDates?22:10)+(tick.line??0)*14,'text-anchor':tick.anchor,fill:'#bac8df','font-size':12,'data-axis-label':'x'},tick.label));}
 if(band){const points=rows.map((row,i)=>({i,lo:row[band.lower],hi:row[band.upper]}));let group=[];const flush=()=>{if(group.length>1){const coords=[...group.map(p=>x(p.i)+' '+y(p.hi)),...group.slice().reverse().map(p=>x(p.i)+' '+y(p.lo))];g.append(svg('polygon',{points:coords.join(' '),fill:band.color||'#61d7a8','fill-opacity':.14,'data-percentile-band':'true','pointer-events':'none'}));}group=[];};for(const p of points){if(Number.isFinite(p.lo)&&Number.isFinite(p.hi)&&p.lo<=p.hi)group.push(p);else flush();}flush();}
 const colors=['#80b6ff','#61d7a8','#e9b66e','#c5a2f5','#f38b9e','#a5b5d0'];
 series.forEach((s,j)=>{const color=s.color||colors[j%colors.length],sample=trackerPathGroups(rows,s.key,width-l-r);let d='';for(const run of sample.groups){for(const [k,i] of run.entries())d+=(k?'L':'M')+x(i)+' '+y(rows[i][s.key])+' ';if(run.length===1)g.append(svg('circle',{cx:x(run[0]),cy:y(rows[run[0]][s.key]),r:3,fill:color}));}g.append(svg('path',{d,fill:'none',stroke:color,'stroke-width':s.key===emphasisKey?3.6:2.4,'data-series':s.key,'data-rendered-points':sample.rendered,'data-dense-display':String(sample.dense),'stroke-dasharray':s.dashed?'5 4':'none'}))});
 const dateIndex=new Map();for(const [i,row] of rows.entries())if(!dateIndex.has(row.date))dateIndex.set(row.date,i);
 const hidden=hiddenMarkerTypes.get(root)??new Set();hiddenMarkerTypes.set(root,hidden);
 const markerLayer=svg('g',{'data-tracker-marker-layer':''});g.append(markerLayer);
 function renderMarkers(){markerLayer.replaceChildren();const visible=filterDisplayMarkers(markers,hidden);const displayedMarkers=groupDenseMarkers?groupVisibleMarkers(visible,rows,x):visible;
 for(const [j,m] of displayedMarkers.entries()){const i=dateIndex.get(m.date);if(i===undefined)continue;const style=m.groupedMarkers&&m.groupedMarkers.some(x=>x.family)?{family:'mixed',...EVENT_MARKER_STYLES.mixed}:m;markerLayer.append(svg('line',{x1:x(i),x2:x(i),y1:t,y2:height-b,stroke:style.color||'#e9b66e','stroke-dasharray':'3 3','pointer-events':'none','data-event-marker':m.label,'data-marker-family':style.family??''}));const marker=style.symbol?svg('text',{x:x(i),y:t+10+(j%3)*9,'text-anchor':'middle','font-size':14,fill:style.color,'data-marker-symbol':style.symbol,'data-marker-family':style.family??'','pointer-events':'none'},style.symbol):svg('circle',{cx:x(i),cy:t+5+(j%3)*9,r:3,fill:style.color||'#e9b66e'});marker.append(svg('title',{},m.label+' '+m.date));if(typeof onMarkerSelect==='function'){const target=svg('g',{'data-event-marker-button':m.date,'data-marker-group-size':m.groupedMarkers?.length??1,'data-marker-family':style.family??'',role:'button',tabindex:0,'aria-label':m.date+' '+m.label+' 상세 보기'});target.style.cursor='pointer';target.append(svg('circle',{cx:x(i),cy:t+5+(j%3)*9,r:groupDenseMarkers?22:10,fill:'transparent',stroke:'none'}),marker);if(m.groupedMarkers)target.append(svg('text',{x:x(i),y:t+5+(j%3)*9-5,'text-anchor':'middle','font-size':11,fill:'#edf3ff','pointer-events':'none'},m.groupedMarkers.length));const activate=e=>{e.stopPropagation();if(selectMarkerDate)selected=pick(i);onMarkerSelect(m);};target.addEventListener('click',activate);target.addEventListener('pointerdown',e=>e.stopPropagation());target.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(e);}});markerLayer.append(target);}else markerLayer.append(marker);}}
 renderMarkers();
 const cursor=svg('line',{x1:l,x2:l,y1:t,y2:height-b,stroke:'#c3cfe2','stroke-dasharray':'4 4',visibility:'hidden'});g.append(cursor);const historicalLayer=svg('g',{'data-tracker-historical-layer':''});g.append(historicalLayer);function renderHistorical(){historicalLayer.replaceChildren();drawHistoricalEventMarkers(historicalLayer,historicalEvents,date=>dateIndex.has(date)?x(dateIndex.get(date)):null,t+historicalMarkerTopOffset,height-b,onHistoricalEventSelect);}historicalEventSetters.set(root,(next,select)=>{historicalEvents=next;onHistoricalEventSelect=select;renderHistorical();});renderHistorical();expandedHistoricalScopes.set(root,rows);const expandedLayer=svg('g',{'data-tracker-expanded-event-layer':''});g.append(expandedLayer);function renderExpanded(){expandedLayer.replaceChildren();drawHistoricalEventMarkers(expandedLayer,expandedHistoricalEvents,date=>dateIndex.has(date)?x(dateIndex.get(date)):null,t+24,height-b,onExpandedHistoricalSelect);}expandedHistoricalEventSetters.set(root,(next,select)=>{expandedHistoricalEvents=next;onExpandedHistoricalSelect=select;renderExpanded();});renderExpanded();const detail=document.createElement('p');detail.className='muted';detail.setAttribute('aria-live','polite');
 function pick(i){i=Math.max(0,Math.min(rows.length-1,i));const row=rows[i];cursor.setAttribute('x1',x(i));cursor.setAttribute('x2',x(i));cursor.setAttribute('visibility','visible');detail.textContent=row.date+' · '+series.map(s=>s.label+' '+(Number.isFinite(row[s.key])?f(row[s.key]):'미확인')).join(' / ')+(researchDates&&rows.length&&/^\d{4}-\d{2}-\d{2}$/.test(row.date)?' · '+series.map(s=>s.label+' '+observedChangeText(rows,i,s.key,s.changeUnit??'',digits,{relativePercent:s.relativePercent!==false})).join(' / '):'');if(typeof onSelect==='function')onSelect(row);return i}
 let selected=selectedIndex===null?rows.length-1:Math.max(0,Math.min(rows.length-1,selectedIndex));g.setAttribute('tabindex','0');const selectPointer=event=>{const rect=g.getBoundingClientRect();if(rect.width>0)selected=pick(Math.round(((event.clientX-rect.left)*width/rect.width-l)/(width-l-r)*(rows.length-1)))};g.addEventListener('pointermove',selectPointer);g.addEventListener('pointerdown',selectPointer);g.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();selected=pick(selected+(e.key==='ArrowRight'?1:-1))}});
 const legend=document.createElement('p');series.forEach((s,j)=>{const span=document.createElement('span');span.style.color=s.color||colors[j%colors.length];span.textContent='● '+s.label+'　';legend.append(span)});root.append(g,legend,detail);pick(selected);mountMarkerTypes(root,markers.flatMap(m=>m.parts?m.parts.map(p=>p.family):m.family?[m.family]:[]),hidden,renderMarkers);
 if(onPlot)onPlot(root,g,{x:date=>dateIndex.has(date)?x(dateIndex.get(date)):null,y,top:t,bottom:height-b});
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(()=>{
   if(g.parentNode!==root){observer.disconnect();return;}
   const actual=root.clientWidth;
   if(actual>=220&&Math.abs(actual-width)>2)drawTrackerChart(root,rows,series,{title,digits,onSelect,selectedIndex:selected,band,emphasisKey,researchDates,markers,fixedBounds,onMarkerSelect,groupDenseMarkers,selectMarkerDate,historicalEvents,onHistoricalEventSelect,historicalMarkerTopOffset,expandedHistoricalEvents,onExpandedHistoricalSelect,onPlot});
  });
  observers.set(root,observer);observer.observe(root);
 }
}
