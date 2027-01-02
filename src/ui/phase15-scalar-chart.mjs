import {priceIndex,observationSegments} from '../market/phase15-model.mjs';
const num=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:d}):'—';
// Use the same ^TNX precision as the mobile briefing. Round only for display.
export const scalarNumber=(item,n)=>item.id==='us10y'&&Number.isFinite(n)?
 n.toLocaleString('ko-KR',{minimumFractionDigits:3,maximumFractionDigits:3}):num(n);
const displayDate=(item,d)=>item.datePrecision==='month'?d.slice(0,7):d;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
export function nearestPointIndex(points,px,x){
 if(!points.length||!Number.isFinite(px))return -1;
 return points.reduce((best,p,i)=>Math.abs(x(p.date)-px)<Math.abs(x(points[best].date)-px)?i:best,0);
}
export function pointDetail(item,raw,display,{indexed=item.kind==='price'}={}){
 if(!raw||!display)return {text:'관측값 없음',source:null,sourceUrl:null};
 const b=item.binding||{},source=raw.source||(b.route&&b.source)||null;
 let sourceUrl=raw.sourceUrl?safeUrl(raw.sourceUrl):safeUrl(b.sourceUrl);
 if(b.route==='portfolio-fx'){
  // Source-specific original existing published reader, never assign the latest point's source to history.
  sourceUrl=raw.source==='Yahoo Finance KRW=X'?'https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json':
   raw.source==='Federal Reserve H.10 DEXKOUS'?'https://whsmac.github.io/investlab-test-pages/data/portfolio-public-history.json':null;
 }
 const parts=[displayDate(item,raw.date),scalarNumber(item,raw.value)+' '+item.unit];
 if(indexed)parts.push('지수화 '+num(display.value));
 if(raw.sourceBreakBefore)parts.push('원천 전환/정의 미확인');
 if(item.kind==='flow'&&raw.start&&raw.end)parts.push('대상 '+raw.start+' → '+raw.end);
 if(raw.releaseDate)parts.push('발표일 '+raw.releaseDate);
 if(raw.comparisonDate)parts.push('비교월 '+displayDate(item,raw.comparisonDate));
 if(raw.version)parts.push('판본 '+raw.version);
 if(['보고','추정','전망 추정'].includes(raw.kind))parts.push(raw.kind);
 else if(raw.estimated===true)parts.push('추정');
 return {text:parts.join(' · '),source,sourceUrl:source?sourceUrl:null};
}
export function renderScalarChart(item,view,{interactive=true}={}){
 const indexed=item.kind==='price'&&!view.fxSourceTransition;
 const points=indexed?priceIndex(view.points):view.points;
 if(points.length<2){return el('p','muted',points.length?'관측점 1개 · 추세 미확정':'그래프를 표시할 관측값 없음');}
 const ns='http://www.w3.org/2000/svg',W=400,H=180,L=80,R=16,T=18,B=32;
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('role','img');
 const chartUnit=indexed?'시작값=100':item.unit+(view.fxSourceTransition?' · 원천 전환/정의 미확인 (지수화 보류)':'');
 svg.setAttribute('aria-label',item.label+' '+chartUnit+' · '+displayDate(item,points[0].date)+' ~ '+displayDate(item,points.at(-1).date));
 const add=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 const refs=item.kind==='price'?[]:item.references.filter(r=>Number.isFinite(r.value));
 const values=[...points.map(p=>p.value),...refs.map(r=>r.value)];
 const lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo)*.12||Math.max(Math.abs(lo)*.03,.1),min=lo-pad,max=hi+pad;
 const y=v=>T+(max-v)/(max-min)*(H-T-B);
 const ms=d=>Date.parse(d+'T00:00:00Z');
 const x=d=>L+(ms(d)-ms(points[0].date))/(ms(points.at(-1).date)-ms(points[0].date))*(W-L-R);
 for(let i=0;i<4;i++){const v=max-i*(max-min)/3,yy=y(v);add('line',{x1:L,x2:W-R,y1:yy,y2:yy,stroke:'#34415b'});add('text',{x:L-5,y:yy+4,'text-anchor':'end',fill:'#b4c1d6','font-size':12},scalarNumber(item,v));}
 for(const r of refs){add('line',{x1:L,x2:W-R,y1:y(r.value),y2:y(r.value),stroke:'#eccd84','stroke-dasharray':'4 4'});}
 const color=view.fxSourceTransition?'#b4c1d6':points.at(-1).value>=points[0].value?'#40d6ac':'#fc8a9d';
 if(item.kind!=='flow'&&item.cadence!=='비정기'){
  // Dates are real observation dates; do not interpolate non-continuous estimates.
  for(const segment of observationSegments(points)){if(segment.length===1){const p=segment[0];add('circle',{cx:x(p.date),cy:y(p.value),r:2.5,fill:color});}else {if(segment.length<=3)for(const p of segment)add('circle',{cx:x(p.date),cy:y(p.value),r:3,fill:color}); add('polyline',{points:segment.map(p=>x(p.date)+','+y(p.value)).join(' '),fill:'none',stroke:color,'stroke-width':2,'stroke-linejoin':'round',...(segment.length<=3?{'stroke-dasharray':'5 4'}:{})});}}
 }else for(const p of points)add('circle',{cx:x(p.date),cy:y(p.value),r:2.5,fill:color});
 add('text',{x:L,y:H-9,fill:'#b4c1d6','font-size':12},displayDate(item,points[0].date));
 add('text',{x:W-R,y:H-9,fill:'#b4c1d6','font-size':12,'text-anchor':'end'},displayDate(item,points.at(-1).date));
 const wrap=el('div','phase15-chart');wrap.append(el('p','muted',chartUnit),svg);
 if(!interactive)return wrap;
 const info=el('p','chart-detail'),instruction=el('p','muted','그래프를 터치하거나 방향키로 관측점을 확인할 수 있습니다.');
 const sourceLink=el('a','muted');sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';
 svg.setAttribute('tabindex','0');svg.setAttribute('aria-label',item.label+' 차트 · '+chartUnit+' · 좌우 방향키로 관측점 이동');
 let selected=points.length-1;
 const marker=add('circle',{r:4,fill:'#101b2e',stroke:'#e2e8f0','stroke-width':2,'pointer-events':'none'});
 const select=i=>{
  selected=Math.max(0,Math.min(points.length-1,i));
  const p=points[selected],raw=view.points[selected],detail=pointDetail(item,raw,p,{indexed});
  marker.setAttribute('cx',x(p.date));marker.setAttribute('cy',y(p.value));
  info.textContent=detail.text;sourceLink.textContent=detail.source||'';
  if(detail.sourceUrl){sourceLink.href=detail.sourceUrl;sourceLink.hidden=false;}
  else{sourceLink.removeAttribute('href');sourceLink.hidden=true;}
 };
 select(selected);
 const inspect=e=>{const rect=svg.getBoundingClientRect();if(!rect.width)return;const px=(e.clientX-rect.left)/rect.width*W;
  const i=nearestPointIndex(points,px,x);if(i<0)return;info.setAttribute('aria-live','off');select(i);};
 svg.addEventListener('pointermove',inspect);svg.addEventListener('pointerdown',inspect);
 svg.addEventListener('keydown',e=>{
  const next=new Map([['ArrowLeft',selected-1],['ArrowRight',selected+1],['Home',0],['End',points.length-1]]).get(e.key);if(next===undefined)return;
  e.preventDefault();info.setAttribute('aria-live','polite');select(next);
 });
 // A persistent output with pointer and keyboard parity. Source links change with the selected observation.
 const details=el('details','tracker-details');details.append(el('summary','','관측점·출처'),instruction,info,sourceLink);wrap.append(details);return wrap;
}

