import {rangeByDates,shiftRange,zoomRange} from '../analysis/phase2-display-range.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
export function mountEventRange(root,rows,series,options,{initialStart,initialEnd,renderChart=drawTrackerChart,description='조회 범위만 변경됩니다. 후보 탐색·목록 조건은 유지됩니다. 표시점은 선택한 집중연구 범위 내 후보에 한합니다.'}={}){
 root.replaceChildren();if(!rows.length){root.textContent='조회 가능한 관측자료 없음';return;}
 const n=rows.length,initial=rangeByDates(rows,initialStart??rows[0].date,initialEnd??rows.at(-1).date)??[0,n-1];let range=[...initial];
 const shell=add(root,'div');shell.className='event-range';const controls=add(shell,'div');controls.className='event-range-controls';
 function field(label,type){const l=add(controls,'label',label),e=add(l,'input');e.type=type;return e;}
 const start=field('그래프 시작일','date'),end=field('그래프 종료일','date');for(const e of [start,end]){e.min=rows[0].date;e.max=rows.at(-1).date;}
 const buttons=add(shell,'div');buttons.className='buttons';function button(s,fn){const e=add(buttons,'button',s);e.type='button';e.onclick=fn;return e;}
 const status=add(shell,'p');status.setAttribute('role','status');const surface=add(shell,'div');surface.className='event-range-surface';surface.dataset.gesture='off';
 const sliderLabel=add(shell,'label','그래프 구간 이동'),slider=add(sliderLabel,'input');slider.type='range';slider.min='0';slider.step='1';slider.setAttribute('aria-label','그래프 구간 이동');
 const warning=add(shell,'p',description);warning.className='muted';
 function render(){start.value=rows[range[0]].date;end.value=rows[range[1]].date;slider.max=String(n-1-(range[1]-range[0]));slider.value=String(range[0]);slider.disabled=Number(slider.max)===0;status.textContent=start.value+' ~ '+end.value+' · '+(range[1]-range[0]+1)+' 입력 관측점 (결측 포함)';renderChart(surface,rows.slice(range[0],range[1]+1),series,options);}
 button('기간 적용',()=>{const next=rangeByDates(rows,start.value,end.value);if(!next||start.value<rows[0].date||end.value>rows.at(-1).date){status.textContent='조회 보류: 확보 날짜 범위와 시작·종료일을 확인하세요.';return;}range=next;render();});
 button('확대 +',()=>{range=zoomRange(n,range,.65);render();});button('축소 −',()=>{range=zoomRange(n,range,1.5);render();});button('전체 기간',()=>{range=[0,n-1];render();});button('초기 기간',()=>{range=[...initial];render();});
 const gesture=button('그래프 조작 켜기',()=>{const on=surface.dataset.gesture!=='on';surface.dataset.gesture=on?'on':'off';gesture.textContent=on?'그래프 조작 끄기':'그래프 조작 켜기';gesture.setAttribute('aria-pressed',String(on));});gesture.setAttribute('aria-pressed','false');
 const expand=button('전체화면 / 닫기',async()=>{if(document.fullscreenElement===shell){await document.exitFullscreen();return;}if(shell.classList.contains('range-expanded')){shell.classList.remove('range-expanded');return;}if(shell.requestFullscreen){try{await shell.requestFullscreen();return;}catch{}}shell.classList.add('range-expanded');expand.focus();});
 shell.addEventListener('keydown',e=>{if(e.key==='Escape'&&shell.classList.contains('range-expanded')){shell.classList.remove('range-expanded');expand.focus();}});
 slider.oninput=()=>{range=shiftRange(n,range,Number(slider.value)-range[0]);render();};
 surface.addEventListener('wheel',e=>{if(surface.dataset.gesture!=='on')return;e.preventDefault();const rect=surface.getBoundingClientRect();range=zoomRange(n,range,e.deltaY<0?.8:1.25,(e.clientX-rect.left)/Math.max(1,rect.width));render();},{passive:false});
 const points=new Map();let origin=null,pinch=null,moved=false;
 function distance(){const a=[...points.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):null;}
 surface.addEventListener('pointerdown',e=>{if(surface.dataset.gesture!=='on'||e.target.closest?.('[data-event-marker-button]')||e.button!==0&&e.pointerType==='mouse')return;if(points.size>=2)return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{surface.setPointerCapture(e.pointerId);}catch{}if(points.size===1){origin=e.clientX;pinch=null;moved=false;}else pinch={initial:distance(),last:distance()};});
 surface.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&points.size===2)pinch.last=distance();if(origin!==null&&Math.abs(e.clientX-origin)>8)moved=true;});
 surface.addEventListener('pointerup',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&points.size===2){pinch.last=distance();if(pinch.initial>0&&pinch.last>0)range=zoomRange(n,range,pinch.initial/pinch.last);points.clear();pinch=null;origin=null;render();return;}points.delete(e.pointerId);if(!points.size&&origin!==null){const dx=e.clientX-origin;if(moved||Math.abs(dx)>8){range=shiftRange(n,range,-dx/Math.max(1,surface.clientWidth)*(range[1]-range[0]+1));render();}origin=null;}});
 surface.addEventListener('pointercancel',()=>{points.clear();origin=null;pinch=null;});
 render();
}
