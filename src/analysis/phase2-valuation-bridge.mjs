// Only the past valuation series crosses into the six-strategy comparison.
// Instrument assumptions in the history file are never treated as allocation paths.
import {describeAllocationGoalFit} from './phase2-allocation-strategies.mjs';
import {scenarioTargetDate} from './phase2-long-scenarios.mjs';

const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=0.01;
export function connectValuations(review,allocation,consent){
 if(consent!==true)throw Error('평가자료의 로컬 사용을 확인하세요.');
 if(!allocation)throw Error('먼저 여섯 가지 자산배분 전략 비교를 계산하세요.');
 if(!review||!(review.historyOnly===true?review.historyLink==='declared-history-only':review.historyLink==='declared-date-value-match'))throw Error('평가 이력의 마지막 날짜와 평가액이 가상 시작점과 일치해야 합니다.');
 const h=review.history;
 if(!h?.intervalCount||!Number.isFinite(h.netFlowKrw)||!Number.isFinite(h.investmentChangeKrw))
  throw Error('입출금이 명시된 과거 평가 구간이 하나 이상 필요합니다.');
 if(['ticker','baseDate','months','targetDate'].some(k=>allocation[k]!==review[k])||
  allocation.targetDate!==scenarioTargetDate(allocation.baseDate,allocation.months)||h.lastDate!==allocation.baseDate)
  throw Error('지수·기준일·기간이 같은 전략 비교를 선택하세요.');
 if(!near(allocation.total,h.lastValueKrw)||!near(allocation.total,review.initialKrw)||
    !near(h.initialValueKrw+h.netFlowKrw+h.investmentChangeKrw,h.lastValueKrw))throw Error('전략 시작액과 과거 평가액·입출금 합계를 확인하세요.');
 describeAllocationGoalFit(allocation);
 const rows=allocation.results.flatMap(p=>p.strategies.map(s=>{
  const future=s.finalValue-allocation.total;
  const initialCost=allocation.transactionCostsIncluded?s.initialFee:null;
  let cumulative=initialCost;
  if(allocation.transactionCostsIncluded&&(!Number.isFinite(cumulative)||cumulative<0))throw Error('초기 배분 비용 확인 필요');
  const path=s.rows.map((r,i)=>{
   if(r.month!==(i+1)*review.months/3||!Number.isFinite(r.value)||r.value<0)throw Error('전략 평가 시점 오류');
   if(allocation.transactionCostsIncluded){
    if(!Number.isFinite(r.cumulativeFee)||r.cumulativeFee<cumulative||!Number.isFinite(r.fee)||r.fee<0||
       !near(cumulative+r.fee,r.cumulativeFee))throw Error('구간 비용과 누계 확인 필요');
    cumulative=r.cumulativeFee;
   }
   return {month:r.month,value:r.value,cost:allocation.transactionCostsIncluded?r.cumulativeFee:null,date:valuationDate(review.baseDate,r.month)};
  });
  if(path.length!==3||path.at(-1).month!==review.months||!near(path.at(-1).value,s.finalValue)||
     !near(future,allocation.total*s.finalReturnPct/100))throw Error('전략 평가액 연결 오류');
  if(allocation.transactionCostsIncluded&&!near(cumulative,s.totalFee))throw Error('전체 비용과 누계 확인 필요');
  return {scenario:p.scenario,strategy:s.strategy,initialCost,path,future,final:s.finalValue,
   returnPct:s.finalReturnPct,vsHold:s.differenceVsHold};
 }));
 const observations=h.rows.map(r=>({date:r.date,value:r.valueKrw,flow:r.externalNetFlowKrw,change:r.cumulativeInvestmentChangeKrw}));
 return {observations,simulationStart:allocation.total,start:h.firstDate,end:h.lastDate,opening:h.initialValueKrw,net:h.netFlowKrw,
  past:h.investmentChangeKrw,closing:h.lastValueKrw,target:review.targetDate,
  feePct:allocation.transactionCostsIncluded?allocation.feePct:null,rows,
  pastReturnPct:null,actualOrders:false,sourceVerified:false};
}

function valuationDate(date,months){
 const d=new Date(date+'T00:00:00Z');
 const original=d.getUTCDate();
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
 const last=new Date(d);last.setUTCMonth(last.getUTCMonth()+1,0);
 d.setUTCDate(Math.min(original,last.getUTCDate()));
 return d.toISOString().slice(0,10);
}

// Use the already linked, consent-scoped series. Do not convert changes into
// time-weighted returns or apply a cost again at the historical boundary.
export function valuationChartData(bridge,strategy,mode){
 if(!['value','change'].includes(mode))throw Error('평가 표시 기준 오류');
 const history=bridge.observations.map(x=>({date:x.date,value:mode==='value'?x.value:x.change}));
 const boundary=history.at(-1);
 const paths=bridge.rows.filter(x=>x.strategy===strategy).map(x=>({
  scenario:x.scenario,points:[boundary,...x.path.map(p=>({date:p.date,
   value:mode==='value'?p.value:bridge.past+(p.value-bridge.simulationStart)}))]
 }));
 if(paths.length!==3||history.length<2)throw Error('전략 또는 과거 평가점 부족');
 return {history,paths,mode,actualPerformanceVerified:false};
}

