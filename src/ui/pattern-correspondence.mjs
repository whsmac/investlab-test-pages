import {drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {drawOhlcv,validOhlc} from './phase2-price-chart.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
import {REQUESTED_MA_PERIODS as MA_PERIODS} from '../analysis/technical-patterns.mjs';
import {comparisonGroup,rawChartRows} from './phase2-comparison-axis.mjs';
import {researchDateTicks,observedChangeText} from './phase2-date-axis.mjs';
const currentCache=new WeakMap(),mapObservers=new WeakMap(),mapEventSetters=new WeakMap();
export function updateMappedHistoryEvents(root,events,onEventSelect){if(root)mapEventSetters.get(root)?.(events,onEventSelect);}
export const CASE_COLORS=['#e9b66e','#61d7a8','#c5a2f5','#f38b9e','#79d8ec','#f2d383','#a5b5d0'];
const $=id=>document.getElementById(id),num=v=>Number.isFinite(v)?v.toFixed(2):'미사용';
const svg=(tag,attrs={},txt)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;return n;};
export function drawMappedHistory(root,rows,cases,{recent=false,onSelect,queryRange=null,selectedIndex=null,selectedCaseId=null,events=[],onEventSelect=()=>{}}={}){
 mapObservers.get(root)?.disconnect();mapObservers.delete(root);mapEventSetters.delete(root);root.replaceChildren();if(!rows.length){root.textContent='시세 없음';return;}
 const w=Math.max(260,root.clientWidth||800),h=recent?176:276,l=64,r=12,t=30,b=44,min=Math.min(...rows.map(r=>r.close)),max=Math.max(...rows.map(r=>r.close)),span=max-min||1;
 const x=i=>l+(w-l-r)*i/Math.max(1,rows.length-1),y=v=>h-b-(v-min)/span*(h-t-b);
 const g=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'group','aria-label':recent?'현재 구간 대응 지도':'장기 주가 대응 지도'});g.style.cssText='width:100%;height:auto;display:block';
 const dates=new Map(rows.map((r,i)=>[r.date,i]));
 for(let k=0;k<4;k++){const v=min+span*k/3,yy=y(v);g.append(svg('line',{x1:l,x2:w-r,y1:yy,y2:yy,stroke:'#34415e'}),svg('text',{x:l-4,y:yy+4,fill:'#bac8df','text-anchor':'end','font-size':10},v.toLocaleString('en-US',{maximumFractionDigits:1})));}
 g.append(svg('path',{d:rows.map((r,i)=>(i?'L':'M')+x(i)+' '+y(r.close)).join(' '),fill:'none',stroke:'#80b6ff','stroke-width':1.6}));
 const groups=recent?cases.filter(c=>c.id.startsWith('P')):cases;
 const lanes=recent?1:3;
 groups.forEach((c,i)=>{const a=dates.get(recent?c.queryStart:c.start),b=dates.get(recent?c.queryEnd:c.end);if(a===undefined||b===undefined)return;const x1=x(a),x2=x(b),width=Math.max(3,x2-x1),color=c.color;
 const group=svg('g',{tabindex:'0',role:'button','aria-label':c.id+' '+(recent?c.queryStart+' ~ '+c.queryEnd:c.start+' ~ '+c.end),'data-case':c.id,'data-case-start':rows[a].date,'data-case-end':rows[b].date,'aria-pressed':String(c.id===selectedCaseId)});group.style.cursor='pointer';
 group.append(svg('rect',{x:x1,y:t,width,height:h-t-b,fill:color,'fill-opacity':.10,stroke:color,'stroke-width':1.5}),svg('text',{x:Math.max(l+12,Math.min(w-r-12,(x1+x2)/2)),y:12+(i%lanes)*9,'font-size':10,'text-anchor':'middle',fill:color,'font-weight':'bold'},c.id),svg('title',{},c.id+' '+(recent?c.queryStart+' ~ '+c.queryEnd:c.start+' ~ '+c.end)));
 group.addEventListener('click',()=>onSelect?.(c.id));group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect?.(c.id);}});g.append(group);});
 if(!recent){const query=queryRange?{queryStart:queryRange.start,queryEnd:queryRange.end}:cases.find(c=>!c.id.startsWith('P'));const a=dates.get(query?.queryStart),b=dates.get(query?.queryEnd);if(a!==undefined&&b!==undefined)g.append(svg('rect',{x:x(a),y:t,width:Math.max(3,x(b)-x(a)),height:h-t-b,fill:'none',stroke:'#ffffff','stroke-dasharray':'4 3','pointer-events':'none','data-query-start':rows[a].date,'data-query-end':rows[b].date}));}
 for(const tick of researchDateTicks(rows,w,l,r))g.append(svg('text',{x:x(tick.i),y:h-20+(tick.line??0)*12,fill:'#bac8df','font-size':10,'text-anchor':tick.anchor,'data-axis-date':rows[tick.i].date},tick.label));
 const eventLayer=svg('g');g.append(eventLayer);function renderEvents(){eventLayer.replaceChildren();drawHistoricalEventMarkers(eventLayer,events,date=>dates.has(date)?x(dates.get(date)):null,t,h-b,onEventSelect);}mapEventSetters.set(root,(next,select)=>{events=next;onEventSelect=select;renderEvents();});renderEvents();
 const cursor=svg('line',{y1:t,y2:h-b,stroke:'#c3cfe2','stroke-dasharray':'3 4','pointer-events':'none'});g.append(cursor);const detail=document.createElement('p');detail.className='muted';detail.setAttribute('aria-live','polite');let index=selectedIndex??rows.length-1;
 function pick(i){index=Math.max(0,Math.min(rows.length-1,i));const row=rows[index];cursor.setAttribute('x1',x(index));cursor.setAttribute('x2',x(index));detail.textContent=row.date+' · 종가 '+row.close.toLocaleString('en-US',{maximumFractionDigits:1})+' · '+observedChangeText(rows,index);}
 g.setAttribute('tabindex','0');const pointer=e=>{const rect=g.getBoundingClientRect();if(rect.width)pick(Math.round(((e.clientX-rect.left)*w/rect.width-l)/(w-l-r)*(rows.length-1)));};g.addEventListener('pointermove',pointer);g.addEventListener('pointerdown',pointer);g.addEventListener('keydown',e=>{if(e.target===g&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(index+(e.key==='ArrowRight'?1:-1));}});root.append(g,detail);pick(index);
 if(typeof ResizeObserver==='function'&&root.closest('#researchPanel-explore')){const observer=new ResizeObserver(()=>{if(g.parentNode!==root||!root.isConnected){observer.disconnect();return;}const actual=Math.max(260,root.clientWidth);if(root.clientWidth>0&&Math.abs(actual-w)>2)drawMappedHistory(root,rows,cases,{recent,onSelect,queryRange,events,onEventSelect,selectedIndex:index,selectedCaseId:g.querySelector('[data-case][aria-pressed="true"]')?.getAttribute('data-case')??null});});mapObservers.set(root,observer);observer.observe(root);}
}
export function showCase(c,features,cases=[c],ticker=''){
 const comparison=comparisonGroup(c,features,cases,MA_PERIODS);if(!comparison)return;
 const {current:curr,past,normalizedCurrent:x,normalizedPast:y,bounds}=comparison;const priceUnit=['NDX','SPX'].includes(ticker)?'지수 포인트':ticker?'USD':'가격 단위';
 $('caseDetail').hidden=false;$('caseTitle').textContent=c.id+' 상세 비교';$('caseDates').textContent='현재 '+c.queryStart+' ~ '+c.queryEnd+' ↔ 과거 '+c.start+' ~ '+c.end+' · '+curr.length+'거래일 · 거리 '+num(c.distancePct)+' (작을수록 유사)';
 $('caseFactors').replaceChildren();for(const [k,label] of [['price','주가 경로'],['gap','이평선 이격'],['slope','이평선 기울기'],['order','이평선 배열'],['volume','상대 거래량']]){const d=document.createElement('div');d.className='metric';const s=document.createElement('span'),b=document.createElement('strong');s.textContent=label;b.textContent=num(c.components?.[k]);d.append(s,b);$('caseFactors').append(d);}
 $('pairedDays').replaceChildren();curr.forEach((r,i)=>{const tr=document.createElement('tr');for(const v of [r.date,r.close.toLocaleString('en-US',{maximumFractionDigits:1}),past[i].date,past[i].close.toLocaleString('en-US',{maximumFractionDigits:1})]){const td=document.createElement('td');td.textContent=v;tr.append(td);}$('pairedDays').append(tr);});
 if($('caseRawRows')){$('caseRawRows').replaceChildren();for(const [label,rows] of [['분석 구간',curr],['과거 사례',past]])for(const row of rows){const tr=document.createElement('tr');for(const value of [label,row.date,...(validOhlc(row)?[row.open,row.high,row.low]:[null,null,null]),row.close,...MA_PERIODS.map(n=>row.ma?.[n]),['NDX','SPX'].includes(ticker)||!Number.isFinite(row.volume)||row.volume<0?null:row.volume]){const td=document.createElement('td');td.textContent=typeof value==='string'?value:Number.isFinite(value)?value.toLocaleString('en-US',{maximumFractionDigits:2}):'미확인';tr.append(td);}$('caseRawRows').append(tr);}}
 const root=$('caseCurrent'),key=[c.queryStart,c.queryEnd,...bounds].join('|'),prior=currentCache.get(root);
 if(!root.firstChild||prior?.features!==features||prior?.key!==key){drawOhlcv(root,x,'현재 (첫 종가=100)',MA_PERIODS,{bounds,relative:true,researchDates:true});currentCache.set(root,{features,key});}
 drawOhlcv($('casePast'),y,'과거 (첫 종가=100)',MA_PERIODS,{bounds,relative:true,researchDates:true});
 if($('caseActualCurrent')&&$('caseActualPast')){const actual=$('caseActualCurrent'),previous=currentCache.get(actual);if(!actual.firstChild||previous?.features!==features||previous?.key!==key){drawOhlcv(actual,rawChartRows(curr,MA_PERIODS),'현재 입력 가격',MA_PERIODS,{researchDates:true,priceUnit});currentCache.set(actual,{features,key});}drawOhlcv($('caseActualPast'),rawChartRows(past,MA_PERIODS),'과거 입력 가격',MA_PERIODS,{researchDates:true,priceUnit});}
 const v=curr.map((r,i)=>({date:'D-'+(curr.length-1-i),current:r.relativeVolume,past:past[i].relativeVolume}));if(v.some(r=>Number.isFinite(r.current)&&Number.isFinite(r.past)))drawTrackerChart($('caseVolume'),v,[{key:'current',label:'현재 상대 거래량 (배)'},{key:'past',label:'과거 상대 거래량 (배)'}],{title:'동일 기준 상대 거래량',digits:2});else $('caseVolume').textContent='비교 가능한 거래량 없음 · NDX/SPX 직접 거래량 미지원 또는 자료 부족';
 $('caseFutureNote').textContent=c.end+' 이후 '+c.outcomeEnd+'까지 입력 관측 · '+(c.id.startsWith('P')?'부분 구간 참고용, 현재 이후 전망과 합산하지 않음':'전체 구간 이후 경로 연구, 미래 확정 예측 아님');
 drawTrackerChart($('caseFuture'),[{date:c.end,value:0},...features.filter(r=>r.date>c.end&&r.date<=c.outcomeEnd).map((r,i)=>({date:r.date,value:c.futurePathPct[i]}))],[{key:'value',label:'기준 대비 수익률 (%)',changeUnit:'%p',relativePercent:false}],{title:'선택 사례 이후 입력 수익률',digits:1,researchDates:true});
}
