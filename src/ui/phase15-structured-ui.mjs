import {structuredSegments} from '../market/phase15-structured.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const delta=x=>x?(x.value>0?'+':'')+num(x.value)+' '+x.unit:'—';
export function structuredValue(item,row){
 if(!row)return '—';
 const v=row.value;
 return item.kind==='range'?num(v.lower)+' ~ '+num(v.upper)+' %':(row.quarter?'매출 전년비 ':'성장 ')+num(v.growth)+(row.quarter?'% · 순이익률 ':'% · 이익률 ')+num(v.margin)+'%';
}
export function structuredChange(item,view){
 const c=view.changes;if(!c)return '—';
 return item.kind==='range'?'하한 '+delta(c.lower)+' · 상한 '+delta(c.upper):'성장 '+delta(c.growth)+' · 이익률 '+delta(c.margin);
}
export function structuredChart(item,view){
 const wrap=el('div','phase15-chart'),actual=view.points||[],forecast=view.forecastPoints||[],points=[...actual,...forecast];
 if(!points.length){wrap.append(el('p','muted',item.kind==='range'?'확인된 상·하한 관측 자료 없음':'실적·전망 원천 자료 확인 대기'));return wrap;}
 const range=item.kind==='range',keys=range?['lower','upper']:['growth','margin'],colors=['#6dc8ff','#fac47d'],names=range?['하한','상한']:view.latest?.quarter?['매출 전년비','순이익률']:['성장률','이익률'];
 const ns='http://www.w3.org/2000/svg',W=400,H=190,L=68,R=16,T=18,B=32;
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',item.label+' · '+names.join(' 및 ')+' · '+(view.latest?.quarter?'구성사 공시 실적':range?'관측 사건':'실적 및 전망 구분'));
 const add=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 const vals=points.flatMap(r=>keys.map(k=>r.value[k])),low=Math.min(...vals),high=Math.max(...vals),pad=(high-low)*.14||Math.max(Math.abs(low)*.07,.1),min=low-pad,max=high+pad;
 const time=d=>Date.parse(d+'T00:00:00Z'),dates=points.map(r=>r.date).sort(),a=time(dates[0]),b=time(dates.at(-1));
 const x=d=>b===a?(L+W-R)/2:L+(time(d)-a)/(b-a)*(W-L-R),y=v=>T+(max-v)/(max-min)*(H-T-B);
 if(forecast.length){const start=x(forecast[0].date);add('rect',{x:Math.max(L,start-6),y:T,width:Math.max(6,W-R-Math.max(L,start-6)),height:H-T-B,fill:'#45455f',opacity:.35});}
 for(let i=0;i<4;i++){const v=max-i*(max-min)/3,yy=y(v);add('line',{x1:L,x2:W-R,y1:yy,y2:yy,stroke:'#34415b'});add('text',{x:L-4,y:yy+4,'text-anchor':'end',fill:'#b4c1d6','font-size':10},num(v)+'%');}
 if(range){
  // Only explicit effective coverage enables an observed step path. Partial announcement samples remain unconnected.
  for(const p of actual)add('line',{x1:x(p.date),x2:x(p.date),y1:y(p.value.lower),y2:y(p.value.upper),stroke:'#d4e3ed',opacity:.55,'stroke-width':3});
  if(view.step)for(const [i,k] of keys.entries()){
   let d='';for(const [index,p] of actual.entries())d+=index?' H '+x(p.date)+' V '+y(p.value[k]):'M '+x(p.date)+' '+y(p.value[k]);
   add('path',{d,fill:'none',stroke:colors[i],'stroke-width':2});
  }
 }else{
  // Solid actual and dotted forecast never become a single continuous line.
  for(const [set,dashed] of [[actual,false],[forecast,true]])for(const segment of structuredSegments(set,{quarterly:true}))if(segment.length>=2)for(const [i,k] of keys.entries())add('polyline',{points:segment.map(p=>x(p.date)+','+y(p.value[k])).join(' '),fill:'none',stroke:colors[i],'stroke-width':2,...(dashed?{'stroke-dasharray':'5 4'}:{})});
 }
 for(const p of points)for(const [i,k] of keys.entries())add('circle',{cx:x(p.date),cy:y(p.value[k]),r:3,fill:p.forecast?'#111b2e':colors[i],stroke:colors[i],'stroke-width':1.5});
 add('text',{x:L,y:H-8,fill:'#b4c1d6','font-size':10},dates[0]);if(dates.length>1&&dates[0]!==dates.at(-1))add('text',{x:W-R,y:H-8,fill:'#b4c1d6','font-size':10,'text-anchor':'end'},dates.at(-1));
 const legend=el('p','muted',names[0]+' (파랑) · '+names[1]+' (노랑)'+(view.latest?.quarter?' · 공시 기준':range?(view.step?' · 확인된 효력범위':' · 선별 관측점, 연결 없음'):' · 실선 실적 / 점선·음영 전망'));
 wrap.append(legend,svg);
 const list=el('ul','phase15-members');
 for(const p of points){const li=el('li','',p.date+' · '+structuredValue(item,p)+(p.forecast?' · 전망 (관측 '+p.asOf+')':' · '+(range?(p.upperUrl?'일별 관측':'발표/효력 관측'):'실적'))+(p.estimated?' · 추정':'')+(p.effectiveDate?' · 효력 '+p.effectiveDate:'')+(p.basis?' · '+p.basis:''));
  if(p.sourceUrl){const a=el('a','muted',' · '+(p.source||'출처'));a.href=p.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';li.append(a);}
  if(p.upperUrl){const a=el('a','muted',' · 상한 원문');a.href=p.upperUrl;a.target='_blank';a.rel='noopener noreferrer';li.append(a);}
  if(p.version)li.append(el('span','muted',' · 판본 '+p.version));list.append(li);
 }
 const detail=el('details');detail.append(el('summary','','관측점·판본·출처'),list);wrap.append(detail);
 return wrap;
}
