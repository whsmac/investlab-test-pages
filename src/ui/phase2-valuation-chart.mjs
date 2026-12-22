import {valuationChartData} from '../analysis/phase2-valuation-bridge.mjs';
const styles={optimistic:['#4bd5a5','9 4'],base:['#ffcc67','4 3'],pessimistic:['#ff899f','2 4']};
const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
const axis=n=>new Intl.NumberFormat('ko-KR',{notation:'compact',maximumFractionDigits:1}).format(n);
function make(p,tag,text=''){
 const n=document.createElement(tag);n.textContent=text;p.append(n);return n;
}
function vector(p,tag,props,text=''){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(props))n.setAttribute(k,v);
 n.textContent=text;p.append(n);return n;
}
export function mountValuationChart(parent,bridge,strategies,labels){
 const root=make(parent,'section');root.id='spTimeline';
 make(root,'h4','과거 평가 이력과 가상 시나리오');
 const choose=(id,title,options)=>{
  const field=make(make(root,'label',title),'select');field.id=id;
  for(const [k,v] of Object.entries(options))make(field,'option',v).value=k;
  return field;
 };
 const strategy=choose('spChartStrategy','전략 ',strategies);
 const mode=choose('spChartMode','표시 기준 ',{value:'평가액',change:'순입출금 제외 누적 변화액'});
 const body=make(root,'div');body.setAttribute('aria-live','polite');
 function draw(){
  body.replaceChildren();
  const {history,paths}=valuationChartData(bridge,strategy.value,mode.value);
  const unit=mode.value==='value'?'평가액':'순입출금 제외 누적 변화액';
  const title=strategies[strategy.value]+' · '+unit+'(원)';
  make(body,'p',title+' · 실선은 입력 이력, 세로선 이후 점선은 가상 경로입니다. 선 사이의 일별 가격은 확인되지 않았습니다.');
  const data=[...history,...paths.flatMap(p=>p.points)];
  const low=Math.min(...data.map(p=>p.value)),high=Math.max(...data.map(p=>p.value));
  const margin=high===low?Math.max(1,Math.abs(high)*0.05):(high-low)*0.08;
  const min=low-margin,max=high+margin;
  const start=Date.parse(bridge.start),span=Date.parse(bridge.target)-start;
  const x=d=>100+540*(Date.parse(d)-start)/span,y=v=>215-190*(v-min)/(max-min);
  const scroll=make(body,'div');scroll.className='wave-scroll';
  const svg=vector(scroll,'svg',{width:660,height:260,viewBox:'0 0 660 260',role:'img','aria-label':title+' · '+bridge.start+' ~ '+bridge.end+' 입력, '+bridge.target+'까지 가상'});
  for(let i=0;i<=4;i++){
   const v=min+(max-min)*i/4;
   vector(svg,'line',{x1:100,x2:640,y1:y(v),y2:y(v),stroke:'#52627a','stroke-opacity':0.55});
   vector(svg,'text',{x:92,y:y(v)+5,'text-anchor':'end',fill:'currentColor','font-size':14},axis(v));
  }
  if(min<0&&max>0)vector(svg,'line',{x1:100,x2:640,y1:y(0),y2:y(0),stroke:'currentColor',opacity:0.6});
  const cut=x(bridge.end);
  vector(svg,'line',{x1:cut,x2:cut,y1:23,y2:218,stroke:'currentColor'});
  for(const [d,pos,align] of [[bridge.start,100,'start'],[bridge.end,Math.max(100,Math.min(640,cut)),'middle'],[bridge.target,640,'end']])
   vector(svg,'text',{x:pos,y:d===bridge.end?16:242,fill:'currentColor','text-anchor':align,'font-size':14},d);
  function line(points,color,dash,label){
   vector(svg,'polyline',{points:points.map(p=>x(p.date)+','+y(p.value)).join(' '),fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':dash});
   for(const p of points.length>60?[points[0],points.at(-1)]:points){
    const dot=vector(svg,'circle',{cx:x(p.date),cy:y(p.value),r:3,fill:color});
    vector(dot,'title',{},label+' · '+p.date+' · '+fmt(p.value)+'원');
   }
  }
  line(history,'#8fcfff','none','과거');
  make(body,'p','입력 시작 '+fmt(history[0].value)+'원 → 기준일 '+fmt(history.at(-1).value)+'원');
  for(const {scenario,points} of paths){
   const [color,dash]=styles[scenario];
   line(points,color,dash,labels[scenario]);
   const p=make(body,'p');
   const key=vector(p,'svg',{width:36,height:16,'aria-hidden':true});
   vector(key,'line',{x1:0,x2:35,y1:9,y2:9,stroke:color,'stroke-width':3,'stroke-dasharray':dash});
   make(p,'strong',' '+labels[scenario]+' · ');
   p.append(points.slice(1).map(q=>q.date+' '+fmt(q.value)+'원').join(' → '));
  }
  if(mode.value==='change')make(body,'p','첫 평가일을 0원으로 두고 평가액 변화에서 순외부입출금을 뺍니다. 기준일 이후에는 가상 손익만 더합니다. 실제 수익률은 산출하지 않습니다.');
 }
 strategy.onchange=mode.onchange=draw;
 draw();
}
