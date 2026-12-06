import {drawOhlcv} from './phase2-price-chart.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
import {MA_PERIODS} from '../analysis/technical-patterns.mjs';
export const CASE_COLORS=['#e9b66e','#61d7a8','#c5a2f5','#f38b9e','#79d8ec','#f2d383','#a5b5d0'];
const $=id=>document.getElementById(id),num=v=>Number.isFinite(v)?v.toFixed(2):'미사용';
const svg=(tag,attrs={},txt)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;return n;};
export function drawMappedHistory(root,rows,cases,{recent=false,onSelect}={}){
 root.replaceChildren();if(!rows.length){root.textContent='시세 없음';return;}
 const w=Math.max(260,root.clientWidth||800),h=recent?160:260,l=64,r=12,t=30,b=28,min=Math.min(...rows.map(r=>r.close)),max=Math.max(...rows.map(r=>r.close)),span=max-min||1;
 const x=i=>l+(w-l-r)*i/Math.max(1,rows.length-1),y=v=>h-b-(v-min)/span*(h-t-b);
 const g=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'group','aria-label':recent?'현재 구간 대응 지도':'장기 주가 대응 지도'});g.style.cssText='width:100%;height:auto;display:block';
 const dates=new Map(rows.map((r,i)=>[r.date,i]));
 for(let k=0;k<4;k++){const v=min+span*k/3,yy=y(v);g.append(svg('line',{x1:l,x2:w-r,y1:yy,y2:yy,stroke:'#34415e'}),svg('text',{x:l-4,y:yy+4,fill:'#bac8df','text-anchor':'end','font-size':10},v.toLocaleString('en-US',{maximumFractionDigits:1})));}
 g.append(svg('path',{d:rows.map((r,i)=>(i?'L':'M')+x(i)+' '+y(r.close)).join(' '),fill:'none',stroke:'#80b6ff','stroke-width':1.6}));
 const groups=recent?cases.filter(c=>c.id.startsWith('P')):cases;
 const lanes=recent?1:3;
 groups.forEach((c,i)=>{const a=dates.get(recent?c.queryStart:c.start),b=dates.get(recent?c.queryEnd:c.end);if(a===undefined||b===undefined)return;const x1=x(a),x2=x(b),width=Math.max(3,x2-x1),color=c.color;
 const group=svg('g',{tabindex:'0',role:'button','aria-label':c.id+' '+(recent?c.queryStart+' ~ '+c.queryEnd:c.start+' ~ '+c.end),'data-case':c.id});group.style.cursor='pointer';
 group.append(svg('rect',{x:x1,y:t,width,height:h-t-28,fill:color,'fill-opacity':.10,stroke:color,'stroke-width':1.5}),svg('text',{x:Math.max(l+12,Math.min(w-r-12,(x1+x2)/2)),y:12+(i%lanes)*9,'font-size':10,'text-anchor':'middle',fill:color,'font-weight':'bold'},c.id),svg('title',{},c.id+' '+(recent?c.queryStart+' ~ '+c.queryEnd:c.start+' ~ '+c.end)));
 group.addEventListener('click',()=>onSelect?.(c.id));group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect?.(c.id);}});g.append(group);});
 if(!recent){const query=cases.find(c=>!c.id.startsWith('P'));const a=dates.get(query?.queryStart),b=dates.get(query?.queryEnd);if(a!==undefined&&b!==undefined)g.append(svg('rect',{x:x(a),y:t,width:Math.max(3,x(b)-x(a)),height:h-t-28,fill:'none',stroke:'#ffffff','stroke-dasharray':'4 3'}));}
 const n=Math.max(2,Math.min(8,Math.floor((w-l-r)/85)));for(let j=0;j<n;j++){const i=Math.round(j*(rows.length-1)/(n-1));g.append(svg('text',{x:x(i),y:h-8,fill:'#bac8df','font-size':10,'text-anchor':j===0?'start':j===n-1?'end':'middle'},recent?rows[i].date.slice(5):rows[i].date.slice(0,7)));}
 root.append(g);
}
export function showCase(c,features){
 const slice=(a,b)=>features.filter(r=>r.date>=a&&r.date<=b);
 const curr=slice(c.queryStart,c.queryEnd),past=slice(c.start,c.end);if(!curr.length||curr.length!==past.length)return;
 $('caseDetail').hidden=false;$('caseTitle').textContent=c.id+' 상세 비교';$('caseDates').textContent='현재 '+c.queryStart+' ~ '+c.queryEnd+' ↔ 과거 '+c.start+' ~ '+c.end+' · '+curr.length+'거래일 · 거리 '+num(c.distancePct)+' (작을수록 유사)';
 $('caseFactors').replaceChildren();for(const [k,label] of [['price','주가 경로'],['gap','이평선 이격'],['slope','이평선 기울기'],['order','이평선 배열'],['volume','상대 거래량']]){const d=document.createElement('div');d.className='metric';const s=document.createElement('span'),b=document.createElement('strong');s.textContent=label;b.textContent=num(c.components?.[k]);d.append(s,b);$('caseFactors').append(d);}
 const norm=rs=>{const base=rs.at(-1).close;return rs.map(r=>({...Object.fromEntries(['open','high','low','close'].map(k=>[k,Number.isFinite(r[k])?100*r[k]/base:null])),date:r.date,...Object.fromEntries(MA_PERIODS.map(n=>['ma'+n,Number.isFinite(r.ma[n])?100*r.ma[n]/base:null]))}));};
 $('pairedDays').replaceChildren();curr.forEach((r,i)=>{const tr=document.createElement('tr');for(const v of [r.date,r.close.toLocaleString('en-US',{maximumFractionDigits:1}),past[i].date,past[i].close.toLocaleString('en-US',{maximumFractionDigits:1})]){const td=document.createElement('td');td.textContent=v;tr.append(td);}$('pairedDays').append(tr);});
 const x=norm(curr),y=norm(past),values=[...x,...y].flatMap(r=>[r.open,r.high,r.low,r.close,...MA_PERIODS.map(n=>r['ma'+n])]).filter(Number.isFinite);const lo=Math.min(...values),hi=Math.max(...values),bounds=[lo,hi];
 drawOhlcv($('caseCurrent'),x,'현재',MA_PERIODS,{bounds,relative:true});drawOhlcv($('casePast'),y,'과거',MA_PERIODS,{bounds,relative:true});
 const v=curr.map((r,i)=>({date:'D-'+(curr.length-1-i),current:r.relativeVolume,past:past[i].relativeVolume}));if(v.some(r=>Number.isFinite(r.current)&&Number.isFinite(r.past)))drawTrackerChart($('caseVolume'),v,[{key:'current',label:'현재 상대 거래량 (배)'},{key:'past',label:'과거 상대 거래량 (배)'}],{title:'동일 기준 상대 거래량',digits:2});else $('caseVolume').textContent='비교 가능한 거래량 없음 · NDX/SPX 직접 거래량 미지원 또는 자료 부족';
 $('caseFutureNote').textContent=c.end+' 이후 '+c.outcomeEnd+'까지 실제 관측 · '+(c.id.startsWith('P')?'부분 구간 참고용, 현재 이후 전망과 합산하지 않음':'전체 구간 이후 경로 연구, 미래 확정 예측 아님');
 drawTrackerChart($('caseFuture'),[{date:c.end,value:0},...features.filter(r=>r.date>c.end&&r.date<=c.outcomeEnd).map((r,i)=>({date:r.date,value:c.futurePathPct[i]}))],[{key:'value',label:'기준 대비 수익률 (%)'}],{title:'선택 사례 이후 실제 수익률',digits:1});
}