// Keep a single historical series and compare two allocations under one path.
export function compareValuationPaths(bridge,selected,reference,scenario,mode){
 if(selected===reference||!['optimistic','base','pessimistic'].includes(scenario))throw Error('서로 다른 두 전략과 동일한 시장 가정을 선택하세요.');
 const a=valuationChartData(bridge,selected,mode);
 const b=valuationChartData(bridge,reference,mode);
 const boundary=a.history.at(-1);
 const paths=[a,b].map((data,i)=>{
  const rows=data.paths.filter(x=>x.scenario===scenario);
  if(rows.length!==1||rows[0].points.length!==(bridge[visibleStages]??3)+1)throw Error('동일 시나리오 경로 확인');
  return {strategy:i?reference:selected,scenario,points:[boundary,...rows[0].points.slice(1)]};
 });
 // Subtract unrounded evaluation amounts before any display-mode offsets.
 const paired=[selected,reference].map(k=>bridge.rows.find(r=>r.scenario===scenario&&r.strategy===k));
 const raw=paired.map(r=>r.path);
 const deltas=paths[0].points.map((x,i)=>{
  const y=paths[1].points[i];
  if(x.date!==y.date||!Number.isFinite(x.value)||!Number.isFinite(y.value)||
    (i>0&&x.date<=paths[0].points[i-1].date))throw Error('같은 날짜의 평가액을 확인하세요.');
  return {date:x.date,delta:i===0?0:raw[0][i-1].value-raw[1][i-1].value};
 });
 if(deltas.at(-1).date!==bridge.target)throw Error('목표일 확인');
 const intervals=deltas.slice(1).map(({date,delta},i)=>{
  const previous=deltas[i].delta;
  const costs=raw.map(path=>path[i].cost);
  const prior=paired.map(row=>i===0?row.initialCost:row.path[i-1].cost);
  if(bridge.feePct!==null&&costs.some((c,j)=>!Number.isFinite(c)||!Number.isFinite(prior[j])||prior[j]<0||c<prior[j]))
   throw Error('비용 누계 확인 필요');
  const initialCostDelta=i===0&&bridge.feePct!==null?prior[0]-prior[1]:null;
  const periodCostDelta=bridge.feePct===null?null:(costs[0]-prior[0])-(costs[1]-prior[1]);
  const widthChange=Math.abs(delta)-Math.abs(previous);
  return {date,step:delta-previous,initialCostDelta,periodCostDelta,costDelta:bridge.feePct===null?null:costs[0]-costs[1],
   width:Math.abs(widthChange)<1e-7?'stable':widthChange>0?'wider':'narrower',
   switched:Math.min(previous,delta)<-1e-7&&Math.max(previous,delta)>1e-7};
 });
 const recovery=bridge.past < -1e-7 ? paired.map(row=>recoveryAtCheckpoints(bridge,row)) : null;
 return {history:a.history,paths,deltas,intervals,mode,recovery,actualPerformanceVerified:false};
}

// Recompute from original interval flows, never from rounded chart values.
// The first selected valuation already includes the flow leading into it.
export function valuationWindow(bridge,start){
 const index=bridge.observations.findIndex(x=>x.date===start);
 if(index<0||index>=bridge.observations.length-1)throw Error('과거 평가 구간을 선택하세요.');
 const offsets=[];
 let net=0,past=0,increases=0,decreases=0;
 const observations=bridge.observations.slice(index).map((x,i,rows)=>{
  if(!i)return {...x,flow:null,change:0};
  if(!Number.isFinite(x.flow))throw Error('구간 순입출금 미확인');
  net+=x.flow;
  increases+=Math.max(x.flow,0);decreases+=Math.min(x.flow,0);
  const change=x.value-rows[i-1].value,investment=change-x.flow;
  past+=investment;
  // Use the original interval amounts even when a different start is chosen.
  const sign=v=>Math.abs(v)<1e-7?0:Math.sign(v);
  if(sign(change)!==sign(investment)){
   const kind=!sign(investment)?'flow-only':!sign(change)?'cancelled':'opposite';
   offsets.push({from:rows[i-1].date,to:x.date,change,flow:x.flow,investment,kind});
  }
  return {...x,change:past};
 });
 const opening=observations[0].value;
 if(!near(opening+net+past,bridge.closing))throw Error('구간 평가액과 순입출금 확인 필요');
 return {...bridge,observations,start,opening,net,past,increases,decreases,offsets};
}

// Preserve the allowed start mismatch outside of both performance components.
export function valuationBreakdown(bridge,strategy,scenario){
 const row=bridge.rows.find(r=>r.strategy===strategy&&r.scenario===scenario);
 if(!row)throw Error('전략과 시나리오 확인 필요');
 const offset=bridge.simulationStart-bridge.closing;
 return row.path.map(p=>{
  const future=p.value-bridge.simulationStart;
  const investment=bridge.past+future;
  const change=p.value-bridge.opening;
  if(!near(bridge.net+investment+offset,change))throw Error('평가액 증감 구성이 맞지 않습니다.');
  if(bridge.feePct!==null&&(!Number.isFinite(p.cost)||p.cost<0))throw Error('가상 비용 누계 확인 필요');
  return {date:p.date,change,investment,future,offset,cost:p.cost,value:p.value};
 });
}

