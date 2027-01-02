import {installChartLabels} from './phase15-chart-labels.mjs';
import {gpuMonths} from '../market/phase15-account-gpu.mjs';
import {reportRows} from '../market/phase15-account-fsr.mjs';
import {scalarNumber,moneySpec,moneyNumber,moneyLabel,moneyChangeLabel,flowBarGeometry,hostedChartView} from './phase15-scalar-chart.mjs';
import {mountMobile,mobileJump} from './phase15-mobile.mjs';
import {overviewModel,majorIndexModel,MAJOR_INDEX_IDS,atObservation} from '../market/phase15-overview-model.mjs';
import {flowOverviewDetails} from '../market/phase15-flow-overview-reference.mjs';
import {TRACKER_LAYOUT} from '../market/phase15-tracker-layout.mjs';
import {dashboardReference} from '../market/phase15-dashboard-reference.mjs';
import {publicIndexReference,newerBtcUtcClose,newerNqRthReference,NQ_YAHOO_PUBLIC_ACCESS,PUBLIC_BTC_NOTICE,PUBLIC_BTC_SOURCE,PUBLIC_BTC_URL} from '../market/phase15-index-public-history.mjs';
import {structuredValue,structuredChart} from './phase15-structured-ui.mjs';

const names={nasdaq:['나스닥 종합','COMP'],hy_spread:['하이일드 스프레드','US HY'],sox:['필라델피아 반도체','SOX'],dow:['다우지수','DJIA'],cnn_fear_greed:['공포·탐욕 지수','CNN'],nasdaq100_futures:['나스닥100 선물','NQ=F'],sp500:['S&P 500','SPX'],nasdaq100:['나스닥100','NDX'],us10y:['미국 국채 10년물 금리','US10Y'],vix:['변동성 지수','VIX']};
const priority=[...Object.keys(names),'usdkrw','wti','gold'];
const day=d=>Date.parse(d)/86400000;
const date=(d,y=false)=>d.slice(y?0:5).replaceAll('-','.');
const fmt=(v,dp=2)=>v.toLocaleString('ko-KR',{minimumFractionDigits:dp,maximumFractionDigits:dp});
export const moneyFor=m=>moneySpec(m.unit,m.kind==='flow',{id:m.item.id,value:m.view?.latest?.value??m.points?.at(-1)?.value});
const shownUnit=m=>moneyFor(m)?.unit||m.unit;
const number=(v,m)=>moneyFor(m)?moneyNumber(v,moneyFor(m)):m.item.id==='us10y'?scalarNumber(m.item,v):fmt(v,m.item.id==='cnn_fear_greed'?1:m.kind==='balance'&&Number.isInteger(v)?0:m.item.id==='sofr'?3:2);
const one=(s,n=document)=>n.querySelector(s);
const make=(tag,s)=>{const n=document.createElement(tag);n.textContent=s;return n};
export function sign(change,m){
 if(!change||!Number.isFinite(change.value))return '';
 const {value:v,unit}=change;
 const money=moneyFor(m);if(money&&(unit==='금액'||moneySpec(unit,m.kind==='flow')))return moneyChangeLabel(v,money);
 return (v>0?'+':v<0?'−':'')+fmt(Math.abs(v),unit==='%'||Math.abs(v-Math.round(v))>1e-8?2:0)+(unit==='금액'?'':unit==='%'?'%':' '+unit);
}
const resizeSet=new Map();
let observer,selected=null,period=null,chartRows=[],axis=[];
const expanded=new Set(),zoomed=new Set();
const jump=n=>n.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
function changeDate(d){
 selected=d;
 const controls=one('.il-reading');controls.hidden=!d;
 if(d){
  one('strong',controls).textContent=date(d,true);
  controls.children[0].disabled=d===axis[0];controls.children[2].disabled=d===axis.at(-1);
 }
 const latest=new Set(chartRows.map(c=>c.model.view.latest?.date).filter(Boolean));
 one('.il-asof').textContent=d?'선택일 기준':latest.size===1?date([...latest][0],true)+' 기준':latest.size?'지표별 기준일':'자료 확인 중';
 chartRows.forEach(update);
}
function describe(c,row,change){
 const {model:m,brief}=c;
 if(!brief||c.q('.il-info').hidden)return;
 const upto=row?.date||selected||m.points.at(-1).date;
 const pts=m.points.filter(p=>p.date<=upto);
 const amount=r=>number(r.value,m)+(m.unit==='%'?'%':' '+shownUnit(m));
 const start=pts[0],end=pts.at(-1);
 const stamp=d=>m.monthlySummary?date(d,true).slice(0,7):date(d,true);
 const text=!row?'선택일에 관측값이 없습니다.':m.discrete?m.view.status:change&&start?
   amount(start)+' → '+amount(row)+' ('+sign(change,m)+')'+(m.kind==='rate'||m.kind==='spread_bp'?' · 금리·스프레드 차이':''):
   pts.length===1?'선택 구간의 첫 관측값입니다.':m.view.status;
 brief.replaceChildren(make('strong','기간 해석'),make('p',text));
 if(pts.length>1&&!m.view.fxSourceTransition&&!m.discrete){
  const lo=pts.reduce((a,b)=>a.value<=b.value?a:b),hi=pts.reduce((a,b)=>a.value>=b.value?a:b);
  brief.append(make('strong','기간 브리핑'),make('p','최저 '+amount(lo)+' ('+stamp(lo.date)+') · 최고 '+amount(hi)+' ('+stamp(hi.date)+')'));
 }
 const dl=make('dl','');
 for(const [k,v] of [
  ['조회 구간',start?stamp(start.date)+' – '+stamp(end.date):'관측 없음'],
  ['자료 구분',(m.hostedChart||m.publicHistory)?'공개 원출처 · '+m.tag:m.reference?'개인 참고 이력 · '+m.tag:m.tag||m.item.status],
  ['갱신 상태',m.discrete?'최근 보도 '+date(m.view.latest.published,true):stamp(m.view.latest.date)+(m.monthlySummary?' 종료월까지':'까지 관측')],
  ['출처',m.view.fxSourceTransition&&row?row.source+' · 구간별 분리 ('+m.source+')':m.source||end?.source||m.item.binding?.source||'아래 원문 참조']
 ])dl.append(make('dt',k),make('dd',v));
 brief.append(dl);
 if(m.discrete&&row){
  const link=make('a','보도 원문 · '+date(row.published,true));
  link.href=row.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';brief.append(link);
 }
}
const observationKind=(m,row)=>!row?'미확보':row.kind||m.kindLabel||(row.estimated===true?'추정':row.estimated===false||m.reference?'보고/관측':m.item.estimated?'추정':'보고/관측');
function update(c){
 const {model:m,q,probe,svg}=c;
 const {row,change,rangeChange,nearest}=atObservation(m,selected);
 const val=q('.il-last'),chg=q('.il-chg'),scalar=Number.isFinite(row?.value);
 describe(c,row,change);
 const start=m.points[0]?.date,last=m.points.at(-1)?.date;
 if(c.dateLabel){
  c.dateLabel.textContent=row?row.date+' · '+observationKind(m,row)+(nearest?' · 가까운 관측일':'')+(m.sparse?' · 공개 표본':''):'기준일 미확인';
 }
 val.classList.toggle('il-label',!scalar&&!(m.kind==='range'&&row));
 if(scalar){
  val.textContent=number(row.value,m);
  if(m.unit==='%')val.append('%');
  else if(!['지수 포인트','pt','포인트'].includes(m.unit))val.append(make('small',' '+shownUnit(m)));
 }else val.textContent=row&&['multi','range'].includes(m.kind)?structuredValue(m.item,row):selected?'—':c.fallback;
 const rateDelta=rangeChange?.value;
 const note=m.kind==='range'&&Number.isFinite(rateDelta)?(rateDelta>0?'+':'')+fmt(rateDelta,0)+' bp':change?'':!row||selected?'':m.discrete?'참고 '+m.points.length+'점':m.kind==='flow'?'순수급':'';
 chg.textContent=sign(change,m)||note;chg.classList.toggle('il-note',!change&&!Number.isFinite(rateDelta));
 if(m.priceOnly&&change){chg.textContent+=' (종가)';chg.title='연속선물 종가 변화 · 월물 교체 포함 · 투자수익률 아님';}
 else chg.removeAttribute('title');
 if(!selected&&change&&period==='1m'&&['dow','us10y'].includes(m.item.id))chg.textContent='1개월 '+chg.textContent;
 const direction=change?.value??rateDelta;
 c.panel.style.setProperty('--trend',direction>0?'var(--il-up)':direction<0?'var(--il-down)':'var(--il-quiet)');
 if(!start||!last||!c.x)return;
 const d=row?.date||selected||last,inRange=d>=start&&d<=last;
 const x=c.x(d),tip=one('.il-tip',svg),pin=one('.il-pin',svg),shade=one('.il-after',svg);
 shade.setAttribute('x',Math.max(c.x(start),x));shade.setAttribute('width',Math.max(0,c.x(last)-Math.max(c.x(start),x)+3));
 shade.setAttribute('visibility',selected&&d<last?'visible':'hidden');
 pin.setAttribute('visibility',selected&&inRange?'visible':'hidden');pin.setAttribute('transform','translate('+x+' 0)');
 tip.setAttribute('visibility',scalar&&inRange&&(m.kind!=='flow'||selected)?'visible':'hidden');
 if(scalar&&inRange)tip.setAttribute('transform','translate('+x+' '+c.y(row.value)+')');
 if(m.major){const label=one('.il-last-axis',svg);if(label){label.setAttribute('visibility',scalar&&inRange?'visible':'hidden');if(scalar&&inRange){label.setAttribute('y',c.y(row.value)+4);label.textContent=number(row.value,m)+(m.unit==='%'?'%':'');}}
  for(const tick of svg.querySelectorAll('.il-axis-tick'))tick.setAttribute('visibility',scalar&&inRange&&Math.abs(Number(tick.getAttribute('y'))-(c.y(row.value)+4))<17?'hidden':'visible');}
 probe.value=Math.max(0,m.points.findLastIndex(r=>r.date<=d));
 probe.setAttribute('aria-valuetext',date(d,true)+' '+val.textContent+(nearest?' · 가까운 관측일':''));
}
function draw(c){
 const {svg,panel,model:m}=c,points=m.points;
 const w=Math.floor(svg.clientWidth),h=Math.floor(svg.clientHeight);
 if(!w||!h||points.length<2)return;
 const first=points[0],last=points.at(-1),start=day(first.date),end=day(last.date);
 if(end<=start)return;
 const refs=(m.item.references||[]).filter(r=>Number.isFinite(r.value)&&r.unit===m.unit);
 const v=points.map(p=>p.value).concat(refs.map(r=>r.value),m.kind==='flow'?[0]:[]),rawLo=Math.min(...v),rawHi=Math.max(...v),padding=m.unit==='%'&&m.item.id.startsWith('us')?Math.max(0,(.15-(rawHi-rawLo))/2):0,lo=rawLo-padding,hi=rawHi+padding;
 const big=panel.classList.contains('il-zoom'),money=moneyFor(m),axisNumber=v=>money?moneyNumber(v,money,{step:(hi-lo)/(big?4:2)}):number(v,m);
 const l=7,r=w-Math.min(112,Math.max(45,(Math.max(axisNumber(hi).length,axisNumber(lo).length,axisNumber(last.value).length)+(m.major&&m.unit==='%'?1:0)+(m.kind==='flow'?2:0))*7+10)),top=13,bottom=h-32;
 const flow=m.kind==='flow'?flowBarGeometry(points,{left:l,right:r,top,bottom,factor:money?.factor||1,maxWidth:15,references:refs.map(ref=>ref.value),targetTicks:big?4:3}):null;
 const x=flow?.x||(d=>l+(day(d)-start)/(end-start)*(r-l));
 const y=flow?.y||(n=>bottom-(hi===lo?0.5:(n-lo)/(hi-lo))*(bottom-top));
 c.x=x;c.y=y;
 svg.setAttribute('viewBox','0 0 '+w+' '+h);
 svg.setAttribute('aria-label',m.item.label+' '+date(first.date,true)+'부터 '+date(last.date,true)+'까지 · 최저 '+axisNumber(lo)+' 최고 '+axisNumber(hi)+' '+shownUnit(m));
 const id='il-fill-'+m.item.id;
 let markup='<defs><linearGradient id="'+id+'" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--trend)" stop-opacity=".24"/><stop offset="100%" stop-color="var(--trend)" stop-opacity=".008"/></linearGradient></defs>';
 if(flow){
  for(const tick of flow.ticks){const py=y(tick),zero=tick===0;markup+='<path d="M'+l+' '+py+'H'+r+'" stroke="'+(zero?'#aabdd1':'var(--il-grid)')+'" stroke-width="'+(zero?1.6:1)+'" fill="none"/><text class="il-axis-tick" x="'+(w-3)+'" text-anchor="end" y="'+(py+4)+'">'+flow.tickLabel(tick)+'</text>';}
 }else for(const ratio of big&&hi!==lo?[0,.25,.5,.75,1]:[0,.5,1]){
  const py=top+ratio*(bottom-top);
  markup+='<path d="M'+l+' '+py+'H'+r+'" stroke="var(--il-grid)" stroke-width="1" fill="none"/>';
  if(hi!==lo||ratio===.5)markup+='<text class="il-axis-tick" x="'+(w-3)+'" text-anchor="end" y="'+(py+4)+'">'+axisNumber(hi-(hi-lo)*ratio)+(m.major&&m.unit==='%'?'%':'')+'</text>';
 }
 for(const ref of refs)markup+='<path d="M'+l+' '+y(ref.value)+'H'+r+'" stroke="#fac47d" stroke-dasharray="4 4" fill="none"/>';
 if(!flow&&m.view.baseline===first.date)markup+='<path d="M'+l+' '+y(first.value)+'H'+r+'" stroke="var(--il-dot)" stroke-width="1" stroke-dasharray="3 4" fill="none"/>';
 const groups=[];
 for(const p of points){
  if(!groups.length||p.breakBefore||m.discrete||m.sparse||m.kind==='flow')groups.push([]);
  groups.at(-1).push([x(p.date),y(p.value)]);
 }
 if(flow){
  for(const p of points){const b=flow.rect(p);markup+=p.value===0?'<path d="M'+b.x+' '+b.y+'h'+b.width+'" stroke="#e4edf8" stroke-width="2"/>':'<rect x="'+b.x+'" y="'+b.y+'" width="'+b.width+'" height="'+b.height+'" fill="'+(p.value>0?'#ff796f':'#79adff')+'"/>';}
 }else for(const g of groups){
  const path='M'+g.map(a=>a.join(',')).join(' L');
  markup+=g.length===1?'<circle cx="'+g[0][0]+'" cy="'+g[0][1]+'" r="3" fill="var(--trend)"/>':
    (g.length>3?'<path fill="url(#'+id+')" d="'+path+' L'+g.at(-1)[0]+','+(bottom+12)+' L'+g[0][0]+','+(bottom+12)+' Z"/>':'')+'<path d="'+path+'" stroke="var(--trend)" stroke-width="2.35" fill="none" stroke-linecap="round" stroke-linejoin="round" '+(g.length<=3?'stroke-dasharray="5 4"':'')+'/>'+ (g.length<=3?g.map(([cx,cy])=>'<circle cx="'+cx+'" cy="'+cy+'" r="3" fill="var(--trend)"/>').join(''):'');
 }
 markup+='<rect class="il-after" height="'+(bottom+11)+'" fill="var(--il-surface)" visibility="hidden" opacity=".65"/><g class="il-pin" visibility="hidden"><path stroke="var(--il-mid)" d="M0 3V'+(bottom+8)+'"/></g><g class="il-tip"><circle r="7.4" fill="var(--trend)" opacity=".19"/><circle r="4.4" stroke="var(--il-surface)" stroke-width="1.6" fill="var(--trend)"/></g>';
 if(m.major)markup+='<text class="il-last-axis" x="'+(w-3)+'" y="'+(y(last.value)+4)+'" text-anchor="end" fill="var(--trend)">'+number(last.value,m)+(m.unit==='%'?'%':'')+'</text>';
 const tick=(x1,align,t)=>'<text text-anchor="'+align+'" x="'+x1+'" y="'+(h-3)+'">'+t+'</text>';
 const years=first.date.slice(0,4)!==last.date.slice(0,4)||last.date.slice(0,4)!==String(new Date().getUTCFullYear());
 const label=d=>m.monthlySummary||m.item.datePrecision==='month'?date(d,true).slice(0,7):date(d,years);
 markup+=tick(l,'start',label(first.date))+tick(r,'end',label(last.date));
 if(end-start>(m.monthlySummary?61:10)&&r-l>(years?234:172)){
  const n=r-l>380?4:2;
  const used=new Set([first.date,last.date]);
  for(let i=1;i<n;i++){const target=start+(end-start)*i/n;const mid=points.reduce((a,b)=>Math.abs(day(b.date)-target)<Math.abs(day(a.date)-target)?b:a).date;
   if(!used.has(mid)&&x(mid)-l>70&&r-x(mid)>70&&[...used].every(d=>Math.abs(x(d)-x(mid))>70)){used.add(mid);markup+=tick(x(mid),'middle',years?date(mid,true).slice(0,7):label(mid));}}
 }
 // Paths use validated numeric coordinates and dates only. Text from sources uses textContent.
 svg.innerHTML=markup;
 update(c);
}
function attachProbe(c){
 const {probe,model:m}=c,pts=m.points;
 probe.max=pts.length-1;probe.setAttribute('aria-label',m.item.label+' 관측일 선택');
 let pointer=null,originY=0;
 function pick(px){
  if(!c.x)return;
  const relative=px-probe.getBoundingClientRect().left;
  const d=pts.reduce((a,b)=>Math.abs(relative-c.x(b.date))<Math.abs(relative-c.x(a.date))?b:a).date;
  if(d!==selected)changeDate(d);
 }
 probe.onpointerdown=e=>{
  pointer=e.clientX;originY=e.clientY;
  if(e.pointerType==='mouse'){e.preventDefault();probe.focus({preventScroll:true});pick(e.clientX)}
  probe.setPointerCapture(e.pointerId);
 };
 probe.onpointermove=e=>{
  if(pointer==null)return;
  const dx=Math.abs(e.clientX-pointer),dy=Math.abs(e.clientY-originY);
  if(e.pointerType!=='mouse'&&dy>6&&dy>dx){pointer=null;return;}
  if(dx>4)pick(e.clientX);
 };
 probe.onpointerup=e=>{if(pointer!=null)pick(e.clientX);pointer=null;update(c)};
 probe.onpointercancel=()=>{pointer=null;update(c)};
 probe.oninput=()=>{if(pointer===null)changeDate(pts[Number(probe.value)].date);else update(c)};
}
function appendReferencePlot(box,r,flow=false,id=''){
 const money=moneySpec(r.unit,flow,{id,value:r.value??r.points?.at(-1)?.value});
 if(r.points?.length>=2){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 90');svg.setAttribute('role','img');svg.setAttribute('aria-label',r.periodNote+(money?' · '+money.unit:''));
  const vals=r.points.map(p=>p.value),min=Math.min(...vals),max=Math.max(...vals),pad=r.unit==='%'?Math.max(0,(.15-(max-min))/2):0,lo=min-pad,hi=max+pad,from=day(r.points[0].date),to=day(r.points.at(-1).date);
  if(to<=from)return;
  const labeled=!!money||!!r.sparse||r.source?.includes('DGS2');
  const left=7,right=labeled?242:293;
  const coords=r.points.map(p=>[left+(day(p.date)-from)/(to-from)*(right-left),8+(hi===lo?.5:(hi-p.value)/(hi-lo))*54]);
  const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text!==undefined)n.textContent=text;svg.append(n);};
  for(const [i,y] of [8,35,62].entries()){
   add('line',{x1:left,x2:right,y1:y,y2:y,stroke:'var(--il-grid)'});
   if(labeled&&(hi!==lo||i===1))add('text',{x:298,y:y+3,'text-anchor':'end',fill:'#bccbe0','font-size':10},(money?moneyNumber(hi-(hi-lo)*i/2,money,{step:(hi-lo)/2}):(hi-(hi-lo)*i/2).toLocaleString('ko-KR',{maximumFractionDigits:Number.isInteger(lo)&&Number.isInteger(hi)?0:2}))+(r.unit==='%'?'%':''));
  }
  if(!r.discrete)for(let i=1;i<coords.length;i++){if(r.points[i].breakBefore||(r.gapDays&&day(r.points[i].date)-day(r.points[i-1].date)>r.gapDays))continue;const [x1,y1]=coords[i-1],[x2,y2]=coords[i];add('line',{x1,y1,x2,y2,stroke:'#8db8ff','stroke-width':2,...(r.sparse||coords.length<=3?{'stroke-dasharray':'5 3'}:{})});}
  coords.forEach(([cx,cy],i)=>{if(r.discrete||r.sparse||coords.length<=3||i===coords.length-1||r.points[i].breakBefore)add('circle',{cx,cy,r:3,fill:'#8db8ff'});});
  add('text',{x:left,y:80,fill:'#bccbe0','font-size':11},r.points[0].date);add('text',{x:right,y:80,'text-anchor':'end',fill:'#bccbe0','font-size':11},r.points.at(-1).date);
  box.append(svg,make('small',r.periodNote+(money?' · 단위: '+money.unit:'')));
 }
}
export function referenceBlock(r,flow=false,id=''){
 const money=moneySpec(r.unit,flow,{id,value:r.value??r.points?.at(-1)?.value});
 const box=make('div','');box.className='tracker-public-reference';
 const value=make('strong',money&&Number.isFinite(r.value)?moneyLabel(r.value,money):r.display||(r.value.toLocaleString('ko-KR',{maximumFractionDigits:3})+' '+r.unit));value.className='tracker-ref-value';
 const meta=make('p',[r.asOf?'기준 '+r.asOf:'기준일 미확인',r.kind,r.note].join(' · '));
 const a=make('a',r.source);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
 box.append(value,make('small',(r.asOf?'기준 '+r.asOf:'관측일 미확인')+' · '+r.kind+' · 공개 참고'));
 if(Number.isFinite(r.change)){const change=make('span',(r.change>0?'▲ +':r.change<0?'▼ ':'— ')+(moneySpec(r.changeUnit?.trim(),flow,{id,value:r.value})?moneyChangeLabel(r.change,moneySpec(r.changeUnit.trim(),flow,{id,value:r.value}),{signed:false}):r.change.toFixed(2)+(r.changeUnit||'%'))+' · '+r.changeBasis);change.className='tracker-ref-change '+(r.change>0?'positive':r.change<0?'negative':'muted');box.append(change);}
 appendReferencePlot(box,r,flow,id);
 const d=make('details','');d.className='tracker-details';d.append(make('summary','출처·관측 기준'),meta,a);for(const point of r.points||[]){if(point.sourceUrl&&point.sourceUrl!==r.url){const link=make('a',point.date+' 관측 출처');link.href=point.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';d.append(link);}}box.append(d);return box;
}
function build(card,m){
 const id=m.item.id,template=one('#il-sample'),panel=template.content.firstElementChild.cloneNode(true);
 const q=s=>one(s,panel),info=q('.il-info'),more=q('.il-more'),zoom=q('.il-grow');
 const [name,code]=names[id]||[m.item.label,''];
 panel.id=card.id;panel.dataset.indicatorId=id;
 card.removeAttribute('id');card.removeAttribute('data-indicator-id');
 card.classList.add('il-original');
 q('h2').textContent=name;q('.il-code').textContent=[code,m.item.alternativeDefinition&&m.item.cadence==='분기'&&['retail_buying','institutional_buying','pension_buying','margin_debt'].includes(id)?'분기 대안 · 추정':m.tag].filter(Boolean).join(' · ');
 // Label the independent current observation when the graph uses the older paired history.
 if(id==='vix'&&m.reference&&m.item.binding?.route==='yvix'&&m.item.lastAsOf>m.view.latest?.date){
  const last=m.item.rows.at(-1);
  q('.il-code').textContent='공통 이력 · Yahoo '+date(last.date)+' '+number(last.value,m);
 }
 const original=one('.latest',card).textContent;
 const refs=m.flowReferences||[],flowIssue=m.flowReferenceIssue;
 const publicRef=m.major?(m.primaryReference||publicIndexReference(id,period)||dashboardReference(m.item,period)):dashboardReference(m.item,period);
 const fallback=m.major?'자료 미확보':refs.length||publicRef?'별도 공개값 아래 표시':flowIssue?'참고 확인 대기':original==='—'?(!m.item.binding?.route?'본인 자료 미연결':'자료 미연결'):original.length>24?'상세 자료':original;
 const c={panel,model:m,q,probe:q('.il-probe'),svg:q('.il-line'),fallback,name};
 const provenance=make('p','');provenance.className='tracker-provenance muted';
 const basis=m.view.latest?.date,source=m.source||m.view.latest?.source||m.item.binding?.source||m.item.binding?.candidate||'원천 확인 대기';
 const kind=m.major?observationKind(m,m.view.latest):m.view.latest?.kind||(m.view.latest?.estimated||m.item.estimated?'추정':m.view.latest?'보고/관측':'미확보');
 provenance.textContent=publicRef&&!m.view.latest?'개인 보관 이력 복원 전 · 공개 확인값': [basis?'기준 '+basis:'기준일 미확인',source,kind].join(' · ');
 const dateLabel=make('small',(basis?basis.slice(0,10):'기준일 미확인')+' · '+kind);dateLabel.className='tracker-date-label';q('.il-numbers').after(dateLabel);c.dateLabel=dateLabel;info.append(provenance);
 if(m.publicHistory&&m.publicSpec){
  const attribution=make('a',m.publicSpec.source);attribution.href=m.publicSpec.url;attribution.target='_blank';attribution.rel='noopener noreferrer';info.append(attribution);
  if(m.publicSpec.notice)info.append(make('p',m.publicSpec.notice));
 }
 if(m.major){panel.classList.add('tracker-major-index');if(m.sparse)info.append(make('p','공개 관측 표본 · 미확보 거래일은 연결하지 않음'));if(m.view.latest&&!m.view.change)info.append(make('p',m.view.status));}
 if(m.separatePrimary&&(!m.hostedChart||m.separatePrimary.date!==m.view.latest?.date||m.separatePrimary.value!==m.view.latest?.value)){
  const p=m.separatePrimary,line=make('small','별도 보관값 '+number(p.value,{...m,unit:m.item.unit})+' '+shownUnit({...m,unit:m.item.unit})+' · '+p.date);
  line.className='tracker-date-label';if(m.major)info.append(line);else dateLabel.after(line);
  info.append(make('p','위 그래프와 기간 변화는 독립 개인 참고 이력의 관측 종료일 기준이며 별도 보관값과 결합하지 않습니다.'));
 }
 const longPublic=period!=='1d'&&publicRef?.points?.length>m.points.length&&!m.view.change&&['dow','nasdaq','sox','us2y','btc','nasdaq100_futures'].includes(id);
 const dowMonthPublic=id==='dow'&&period==='1m'&&!m.view.change&&Number.isFinite(publicRef?.change)&&(!m.view.latest||m.view.latest.date<=publicRef.asOf);
 if(m.major){
  if(publicRef){
   if(m.publicPrimary&&(m.primaryReference||m.source===publicRef.source)){const note=make('p',publicRef.note);const link=make('a',publicRef.source);link.href=publicRef.url;link.target='_blank';link.rel='noopener noreferrer';info.append(note,link);for(const point of publicRef.points||[]){if(point.sourceUrl&&point.sourceUrl!==publicRef.url){const a=make('a',point.date+' 관측 출처');a.href=point.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';const p=make('p','');p.append(a);info.append(p);}}}
   else {const detail=make('details','');detail.className='tracker-details';detail.append(make('summary','별도 공개 관측 · 원자료'),referenceBlock(publicRef,m.kind==='flow',id));info.append(detail);}
  }
 }else if(publicRef&&(!m.view.latest||id==='margin_debt'||longPublic||dowMonthPublic||(['dow','nasdaq','sox','us2y'].includes(id)&&publicRef.asOf>m.view.latest.date))){dateLabel.after(referenceBlock(publicRef,m.kind==='flow',id));if(!m.view.latest){q('.il-numbers').classList.add('tracker-public-only');dateLabel.hidden=true;}}
 const btcClose=newerBtcUtcClose(id,m.view.latest?.date,publicRef?.asOf);
 if(btcClose){
  const line=make('small','');line.className='tracker-date-label';
  line.append(document.createTextNode('12/30 UTC 종가 $'+fmt(btcClose.value,0)+' · '));
  const link=make('a','CoinGecko · 별도 보고');link.href=btcClose.url;link.target='_blank';link.rel='noopener noreferrer';line.append(link);
  // Insert after any independent reference block, not inside its time series.
  const refBox=panel.querySelector('.tracker-public-reference');if(m.major)info.append(line);else (refBox||dateLabel).after(line);
  info.append(make('p',btcClose.note+' · '+btcClose.priorDate+' $'+fmt(btcClose.prior,0)+' 대비 '+((btcClose.value/btcClose.prior-1)*100).toFixed(2)+'% (동일 제공처 비교)'));
 }
 const nqRef=newerNqRthReference(id,m.view.latest?.date,publicRef?.asOf);
 if(nqRef){
  const d=make('details','');d.className='tracker-details';
  d.append(make('summary','12/30 NQ 정규장 '+fmt(nqRef.value,2)+' · 별도 보도'),referenceBlock(nqRef));
  const refBox=panel.querySelector('.tracker-public-reference');if(m.major)info.append(d);else (refBox||dateLabel).after(d);
 }
 if(id==='btc'&&m.source===PUBLIC_BTC_SOURCE){const attribution=make('p',PUBLIC_BTC_NOTICE+' · '),a=make('a','Coin Metrics 원자료');a.href=PUBLIC_BTC_URL;a.target='_blank';a.rel='noopener noreferrer';const license=make('a',' CC BY-NC 4.0');license.href='https://creativecommons.org/licenses/by-nc/4.0/';license.target='_blank';license.rel='noopener noreferrer';attribution.append(a,license);info.append(attribution);}
 if(id==='nasdaq100_futures'){
  if(m.priceOnly)info.append(make('p','연속선물 동일 출처 종가 변화 · 월물 교체 포함 · 정산가 및 투자수익률이 아닙니다.'));
  const access=NQ_YAHOO_PUBLIC_ACCESS,p=make('p',access.note+' · ');
  const a=make('a',access.source);a.href=access.url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);
  const cme=make('p',access.cmeNote+' · '),b=make('a','CME 공개 정책');b.href=access.cmeUrl;b.target='_blank';b.rel='noopener noreferrer';cme.append(b);info.append(p,cme);
 }
 // Sparse long-period close samples are not a trend chart. Keep genuine
 // short complete sessions; move incomplete samples to the details panel.
 const sparseLong=m.major&&m.sparse&&['1m','6m','1y','3y'].includes(period);
 const available=m.points.length>1&&!sparseLong&&!m.hostedChart;
 c.available=available;
 q('.il-title').after(q('.il-numbers'));
 q('.il-plot').hidden=!available;zoom.hidden=!available&&!m.hostedChart;
 if(m.hostedChart){
  const plot=hostedChartView(m.hostedChart);
  q('.il-plot').after(plot);
  q('.il-empty').hidden=true;
  info.append(make('p','원출처 그래프 전체 기간 표시 · 날짜 탐색은 원문에서 확인. 화면 날짜 선택 시 확인된 비교 기준일 중 가까운 실제 종가를 표시합니다.'));
 }
 if(!available&&!m.hostedChart){
  const empty=q('.il-empty');empty.hidden=!m.major&&!!publicRef&&!m.view.latest;
  empty.textContent=sparseLong?'일별 이력 · 계정 복원 필요':m.view.latest?(m.major?'선택 기간 관측점 부족':date(m.view.latest.date,true)+' · '+m.view.status):refs.length?'동일 기준 관측값 미확보 · 아래 참고와 구분':'비교 가능한 관측값 부족';
  const history=m.history?.points?.length>=2?m.history.points:m.item.rows||[];const recent=history.slice(-12);
  if(sparseLong){const source={dow:'https://fred.stlouisfed.org/series/DJIA',nasdaq:'https://fred.stlouisfed.org/series/NASDAQCOM',sox:'https://fred.stlouisfed.org/series/NASDAQSOX',nasdaq100_futures:'https://finance.yahoo.com/quote/NQ%3DF/history/'}[id];if(source){const a=make('a',' · 일별 원문');a.href=source;a.target='_blank';a.rel='noopener noreferrer';empty.append(a);}}
  if(!m.major&&!['range','multi','flow'].includes(m.kind)&&m.view.latest&&recent.length>=2&&recent.every((p,i)=>Number.isFinite(p.value)&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&(!i||p.date>recent[i-1].date))){
   const chart=make('div','');chart.className='tracker-recent-plot';
   appendReferencePlot(chart,{points:recent,unit:m.unit,discrete:m.item.cadence==='비정기',gapDays:m.item.cadence==='일간'?7:m.item.cadence==='월간'?45:undefined,periodNote:'최근 확인 관측 '+recent.length+'개 · 선택 기간 변화 아님'},m.kind==='flow',id);empty.append(chart);
  }
  if(m.item.id==='fed_target_range'&&!m.view.points?.length&&publicRef){
   empty.hidden=false;empty.textContent='';
   const r={date:'2026-12-09',value:{lower:4,upper:4.25}};
   empty.append(make('strong','+25 bp · 직전 정책 결정 대비'),structuredChart(m.item,{latest:r,points:[{date:'2026-10-28',value:{lower:3.75,upper:4}},r],step:false}),make('small','FOMC 발표일 · 보고 · 선택 기간 변화 아님'));
   const a=make('a','10/28 FOMC 원문');a.href='https://www.federalreserve.gov/newsevents/pressreleases/monetary20261028a.htm';a.target='_blank';a.rel='noopener noreferrer';info.append(a);
  }
  if(['range','multi'].includes(m.kind)&&m.view.points?.length>0){
   const eventView=m.kind==='range'&&m.view.points.length<2&&m.item.rows?.length>=2?{...m.view,points:m.item.rows.slice(-8),step:false}:null;
   const old=eventView?structuredChart(m.item,eventView):m.paired?structuredChart(m.item,m.view):one('.phase15-detail .phase15-chart',card);
   if(m.paired){info.append(make('p',m.note),make('p',m.source));if(m.kind==='range')empty.hidden=false;}
   if(old){empty.textContent='';empty.append(old);if(eventView)empty.append(make('small','최근 정책 결정 관측 · 선택 기간 변화 아님'));}
  }
 }
 if((refs.length||flowIssue)&&!(id==='margin_debt'&&publicRef)){
  const reference=make('div','');reference.className='il-flow-reference';
  reference.append(make('small','기존 공개 참고 · 동일 트래커 원행 미대조'));
  for(const r of refs){
   const line=make('p','');line.append(make('strong',(moneySpec(r.unit,m.kind==='flow',{id,value:r.value})?moneyLabel(r.value,moneySpec(r.unit,m.kind==='flow',{id,value:r.value})):r.value.toLocaleString('ko-KR',{maximumFractionDigits:3})+' '+r.unit)),document.createTextNode(r.label+' · '+r.kind+' · '+r.basis+' · '));
   const a=make('a',r.source);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';line.append(a,document.createTextNode(' · '+r.note));reference.append(line);
  }
  if(flowIssue)reference.append(make('p',flowIssue));
  info.before(reference);
 }
 if(available){
  c.brief=make('div','');
  const detail=make('details','');detail.dataset.detailKey='source-panel';
  detail.open=card.dataset.sourceOpen==='true';
  detail.append(make('summary',m.reference?'기존 지표와 비교 · 갱신 기록·원자료':'지표 해석·갱신 기록·원자료'));
  if(m.reference)detail.append(make('p','아래는 기존 지표의 판본입니다. 위 참고 그래프와 관측일 및 출처가 다를 수 있습니다.'));
  detail.append(card);
  info.append(c.brief,detail);
 }else {
  if(sparseLong&&publicRef){const detail=make('details','');detail.append(make('summary','확인된 종가 표본'),referenceBlock(publicRef,false,id));info.append(detail);}
  info.append(card);
 }
 info.id='il-info-'+id;info.hidden=!expanded.has(id);
 more.setAttribute('aria-controls',info.id);more.setAttribute('aria-label',name+' 상세 정보');
 const toggle=()=>{more.setAttribute('aria-expanded',String(!info.hidden));more.firstChild.nodeValue=info.hidden?'상세':'접기'};
 toggle();
 more.onclick=()=>{
  info.hidden=!info.hidden;toggle();if(info.hidden)expanded.delete(id);else expanded.add(id);
  if(!info.hidden){update(c);if(info.getBoundingClientRect().top>window.innerHeight-130)jump(panel);}
 };
 const fit=()=>{
  const big=zoomed.has(id);
  panel.classList.toggle('il-zoom',big);zoom.setAttribute('aria-expanded',String(big));
  zoom.setAttribute('aria-label',name+' 그래프 '+(big?'축소':'확대'));
  zoom.children[0].toggleAttribute('hidden',big);zoom.children[1].toggleAttribute('hidden',!big);
 };
 fit();
 zoom.onclick=()=>{if(zoomed.has(id))zoomed.delete(id);else zoomed.add(id);fit();draw(c);jump(panel)};
 if(available)attachProbe(c);
 return c;
}
function menu(){
 const dialog=one('#il-quick'),open=one('.il-menu'),links=one('.il-links');
 open.onclick=()=>{dialog.showModal();open.setAttribute('aria-expanded','true');dialog.scrollTop=0};
 dialog.onclose=()=>open.setAttribute('aria-expanded','false');
 dialog.onclick=e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top)dialog.close()};
 one('.il-close').onclick=()=>dialog.close();links.replaceChildren();
 function link(label,node,detail){
  const b=make('button',label);b.type='button';
  if(detail)b.append(make('span',detail));
  b.onclick=()=>{dialog.close();mobileJump(node);if(node.tagName==='DETAILS')node.open=true;jump(node)};
  links.append(b);
 }
 for(const {key,title} of TRACKER_LAYOUT){const node=document.getElementById('tracker-'+key);if(node)link(title,node);}
 const extra=document.getElementById('tracker-aux');if(extra)link('보조 지표 및 자료 관리',extra);
}
export function mountOverview(root,items,p,chunks,rows,context){
 const original=[...root.querySelectorAll('[data-indicator-id]')];
 const template=document.getElementById('il-sample');
 if(!template?.content)return; // keep the full original details in non-template renderers
 observer?.disconnect();resizeSet.clear();
 if(period!==p)selected=null;period=p;
 chartRows=original.map(card=>{
  const item=items.get(card.dataset.indicatorId),model=MAJOR_INDEX_IDS.includes(item.id)?majorIndexModel(item,p,chunks,rows,context?.phaseOne):overviewModel(item,p,chunks,rows,context?.phaseOne);
  model.history=overviewModel(item,item.id==='vix'||item.id==='cnn_fear_greed'||item.id==='fear_greed'?'6m':'3y',chunks,rows,context?.phaseOne);
  model.publicLong=dashboardReference(item,'3y');
  if(item.id==='nasdaq100_growth_margin'){const p=chunks.find(c=>c?.key==='ndx-members'&&c.proof==='exact-receipt')?.packet;const saved=rows.find(r=>r.id===item.id&&Array.isArray(r.pair));model.ndxMembers=saved?.pair||p?.rows?.map(([q,growth,margin])=>({date:q.slice(0,4)+'-'+['03-31','06-30','09-30','12-31'][Number(q.at(-1))-1],quarter:q,value:{growth,margin}}))||[];}
  if(item.id==='gpu_price'){const base=chunks.find(c=>c?.key==='gpu-month'&&c.proof==='exact-receipt')?.months||[];model.gpuMonthly=gpuMonths(base,rows.filter(r=>r.id===item.id&&r.gpu).map(r=>r.gpu));}
  if(item.id==='sp500_forward_pe'){const base=chunks.find(c=>c?.key==='fsr-pe'&&c.proof==='exact-receipt')?.edition;model.longRows=reportRows([base,...rows.filter(r=>r.id===item.id&&r.fsr).map(r=>r.fsr)])?.rows;}
  const flow=flowOverviewDetails(item,chunks,rows,context?.facts||[]);model.flowReferences=flow.references;model.flowReferenceIssue=flow.issue;
  return build(card,model);
 });
 const rank=c=>(c.model.paired||c.model.points.length>=2?0:c.model.view.latest?100:200)+(priority.includes(c.model.item.id)?priority.indexOf(c.model.item.id):50);
 chartRows.sort((a,b)=>rank(a)-rank(b));
 root.replaceChildren(...chartRows.map(c=>c.panel));
 axis=[...new Set(chartRows.flatMap(c=>(c.model.paired?c.model.view.points:c.model.points).map(r=>r.date)))].sort();
 if(!axis.includes(selected))selected=null;
 const [back,,next,clear]=one('.il-reading').children;
 back.onclick=()=>changeDate(axis[axis.indexOf(selected)-1]);next.onclick=()=>changeDate(axis[axis.indexOf(selected)+1]);clear.onclick=()=>changeDate(null);
 observer=new ResizeObserver(entries=>{for(const e of entries){const c=resizeSet.get(e.target);if(c)draw(c)}});
 for(const c of chartRows)if(c.available){resizeSet.set(c.svg,c);observer.observe(c.svg)}
 changeDate(selected);
 mountMobile(root,chartRows,p,rows,context,()=>{if(selected)changeDate(null)});installChartLabels(document.getElementById('il-markets-b198'));menu();
}
