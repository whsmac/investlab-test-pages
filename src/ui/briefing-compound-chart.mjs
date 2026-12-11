// A discrete record-date plot. No connected or interpolated values.
const ns='http://www.w3.org/2000/svg',DAY=86400000;
function svg(tag,attrs={},text){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
export function drawCompoundTimeline(root,x,labels){
 if(!x.rows.length)return;
 const wrap=document.createElement('div');wrap.className='kc-timeline-scroll';wrap.tabIndex=0;wrap.setAttribute('aria-label','기록일 점 그래프, 가로 스크롤 가능');
 const plot=svg('svg',{viewBox:'0 0 740 290',class:'kc-timeline',role:'img','aria-label':'분야별 실제 입력 기록일 점 그래프. 위험 연속성이나 실제 발생 시점을 입증하지 않음'});
 const left=145,right=710,top=24,step=31,axis=top+x.domains.length*step;
 const pos=d=>left+(Date.parse(d)-Date.parse(x.start))/(Math.max(1,x.days-1)*DAY)*(right-left);
 for(const i of [...new Set([0,Math.round((x.days-1)/4),Math.round((x.days-1)/2),Math.round((x.days-1)*3/4),x.days-1])]){
  const d=new Date(Date.parse(x.start)+i*DAY).toISOString().slice(0,10),px=pos(d);
  plot.append(svg('line',{x1:px,y1:top-12,x2:px,y2:axis,stroke:'currentColor','stroke-opacity':.18,'stroke-dasharray':'3 4'}),svg('text',{x:px,y:axis+18,'text-anchor':i===0?'start':i===x.days-1?'end':'middle',fill:'currentColor','font-size':12,'data-axis-label':'x'},d));
 }
 x.domains.forEach((d,i)=>{
  const y=top+i*step;plot.append(svg('text',{x:8,y:y+4,fill:'currentColor','font-size':13},labels[d.topic]),svg('line',{x1:left,y1:y,x2:right,y2:y,stroke:'currentColor','stroke-opacity':.12}));
  const groups=new Map();for(const r of x.rows.filter(r=>r.topic===d.topic)){const a=groups.get(r.date)??[];a.push(r);groups.set(r.date,a);}
  for(const [date,rows] of groups){
   const directions=new Set(rows.flatMap(r=>r.labels.map(l=>l.direction)));
   const inc=directions.has('risk_increase'),ease=directions.has('risk_ease'),mixed=directions.has('mixed')||inc&&ease;
   const color=mixed?'#f1c16d':inc?'#f38c8c':ease?'#7bd4ae':'#a9b7cb';
   const g=svg('g',{'data-record-date':date,'data-topic':d.topic});const detail=date+' · '+labels[d.topic]+' · '+rows.length+'개 버전 · '+rows.map(r=>r.title).join(' / ');
   g.append(svg('title',{},detail),svg('circle',{cx:pos(date),cy:y,r:rows.length>1?8:5,fill:color,stroke:'#152134','stroke-width':1}));
   if(rows.length>1)g.append(svg('text',{x:pos(date),y:y+3.5,'text-anchor':'middle',fill:'#152134','font-size':10,'font-weight':700},String(rows.length)));
   plot.append(g);
  }
 });
 wrap.append(plot);root.append(wrap);
 const note=document.createElement('p');note.textContent='점 = 입력 기록일 (위험 증가·완화·혼재·미확인). 한 날짜의 복수 자료는 숫자로 표시합니다. 전체 날짜와 주장 방향은 아래 기록일 목록에서 확인하세요.';root.append(note);
}