// Compare the same starting observation at the actual boundary and each
// projected checkpoint. Do not interpolate a crossing inside an interval.
export function valuationSigns(bridge,strategy,scenario){
 const checkpoints=[{date:bridge.end,change:bridge.closing-bridge.opening,investment:bridge.past},
  ...valuationBreakdown(bridge,strategy,scenario)];
 const sign=x=>Math.abs(x)<1e-7?0:Math.sign(x);
 const different=checkpoints.filter(x=>sign(x.change)!==sign(x.investment));
 const turns=[];
 for(let i=1;i<checkpoints.length;i++){
  const prev=checkpoints[i-1],cur=checkpoints[i];
  if((sign(prev.investment)<0)!==(sign(cur.investment)<0))
   turns.push({date:cur.date,negative:sign(cur.investment)<0});
 }
 return {different,turns,rows:checkpoints.slice(1)};
}

// A recovery is meaningful only when the shared past ends below zero.
// Final checkpoint alone cannot establish persistence.
function recoveryAtCheckpoints(bridge,row){
 const reached=row.path.map(p=>bridge.past+(p.value-bridge.simulationStart)>=-1e-7);
 const first=reached.indexOf(true);
 return {
  strategy:row.strategy,
  first:first<0?null:row.path[first].date,
  relapsed:first>=0&&reached.slice(first+1).includes(false),
  atEnd:reached.at(-1),
  laterCount:first<0?0:row.path.length-first-1
 };
}

// Use the first observed valuation inside the calendar window. With no
// interval in range, expose the nearest complete interval and label it.
export function historyPreset(bridge,years){
 if(![1,2].includes(years))throw Error('과거 1년 또는 2년을 선택하세요.');
 const boundary=valuationDate(bridge.end,-12*years);
 const dates=bridge.observations.slice(0,-1);
 const first=dates.find(x=>x.date>=boundary);
 if(!dates.length)throw Error('과거 평가점 부족');
 return {boundary,start:(first??dates.at(-1)).date,available:!!first};
}

const visibleStages=Symbol('visibleStages');
export function valuationRange(original,start,month){
 const window=valuationWindow(original,start);
 const schedule=original.rows[0]?.path;
 if(schedule?.length!==3||!schedule.some(x=>x.month===month))throw Error('입력된 전망 시점을 선택하세요.');
 const count=schedule.findIndex(x=>x.month===month)+1;
 const rows=original.rows.map(row=>{
  if(row.path.length!==3||row.path.some((p,i)=>p.month!==schedule[i].month||
   p.date!==valuationDate(original.end,p.month)||p.month<1||(i&&p.month<=row.path[i-1].month))||
   row.path.at(-1).date!==original.target)throw Error('전략별 전망 평가일이 다릅니다.');
  const path=row.path.slice(0,count),final=path.at(-1).value;
  // A chart prefix is not a newly simulated strategy.
  return {strategy:row.strategy,scenario:row.scenario,initialCost:row.initialCost,path,final,future:final-window.simulationStart};
 });
 for(const row of rows){
  const controls=rows.filter(x=>x.scenario===row.scenario&&x.strategy==='hold');
  if(controls.length!==1||!(window.simulationStart>0))throw Error('장기보유 비교 기준 확인 필요');
  row.vsHold=row.final-controls[0].final;
  row.returnPct=100*row.future/window.simulationStart;
 }
 return {...window,rows,target:schedule[count-1].date,[visibleStages]:count};
}

// A single observation or checkpoint, never an interpolated daily balance.
export function valuationAt(view,date,scenario){
 const index=view.observations.findIndex(o=>o.date===date);
 if(index>=0){
  const o=view.observations[index],prev=view.observations[index-1];
  const net=view.observations.slice(1,index+1).reduce((sum,x)=>sum+x.flow,0);
  if(!near(view.opening+net+o.change,o.value))throw Error('평가일 누계 확인 필요');
  return {date,kind:'history',value:o.value,net,investment:o.change,flow:o.flow,
   interval:prev?o.value-prev.value-o.flow:null};
 }
 const rows=view.rows.filter(r=>r.scenario===scenario);
 if(rows.length!==6||new Set(rows.map(r=>r.strategy)).size!==6)throw Error('시장 가정별 여섯 전략 확인 필요');
 const strategies=rows.map(r=>{
  const p=valuationBreakdown(view,r.strategy,scenario).find(x=>x.date===date);
  if(!p)throw Error('선택한 전망 범위에서 평가일을 확인하세요.');
  return {...p,strategy:r.strategy};
 });
 const hold=strategies.find(r=>r.strategy==='hold');
 if(!hold)throw Error('장기보유 기준 확인 필요');
 return {date,kind:'simulation',scenario,net:view.net,past:view.past,
  strategies:strategies.map(r=>({...r,vsHold:r.value-hold.value}))};
}