// Presentation only: keep source observations, units, comparisons and storage intact.
// Stable tracker units for small money-market balances and flows; otherwise use
// the representative amount's scale (large balances in trillions, smaller amounts in hundreds of millions).
const SMALL_MONEY_IDS=new Set(['on_rrp','srf','micron_inventory']);
export function moneySpec(unit,flow=false,{id='',value=null}={}){
 const match=String(unit||'').match(/^(?:USD\s*(백만|십억)|(백만|십억)\s*USD)(.*)$/);
 if(!match)return null;
 const base=(match[1]||match[2])==='백만'?1e6:1e9;
 const small=flow||SMALL_MONEY_IDS.has(id)||Number.isFinite(value)&&Math.abs(value)*base<1e11;
 return {factor:base/(small?1e8:1e12),unit:small?'억 달러':'조달러',basis:match[3].replace(/^[·\s]+/,''),digits:small?0:1};
}
export function moneyNumber(v,spec,{signed=false,digits=spec.digits,step=null}={}){
 if(!Number.isFinite(v))return '—';
 const n=v*spec.factor;
 // Small nonzero amounts must not round to zero. Axes retain distinct ticks.
 const needed=step&&Number.isFinite(step)?Math.max(0,Math.ceil(-Math.log10(Math.abs(step*spec.factor)))):0;
 const nonzero=n&&Math.abs(n)<.5*10**(-digits)?Math.max(0,Math.ceil(-Math.log10(Math.abs(n)))):0;
 const minor=spec.unit==='억 달러'&&Math.abs(n)<10&&Math.abs(n-Math.round(n))>1e-8?1:0;
 const dp=Math.min(8,Math.max(digits,needed,nonzero,minor));
 return (signed&&n>0?'+':'')+n.toLocaleString('ko-KR',{minimumFractionDigits:dp,maximumFractionDigits:dp});
}
export function moneyLabel(v,spec,options){return moneyNumber(v,spec,options)+(spec.unit==='억 달러'?'':' ')+spec.unit;}
// A small change in a large balance is better read as +40억 than +0.004조.
// Keep large changes in 조달러 and all changes to small balances/flows in 억 달러.
export function moneyChangeLabel(v,spec,{signed=true}={}){
 const effective=spec.unit==='조달러'&&Number.isFinite(v)&&Math.abs(v*spec.factor)<.1
  ?{...spec,factor:spec.factor*1e4,unit:'억 달러',digits:0}:spec;
 return moneyLabel(v,effective,{signed,digits:effective.unit==='조달러'?2:0});
}

