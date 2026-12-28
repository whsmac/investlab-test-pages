import {reportTimelines} from '../market/phase15-report-timelines.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const fmt=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:3});
const ms=date=>Date.parse(date+'T00:00:00Z');
// Plot recorded points/ranges only; never draw a connecting curve through
// unobserved periods, and never turn the announcement date into an observed price.
function chart(t){
 const ns='http://www.w3.org/2000/svg',W=480,H=180,L=56,R=24,T=18,B=30;
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
 svg.setAttribute('role','img');svg.setAttribute('aria-label',t.label+' '+t.unit+' '+(t.axis==='report-edition'?'발표판 이력':'원천 기준일 개별 기록')+' · 점만 표시');
 const add=(tag,attrs,txt)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;svg.append(n);return n;};
 const values=t.points.flatMap(p=>p.values),low=Math.min(...values),high=Math.max(...values),pad=(high-low)*.1||Math.max(Math.abs(high)*.05,.1);
 const min=low-pad,max=high+pad,first=ms(t.points[0].date),last=ms(t.points.at(-1).date);
 const x=d=>L+(ms(d)-first)/(last-first)*(W-L-R),y=v=>T+(max-v)/(max-min)*(H-T-B);
 for(let i=0;i<3;i++){const v=max-i*(max-min)/2,yy=y(v);add('line',{x1:L,x2:W-R,y1:yy,y2:yy,stroke:'#34415b'});add('text',{x:L-5,y:yy+4,'text-anchor':'end',fill:'#b4c1d6','font-size':10},fmt(v));}
 const color=t.forecast?'#e9b96e':'#58d6c3';
 for(const p of t.points){
  const xx=x(p.date),a=p.values[0],b=p.values.at(-1);
  if(p.values.length===2)add('line',{x1:xx,x2:xx,y1:y(a),y2:y(b),stroke:color,'stroke-width':5,'stroke-dasharray':t.forecast?'4 2':'none'});
  for(const v of new Set(p.values))add('circle',{cx:xx,cy:y(v),r:3,fill:color});
 }
 add('text',{x:L,y:H-9,fill:'#b4c1d6','font-size':10},t.points[0].date);
 add('text',{x:W-R,y:H-9,fill:'#b4c1d6','font-size':10,'text-anchor':'end'},t.points.at(-1).date);
 return svg;
}
export function renderReportTimelines(target,facts,{expanded=new Set()}={}){
 const timelines=reportTimelines(facts).filter(t=>t.points.length>=2||t.conflicts.length);
 if(!timelines.length)return;
 const details=el('details','phase15-detail');details.dataset.detailKey='daily-timelines';details.open=expanded.has('daily-timelines');details.append(el('summary','','동일 정의 개별 보도·전망판 이력'),el('p','muted','개별 기록만 표시 · 발표판 날짜는 실제 관측일이 아님 · 연속 원표 및 기간 수익률과 별도'));
 for(const t of timelines){
  const part=el('div');part.append(el('h4','',[t.label,t.target,t.source,t.unit].filter(Boolean).join(' · ')),el('p','muted',(t.forecast?'전망/추정':'보고/추정')+' · '+(t.axis==='report-edition'?t.dateKind+' 기준 발표판 이력':'원천 기준일 개별 기록')+' · '+t.points.length+'개 비교 가능 기록'+(t.points.length>=2?' · '+t.points[0].date+' ~ '+t.points.at(-1).date:'')));
  if(t.conflicts.length)part.append(el('p','warning','동일 날짜 충돌로 그래프 제외: '+t.conflicts.join(', ')));
  if(t.points.length>=2)part.append(chart(t));
  for(const p of t.points){
   const line=el('p','muted',p.date+' · '+p.values.map(fmt).join(' ~ ')+' '+t.unit);
   for(const e of p.evidence){const a=el('a','muted',' · 원문');a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';line.append(a);if(e.asOf&&e.sourceDate)line.append(el('span','',' · '+e.dateKind+' '+e.sourceDate));if(e.note)line.append(el('span','',' · '+e.note));}
   part.append(line);
  }
  details.append(part);
 }
 target.append(details);
}
