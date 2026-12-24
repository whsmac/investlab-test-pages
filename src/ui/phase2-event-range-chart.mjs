import {displayRangeHistory,rangeByDates,rangeByCoordinates,shiftRange,zoomRange} from '../analysis/phase2-display-range.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
// Calendar coordinates only, not interpolated observations or verified trading days.
export function calendarRangeRows(from,to){
 const exact=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
 if(!exact(from)||!exact(to)||from>to)throw Error('그래프 달력 범위 오류');
 const start=Date.parse(from),n=(Date.parse(to)-start)/86400000+1;
 if(n>12000)throw Error('그래프 달력 범위 12,000일 이하 필요');
 return Array.from({length:n},(_,i)=>({date:new Date(start+i*86400000).toISOString().slice(0,10)}));
}
// Long spans retain every supplied date. Extra ticks allow zoom even with just two endpoints.
export function chartDateAxis(dates,label){
 const days=[...new Set(dates)].sort(),a=days[0],z=days.at(-1);
 const start=Date.parse(a),span=(Date.parse(z)-start)/86400000;
 if(!(span>=12000))return {rows:calendarRangeRows(a,z),coordinateLabel:label};
 const ticks=new Set(days),step=Math.ceil(span/1000);
 for(let i=step;i<span;i+=step)ticks.add(new Date(start+i*86400000).toISOString().slice(0,10));
 return {rows:[...ticks].sort().map(date=>({date})),coordinateLabel:label+' · 입력일 및 '+step+'일 간격 보조 눈금'};
}
// Keep the original reference coordinate when a chart is cropped. Never move its marker to an edge.
export function anchoredRangeRenderer(reference,plotForRows){
 return (surface,visible,series,options)=>{
  const anchor=visible.findIndex(row=>row.date===reference);
  drawTrackerChart(surface,visible,series,{
   ...options,selectedIndex:anchor<0?null:anchor,
   onPlot:plotForRows?plotForRows(visible):options.onPlot
  });
 };
}
export function mountEventRange(root,rows,series,options,{initialStart,initialEnd,coordinateMode='calendar',renderChart=drawTrackerChart,onEmpty=()=>{},coordinateLabel='입력 관측점 (결측 포함)',description='조회 범위만 변경됩니다. 후보 탐색·목록 조건은 유지됩니다. 표시점은 선택한 집중연구 범위 내 후보에 한합니다.'}={}){
 root.replaceChildren();if(!rows.length){root.textContent='조회 가능한 관측자료 없음';onEmpty();return;}
 const n=rows.length,ordinal=coordinateMode==='ordered',findRange=ordinal?rangeByCoordinates:rangeByDates;
 let requestedStart=initialStart??rows[0].date,requestedEnd=initialEnd??rows.at(-1).date,initial=findRange(rows,requestedStart,requestedEnd),range=initial?[...initial]:null;
 let history=displayRangeHistory(initial);
 const shell=add(root,'div');shell.className='event-range';const controls=add(shell,'div');controls.className='event-range-controls';
 function field(label,type){const l=add(controls,'label',label),e=add(l,'input');e.type=type;return e;}
 function coordinateField(label){if(!ordinal)return field(label,'date');const l=add(controls,'label',label),e=add(l,'select');for(const row of rows)e.append(new Option(row.date,row.date));return e;}
 const start=coordinateField(ordinal?'그래프 시작 관측점':'그래프 시작일'),end=coordinateField(ordinal?'그래프 종료 관측점':'그래프 종료일');if(!ordinal)for(const e of [start,end]){e.min=rows[0].date;e.max=rows.at(-1).date;}
 const buttons=add(shell,'div');buttons.className='buttons';function button(s,fn){const e=add(buttons,'button',s);e.type='button';e.onclick=fn;return e;}
 const status=add(shell,'p');status.setAttribute('role','status');const surface=add(shell,'div');surface.className='event-range-surface';surface.dataset.gesture='off';
 const sliderLabel=add(shell,'label','그래프 구간 이동'),slider=add(sliderLabel,'input');slider.type='range';slider.min='0';slider.step='1';slider.setAttribute('aria-label','그래프 구간 이동');
 // Shift by one supplied coordinate, including missing dates and scenario labels.
 // Keep the range width fixed and never step over a missing observation.
 const steps=add(shell,'div');
 steps.className='event-range-steps';
 function stepButton(text,delta){
  const node=add(steps,'button',text);
  node.type='button';
  node.onclick=()=>{
   if(!range)return;
   change(shiftRange(n,range,delta));
  };
  return node;
 }
 const earlier=stepButton('이전 한 칸',-1),later=stepButton('다음 한 칸',1);
 function change(next,sliding=false){
  resetGesture();
  range=history.apply(next,sliding);
  render();
 }
 function revisit(label,delta){
  const node=add(steps,'button',label);
  node.type='button';
  node.onclick=()=>{resetGesture();range=history.move(delta);render();};
  return node;
 }
 const undo=revisit('구간 되돌리기',-1),redo=revisit('구간 다시 실행',1);
 function syncSteps(){
  undo.disabled=!history.canUndo;
  redo.disabled=!history.canRedo;
  zoomIn.disabled=!range||range[1]-range[0]<5;
  zoomOut.disabled=!range||range[1]-range[0]===n-1;
  earlier.disabled=!range||range[0]===0;
  later.disabled=!range||range[1]===n-1;
  slider.setAttribute('aria-valuetext',range?rows[range[0]].date+' ~ '+rows[range[1]].date:'표시할 관측점 없음');
 }
 const warning=add(shell,'p',description);warning.className='muted';
 function render(){syncSteps();if(!range){start.value=requestedStart;end.value=requestedEnd;slider.value='0';slider.max='0';slider.disabled=true;status.textContent='초기 표시기간 '+requestedStart+' ~ '+requestedEnd+' · 입력 관측점 없음';surface.textContent='표시기간 내 입력 관측점 없음 · 다른 기간 또는 전체 기간을 직접 선택하세요.';onEmpty();return;}start.value=rows[range[0]].date;end.value=rows[range[1]].date;slider.max=String(n-1-(range[1]-range[0]));slider.value=String(range[0]);slider.disabled=Number(slider.max)===0;status.textContent=start.value+' ~ '+end.value+' · '+(range[1]-range[0]+1)+' '+coordinateLabel;renderChart(surface,rows.slice(range[0],range[1]+1),series,options);}
 button('기간 적용',()=>{const next=findRange(rows,start.value,end.value);if(!next||(!ordinal&&(start.value<rows[0].date||end.value>rows.at(-1).date))){status.textContent=ordinal?'조회 보류: 표시 시작점·종료점의 순서를 확인하세요.':'조회 보류: 확보 날짜 범위와 시작·종료일을 확인하세요.';return;}change(next);});
 const zoomIn=button('확대 +',()=>change(zoomRange(n,range,.65)));
 const zoomOut=button('축소 −',()=>change(zoomRange(n,range,1.5)));
 button('전체 기간',()=>change([0,n-1]));
 button('초기 기간',()=>change(initial));
 const gesture=button('그래프 조작 켜기',()=>{const on=surface.dataset.gesture!=='on';resetGesture();surface.dataset.gesture=on?'on':'off';gesture.textContent=on?'그래프 조작 끄기':'그래프 조작 켜기';gesture.setAttribute('aria-pressed',String(on));});gesture.setAttribute('aria-pressed','false');
 function expanded(){return document.fullscreenElement===shell||shell.classList.contains('range-expanded');}
 function syncExpanded(){expand.setAttribute('aria-pressed',String(expanded()));}
 function closeFallback(){shell.classList.remove('range-expanded');resetGesture();syncExpanded();expand.focus();}
 const expand=button('전체화면 / 닫기',async()=>{resetGesture();if(document.fullscreenElement===shell){try{await document.exitFullscreen();}catch{}syncExpanded();expand.focus();return;}if(shell.classList.contains('range-expanded')){closeFallback();return;}if(shell.requestFullscreen){try{await shell.requestFullscreen();if(document.fullscreenElement===shell){syncExpanded();return;}}catch{}}shell.classList.add('range-expanded');syncExpanded();expand.focus();});syncExpanded();
 shell.addEventListener('fullscreenchange',()=>{resetGesture();syncExpanded();});
 shell.addEventListener('keydown',e=>{if(e.key==='Escape'&&shell.classList.contains('range-expanded')){e.preventDefault();closeFallback();}});
 slider.oninput=()=>{if(range)change(shiftRange(n,range,Number(slider.value)-range[0]),true);};
 slider.onchange=slider.onblur=()=>history.finish();
 surface.addEventListener('wheel',e=>{
  if(!range||surface.dataset.gesture!=='on'||!e.deltaY||e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  const rect=surface.getBoundingClientRect();
  change(zoomRange(n,range,e.deltaY<0?.8:1.25,(e.clientX-rect.left)/Math.max(1,rect.width)));
 },{passive:false});
 const points=new Map();let origin=null,pinch=null;
 function resetGesture(){const ids=[...points.keys()];points.clear();origin=null;pinch=null;for(const id of ids)try{if(surface.hasPointerCapture(id))surface.releasePointerCapture(id);}catch{}}
 // A drag or pinch must end in the same coordinate space where it began.
 // Check on contact changes, without retaining resize listeners on detached charts.
 function geometryChanged(){
  // Point descriptions can wrap during a pinch. Only horizontal geometry maps dates.
  return origin&&(origin.width!==surface.clientWidth||origin.viewportWidth!==window.innerWidth);
 }
 function distance(){const a=[...points.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):null;}
 surface.addEventListener('pointerdown',e=>{if(!range||surface.dataset.gesture!=='on'||e.target.closest?.('[data-event-marker-button],[data-fe-marker],[data-history-event-marker],[data-it-target],[data-revision-point],[data-revision-hit],button,select,input,a,summary')||e.button!==0&&e.pointerType==='mouse')return;if(geometryChanged()){resetGesture();return;}if(points.size>=2||points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{surface.setPointerCapture(e.pointerId);}catch{}if(points.size===1){origin={x:e.clientX,y:e.clientY,width:surface.clientWidth,viewportWidth:window.innerWidth};pinch=null;}else{const a=[...points.values()],r=surface.getBoundingClientRect();pinch={initial:distance(),anchor:((a[0].x+a[1].x)/2-r.left)/Math.max(1,r.width)};}});
 surface.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});});
 surface.addEventListener('pointerup',e=>{if(!points.has(e.pointerId))return;if(geometryChanged()){resetGesture();return;}points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&points.size===2){const last=distance();if(pinch.initial>=8&&last>=8)change(zoomRange(n,range,pinch.initial/last,pinch.anchor));else resetGesture();return;}if(origin){const dx=e.clientX-origin.x,dy=e.clientY-origin.y;if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){change(shiftRange(n,range,-dx/Math.max(1,surface.clientWidth)*(range[1]-range[0]+1)));return;}}resetGesture();});
 for(const event of ['pointercancel','lostpointercapture'])surface.addEventListener(event,e=>{if(points.has(e.pointerId))resetGesture();});
 render();
 return {
  // A visibility toggle keeps the same source rows, scale, and navigation history.
  revealIndex(index){
   if(!Number.isInteger(index)||index<0||index>=n)return;
   if(!range){change([0,n-1]);return;}
   const offset=index<range[0]?index-range[0]:index>range[1]?index-range[1]:0;
   change(shiftRange(n,range,offset));
  },
  setVisibleSeries(next){resetGesture();history.finish();series=next;render();},
  setInitialPeriod(from,to){resetGesture();requestedStart=from;requestedEnd=to;initial=findRange(rows,from,to);history=displayRangeHistory(initial);range=initial?[...initial]:null;render();}};
}
