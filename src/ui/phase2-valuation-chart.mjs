import {calendarRangeRows,mountEventRange} from './phase2-event-range-chart.mjs';
import {valuationAt,valuationSigns,valuationRange,historyPreset,valuationChartData,compareValuationPaths} from '../analysis/phase2-valuation-bridge.mjs';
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
export function mountValuationChart(parent,original,strategies,labels,onRange){
 const root=make(parent,'section');root.id='spTimeline';
 make(root,'h4','과거 평가 이력과 가상 시나리오');
 const choose=(id,title,options)=>{
  const field=make(make(root,'label',title),'select');field.id=id;
  for(const [k,v] of Object.entries(options))make(field,'option',v).value=k;
  return field;
 };
 const past=choose('spChartPast','과거 조회 ',{1:'1년',2:'2년',all:'전체',manual:'직접 선택'});
 const from=choose('spChartFrom','비교 시작 평가일 ',Object.fromEntries(original.observations.slice(0,-1).map(x=>[x.date,x.date])));
 from.disabled=from.options.length===1;
 const schedule=original.rows[0].path;
 const until=choose('spChartUntil','전망 표시 ',Object.fromEntries(schedule.map(x=>[x.month,
  (x.month%12===0?x.month/12+'년':x.month+'개월')+' · '+x.date])));
 until.value=String(schedule.at(-1).month);
 const strategy=choose('spChartStrategy','전략 ',strategies);
 const mode=choose('spChartMode','표시 기준 ',{value:'평가액',change:'순입출금 제외 누적 변화액'});
 const scenario=choose('spChartMarket','시장 가정 ',{all:'세 가정 함께 보기',...labels});
 const reference=choose('spChartReference','비교할 전략 ',strategies);
 make(root,'p','시장 가정 하나를 고르면 같은 가정에서 두 전략을 비교합니다.');
 const body=make(root,'div');body.setAttribute('aria-live','polite');
 function draw(){
  body.replaceChildren();
  let bridge;
  try{
   if(past.value==='all')from.value=original.observations[0].date;
   else if(past.value!=='manual'){
    const preset=historyPreset(original,Number(past.value));
    from.value=preset.start;
    if(!preset.available)make(body,'p','선택 기간 안에 두 평가점이 없어 가장 최근 구간을 표시합니다.');
    else if(preset.start!==preset.boundary)make(body,'p',preset.boundary+'부터 조회 · 첫 평가일 '+preset.start);
   }
   bridge=valuationRange(original,from.value,Number(until.value));
   make(body,'p','전망은 연결된 '+schedule.at(-1).month+'개월 경로에서 '+bridge.target+'까지 표시합니다. 조회기간 변경으로 전략을 다시 계산하지 않습니다.');
  }catch(e){onRange(null);make(body,'p',e.message);return;}
  onRange(bridge);
  mountCheckpoint(body,bridge,strategies,labels,scenario.value);
  const split=make(body,'details');split.id='spChartFlows';
  make(split,'summary',bridge.start+' ~ '+bridge.end+' · 순입출금 '+fmt(bridge.net)+'원 · 투자 변화 '+fmt(bridge.past)+'원');
  make(split,'p','시작 평가액 '+fmt(bridge.opening)+'원 · 평가액 증감 '+fmt(bridge.closing-bridge.opening)+'원 · 기준일 평가액 '+fmt(bridge.closing)+'원');
  make(split,'p','순입금 구간 합계 '+fmt(bridge.increases)+'원 · 순출금 구간 합계 '+fmt(bridge.decreases)+'원 · 각 구간의 순액이므로 실제 총입금·총출금과 다를 수 있습니다.');
  make(split,'p','시작 평가일에 이미 반영된 입출금은 제외합니다. 선택 구간은 차트와 비교표에 적용되며 기준일 이후 전략과 가상 시작액은 유지됩니다.');
  const offsets=make(split,'details');offsets.id='spFlowDirections';
  const counts={opposite:0,'flow-only':0,cancelled:0};
  const keys={opposite:'방향 반대','flow-only':'순입출금만큼 변화',cancelled:'평가액 변동 없음'};
  for(const x of bridge.offsets)counts[x.kind]++;
  make(offsets,'summary','선택 구간 '+(bridge.observations.length-1)+'개 · 방향 반대 '+counts.opposite+'개 · 순입출금만큼 변화 '+counts['flow-only']+'개 · 평가액 변동 없음(상쇄) '+counts.cancelled+'개');
  make(offsets,'p','평가액 증감과 순입출금 제외 변화의 방향이 다르거나 한쪽만 0인 구간입니다. 입출금 시각은 알 수 없어 수익률은 계산하지 않습니다.');
  const more=make(offsets,'button','다음 20개 보기');more.type='button';
  let index=0;
  function page(){
   more.remove();
   for(const row of bridge.offsets.slice(index,index+20)){
    make(offsets,'p',row.from+' → '+row.to+' · '+keys[row.kind]+' · 평가액 증감 '+fmt(row.change)+'원 · 순입출금 '+fmt(row.flow)+'원 · 투자 변화 '+fmt(row.investment)+'원');
   }
   index+=20;
   if(index<bridge.offsets.length)offsets.append(more);
  }
  more.onclick=page;page();
  const paired=scenario.value!=='all';
  reference.parentElement.hidden=!paired;
  for(const opt of reference.options)opt.disabled=opt.value===strategy.value;
  if(strategy.value===reference.value)reference.value=Object.keys(strategies).find(k=>k!==strategy.value);
  const {history,paths,deltas,intervals,recovery}=paired?
   compareValuationPaths(bridge,strategy.value,reference.value,scenario.value,mode.value):
   valuationChartData(bridge,strategy.value,mode.value);
  const parts=make(body,'details');parts.id='spChartParts';
  make(parts,'summary','평가액 증감 구성 · 입출금과 투자 변화 분리');
  make(parts,'p','선택 시작일 이후 순입출금 '+fmt(bridge.net)+'원 · 과거 투자 변화 '+fmt(bridge.past)+'원 · 기준일 이후 외부 입출금 없음 가정');
  make(parts,'p','가상 비용 누계는 가상 손익에 이미 반영됩니다. 투자 변화 합계는 과거 투자 변화와 가상 손익을 더한 금액입니다.');
  make(parts,'p','선택 시작일 대비 평가액 증감과 투자 변화의 부호를 기준일과 선택한 전망 시점에서 비교합니다. 구간 안의 전환일은 추정하지 않습니다.');
  const cases=paired?[[strategy.value,scenario.value],[reference.value,scenario.value]]:
   Object.keys(styles).map(k=>[strategy.value,k]);
  for(const [id,market] of cases){
   make(parts,'h5',strategies[id]+' · '+labels[market]);
   const {different,turns,rows}=valuationSigns(bridge,id,market);
   const summary=make(parts,'div');
   summary.dataset.valuationSigns=id+'-'+market;
   make(summary,'p','평가액과 투자 변화의 부호가 다른 시점 '+different.length+'개');
   for(const x of different)make(summary,'p',x.date+' · 평가액 증감 '+fmt(x.change)+'원 · 투자 변화 '+fmt(x.investment)+'원');
   for(const x of turns)make(summary,'p',x.date+' · 누적 투자 변화가 '+(x.negative?'음수로 전환':'0원 이상으로 회복'));
   if(Math.abs(rows[0].offset)>1e-8)make(parts,'p','기준일과 가상 시작액 차이 '+rows[0].offset.toLocaleString('ko-KR',{maximumFractionDigits:8})+'원 · 투자 변화 제외');
   for(const x of rows){
    make(parts,'p',x.date+' · 평가액 '+fmt(x.value)+'원 · 시작 대비 증감 '+fmt(x.change)+'원 · 투자 변화 합계 '+fmt(x.investment)+'원 · 가상 손익 '+fmt(x.future)+'원 · 가상 비용 누계 '+(x.cost===null?'미입력':fmt(x.cost)+'원'));
   }
  }
  const unit=mode.value==='value'?'평가액':'순입출금 제외 누적 변화액';
  const title=(paired?labels[scenario.value]+' · '+strategies[strategy.value]+' 대 '+strategies[reference.value]:strategies[strategy.value])+' · '+unit+'(원)';
  make(body,'p',title+' · 실선은 입력 이력, 세로선 이후 점선은 가상 경로입니다. 선 사이의 일별 가격은 확인되지 않았습니다.');
  const data=[...history,...paths.flatMap(p=>p.points)];
  const low=Math.min(...data.map(p=>p.value)),high=Math.max(...data.map(p=>p.value));
  const margin=high===low?Math.max(1,Math.abs(high)*0.05):(high-low)*0.08;
  const min=low-margin,max=high+margin;
  const display=make(body,'div');display.id='spChartDisplay';
  const sparse=Date.parse(bridge.target)-Date.parse(bridge.start)>=12000*86400000;
  const rows=sparse?[...new Set(data.map(p=>p.date))].sort().map(date=>({date})):calendarRangeRows(bridge.start,bridge.target);
  mountEventRange(display,rows,[],{},{
   coordinateLabel:sparse?'평가·가상 시점':'달력 일수',
   description:'그래프 표시만 바뀝니다. 시작 평가일, 순입출금, 투자 변화 및 전략 비교표는 유지됩니다.',
   renderChart(surface,visible){
    surface.replaceChildren();
    const first=visible[0].date,last=visible.at(-1).date;
    if(!data.some(p=>p.date>=first&&p.date<=last)){surface.textContent='표시 구간에 입력 평가액이나 가상 시점이 없습니다.';return;}
    make(surface,'p',last<=bridge.end?'입력 평가 이력':first>bridge.end?'가상 시나리오':'입력 이력과 가상 시나리오');
     const start=Date.parse(first),span=Date.parse(last)-start;
     const inside=date=>first<=date&&date<=last;
     const x=d=>span===0?370:100+540*(Date.parse(d)-start)/span,y=v=>215-190*(v-min)/(max-min);
     const scroll=make(surface,'div');scroll.className='wave-scroll';
     const svg=vector(scroll,'svg',{width:660,height:260,viewBox:'0 0 660 260',role:'img','aria-label':title+' · 표시 '+first+' ~ '+last+' · '+bridge.start+' ~ '+bridge.end+' 입력, '+bridge.target+'까지 가상'});
     for(let i=0;i<=4;i++){
      const v=min+(max-min)*i/4;
      vector(svg,'line',{x1:100,x2:640,y1:y(v),y2:y(v),stroke:'#52627a','stroke-opacity':0.55});
      vector(svg,'text',{x:92,y:y(v)+5,'text-anchor':'end',fill:'currentColor','font-size':14},axis(v));
     }
     if(min<0&&max>0)vector(svg,'line',{x1:100,x2:640,y1:y(0),y2:y(0),stroke:'currentColor',opacity:0.6});
     if(inside(bridge.end)){
      const cut=x(bridge.end);
      vector(svg,'line',{x1:cut,x2:cut,y1:23,y2:218,stroke:'currentColor','data-valuation-anchor':bridge.end});
      vector(svg,'text',{x:Math.min(586,Math.max(116,cut)),y:16,fill:'currentColor','text-anchor':'middle','font-size':14},bridge.end);
     }
     vector(svg,'text',{x:100,y:242,fill:'currentColor','font-size':14},first);
     if(last!==first)vector(svg,'text',{x:640,y:242,fill:'currentColor','text-anchor':'end','font-size':14},last);
     function line(source,color,dash,label){
      const points=source.filter(p=>inside(p.date));
      if(points.length>1)vector(svg,'polyline',{points:points.map(p=>x(p.date)+','+y(p.value)).join(' '),fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':dash});
      for(const p of points.length>60?[points[0],points.at(-1)]:points){
       const dot=vector(svg,'circle',{cx:x(p.date),cy:y(p.value),r:3,fill:color});
       vector(dot,'title',{},label+' · '+p.date+' · '+fmt(p.value)+'원');
      }
     }
     line(history,'#8fcfff','none','과거');
     for(const [i,path] of paths.entries()){
      const [color,dash]=paired?[styles.optimistic,styles.base][i]:styles[path.scenario];
      line(path.points,color,dash,paired?strategies[path.strategy]:labels[path.scenario]);
     }
   }
  });
  make(body,'p','입력 시작 '+fmt(history[0].value)+'원 → 기준일 '+fmt(history.at(-1).value)+'원');
  for(const [i,path] of paths.entries()){
   const {points}=path;
   const name=paired?strategies[path.strategy]:labels[path.scenario];
   const [color,dash]=paired?[styles.optimistic,styles.base][i]:styles[path.scenario];
   const p=make(body,'p');
   const key=vector(p,'svg',{width:36,height:16,'aria-hidden':true});
   vector(key,'line',{x1:0,x2:35,y1:9,y2:9,stroke:color,'stroke-width':3,'stroke-dasharray':dash});
   make(p,'strong',' '+name+' · ');
   p.append(points.slice(1).map(q=>q.date+' '+fmt(q.value)+'원').join(' → '));
  }
  if(paired){
   const output=make(body,'div');output.id='spChartDeltas';
   make(output,'strong',strategies[strategy.value]+' − '+strategies[reference.value]+' · 가상 평가 차액');
   if(recovery){
    const panel=make(output,'section');
    panel.id='spLossRecovery';
    make(panel,'strong','입출금 제외 누적 손실 회복 비교');
    make(panel,'p','기준일 손실 '+fmt(-bridge.past)+'원 · 가상 손익을 더해 0원 이상이 된 첫 전망 시점과 이후 관측 결과입니다.');
    for(const x of recovery){
     const status=!x.first?'전망 기간 내 회복 미관측':
      !x.laterCount?'종료 시점 첫 회복 · 이후 관측 없음':
      !x.atEnd?'회복 후 종료 시점 손실':
      x.relapsed?'다시 손실 후 종료 시점 재회복':'이후 관측 시점 모두 0원 이상';
     make(panel,'p',strategies[x.strategy]+' · '+(x.first?x.first+' · ':'')+status);
    }
   }
   for(const [i,x] of deltas.slice(1).entries()){
    const delta=Math.abs(x.delta)<1e-7?0:x.delta;
    const part=intervals[i];
    const amount=v=>Math.abs(v)<1e-7?'0원':Math.abs(v)<.005?v.toLocaleString('ko-KR',{maximumFractionDigits:8,signDisplay:'always'})+'원':(v>0?'+':'')+fmt(v)+'원';
    make(output,'p',x.date+' · '+amount(delta)+' · 직전 대비 차액 변화 '+amount(part.step)+' · 격차 '+({stable:'유지',wider:'확대',narrower:'축소'})[part.width]+(part.switched?' · 우열 역전':''));
    const cost=v=>v===null?'미입력':amount(v);
    if(i===0)make(output,'p','초기 배분 비용 차이 '+cost(part.initialCostDelta));
    make(output,'p','구간 추가 비용 차이 '+cost(part.periodCostDelta)+' · 누적 비용 차이 '+cost(part.costDelta));
   }
   make(output,'p','격차는 차액의 절댓값입니다. 첫 구간은 공통 시작액과 비교합니다. 초기 배분 비용은 누계에만 포함하고 구간 추가 비용에서 뺐습니다. 양수이면 앞 전략의 비용이 더 큽니다. 비용 차이는 평가액에 이미 반영됐으며 전략 간 차액에는 보유 구성의 영향도 포함됩니다.');
   make(output,'p','두 전략의 과거 평가 이력과 순입출금이 같아 표시 기준을 바꿔도 차액은 같습니다.');
  }
  if(mode.value==='change')make(body,'p','첫 평가일을 0원으로 두고 평가액 변화에서 순외부입출금을 뺍니다. 기준일 이후에는 가상 손익만 더합니다. 실제 수익률은 산출하지 않습니다.');
 }
 from.onchange=()=>{past.value='manual';draw();};
 past.onchange=until.onchange=strategy.onchange=mode.onchange=scenario.onchange=reference.onchange=draw;
 draw();
}

function mountCheckpoint(parent,view,strategies,labels,market){
 const panel=make(parent,'details');panel.id='spCheckpoint';
 make(panel,'summary','날짜별 입출금과 여섯 전략의 손익 비교');
 const select=make(make(panel,'label','평가일 '),'select');select.id='spCheckpointDate';
 for(const o of view.observations)make(select,'option','입력 '+o.date).value=o.date;
 for(const p of view.rows[0].path)make(select,'option','가상 '+p.date).value=p.date;
 select.value=view.end;
 const field=make(panel,'label','시장 가정 '),choice=make(field,'select');choice.id='spCheckpointMarket';
 for(const [id,label] of Object.entries(labels))make(choice,'option',label).value=id;
 choice.value=market==='all'?'base':market;
 const out=make(panel,'div');out.setAttribute('aria-live','polite');
 function show(){
  out.replaceChildren();
  const r=valuationAt(view,select.value,choice.value);
  field.hidden=r.kind==='history';
  if(field.hidden){
   make(out,'p','입력 평가액 '+fmt(r.value)+'원');
   make(out,'p',r.interval===null?'조회 시작점 · 직전 구간 제외':'직전 평가 이후 순입출금 '+fmt(r.flow)+'원 · 투자 변화 '+fmt(r.interval)+'원');
   make(out,'p','조회 시작 이후 누적 순입출금 '+fmt(r.net)+'원 · 누적 투자 변화 '+fmt(r.investment)+'원');
   return;
  }
  make(out,'p',labels[r.scenario]+' · 과거 순입출금 '+fmt(r.net)+'원 · 과거 투자 변화 '+fmt(r.past)+'원 · 미래 추가 입출금 없음');
  if(r.strategies[0].offset)make(out,'p','가상 시작액 차이 '+r.strategies[0].offset.toLocaleString('ko-KR',{maximumFractionDigits:8})+'원은 투자 변화에서 제외했습니다.');
  for(const x of r.strategies){
   const card=make(out,'article');card.dataset.checkpointStrategy=x.strategy;
   make(card,'strong',strategies[x.strategy]+' · 가상 평가액 '+fmt(x.value)+'원');
   make(card,'p','가상 손익 '+fmt(x.future)+'원 · 장기보유 대비 '+fmt(x.vsHold)+'원');
   make(card,'p','과거 투자 변화와 가상 손익 합계 '+fmt(x.investment)+'원');
  }
 }
 select.onchange=choice.onchange=show;show();
}