// Flow amounts are plotted on the real calendar; all bars within a plot have
// one width, including sparse or clustered observations. Only display geometry
// is changed; the raw amounts and their dates are never resampled.
export function flowBarGeometry(points,{left,right,top,bottom,factor=1,maxWidth=18,references=[],targetTicks=4}){
 const groups=new Map();
 for(const p of points){const t=Date.parse(p.date);if(!groups.has(t))groups.set(t,[]);groups.get(t).push(p);}
 const times=[...groups.keys()].sort((a,b)=>a-b),count=times.length;
 const extent=right-left,edge=Math.min(extent*.20,Math.max(maxWidth/2+4,extent*(count===2?.16:count<=4?.09:.045)));
 const start=times[0],end=times.at(-1);
 const x=d=>start===end?(left+right)/2:left+edge+(Date.parse(d)-start)/(end-start)*(extent-2*edge);
 const groupSize=Math.max(1,...[...groups.values()].map(g=>g.length));
 const gap=count>1?Math.min(...times.slice(1).map((t,i)=>(t-times[i])/(end-start)*(extent-2*edge))):extent;
 const width=Math.min(maxWidth,(gap*.72)/groupSize,(2*(edge-2))/groupSize,extent*.7/Math.max(points.length,1));
 const centers=new Map();
 for(const [t,group] of groups)group.forEach((p,i)=>centers.set(p,x(p.date)+(i-(group.length-1)/2)*width*1.15));
 const amounts=points.map(p=>p.value*factor).concat(references.map(v=>v*factor),0);
 const low=Math.min(...amounts),high=Math.max(...amounts);
 // 1/2/2.5/5 × power of 10 avoids arbitrary ticks between zero and the data.
 const wanted=(high-low)/targetTicks||1,mag=10**Math.floor(Math.log10(wanted));
 let step=[1,2,2.5,5,10].map(n=>n*mag).find(n=>n>=wanted*(1-1e-12));
 let lower=Math.floor(low/step+1e-10),upper=Math.ceil(high/step-1e-10);
 if(lower===upper)upper=lower+1;
 // Preserve adequate vertical separation on compact charts.
 if(upper-lower>5){const next=step*1.000001,base=10**Math.floor(Math.log10(next));step=[1,2,2.5,5,10].map(n=>n*base).find(n=>n>=next);lower=Math.floor(low/step+1e-10);upper=Math.ceil(high/step-1e-10);}
 const min=lower*step/factor,max=upper*step/factor;
 const ticks=Array.from({length:upper-lower+1},(_,i)=>(lower+i)*step/factor);
 const y=v=>bottom-(v-min)/(max-min)*(bottom-top);
 const tickLabel=v=>{let digits=0;while(digits<8&&Math.abs(step*10**digits-Math.round(step*10**digits))>1e-8)digits++;return (v*factor).toLocaleString('ko-KR',{maximumFractionDigits:digits});};
 const rect=p=>{const v=y(p.value),zero=y(0);return {x:centers.get(p)-width/2,y:Math.min(v,zero),width,height:Math.abs(v-zero)};};
 return {x,y,min,max,ticks,step:step/factor,tickLabel,rect,width};
}

// Preserve the original publisher chart (including source/brand); no raw
// series is copied into the public app. The explicit link survives load errors.
export function hostedChartView(chart){
 const wrap=el('div','tracker-hosted-chart'),a=el('a','tracker-hosted-link');
 a.href=chart.url;a.target='_blank';a.rel='noopener noreferrer';
 const img=el('img','tracker-hosted-image');img.src=chart.image;img.alt=chart.label+' · '+chart.start+' ~ '+chart.end;
 img.setAttribute('decoding','async');
 img.setAttribute('referrerpolicy','no-referrer');
 const fail=el('small','muted','원출처 그래프 로드 실패 · 원문에서 확인');fail.hidden=true;
 img.onerror=()=>{img.hidden=true;fail.hidden=false;};
 a.append(img,fail);wrap.append(a);
 const meta=el('small','muted',chart.start+' ~ '+chart.end+(chart.count?' · '+chart.count+'개 관측':'')+' · 원출처 그래프 · ');
 const full=el('a','','원본 확대');full.href=chart.image;full.target='_blank';full.rel='noopener noreferrer';meta.append(full);wrap.append(meta);
 return wrap;
}
