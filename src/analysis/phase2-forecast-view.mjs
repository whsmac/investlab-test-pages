import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
// Chart and detail share the same selected local research records.
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function forecastView(packet,opts){
 const {baseDate,targetDate,from,to,models}=opts;
 req([baseDate,targetDate,from,to].every(day)&&baseDate<targetDate&&from<=to&&from>=baseDate&&to<=targetDate,'조회 날짜 범위 확인');
 req(Array.isArray(models)&&models.length<=50&&new Set(models).size===models.length&&models.every(x=>typeof x==='string'),'모델 선택 오류');
 const data=readForecastReview(packet,opts),r=reviewForecasts(packet,opts);
 const rows=r.rows.filter(x=>x.targetDate===targetDate&&models.includes(x.modelId));
 const observed=data.observations.filter(o=>o.ticker===opts.ticker&&o.date>=from&&o.date<=to).sort((a,b)=>a.date.localeCompare(b.date)).map(o=>({date:o.date,value:o.close}));
 const available=new Map(data.observations.filter(o=>o.ticker===opts.ticker).map(o=>[o.date,o.availableAt]));
 const base=data.observations.find(o=>o.ticker===opts.ticker&&o.date===baseDate);
 const series=rows.map(x=>({...x,confirmedBase:x.status==='baseline-unconfirmed'?null:base?.close??null,visiblePoints:x.points.filter(p=>p.date>=from&&p.date<=to).map(p=>({...p,availableAt:available.get(p.date)??null})),targetInView:x.targetDate>=from&&x.targetDate<=to}));
 const dates=[...new Set([...observed.map(p=>p.date),...series.flatMap(s=>s.visiblePoints.map(p=>p.date))])].sort();
 return {observed,series,dates,actualForecastCount:0,independentlyVerified:false,modelPromotionAllowed:false};
}
export function forecastDateDetail(view,date){
 req(view.dates.includes(date),'조회 가능한 날짜 선택');
 return {date,observed:view.observed.find(p=>p.date===date)?.value??null,forecasts:view.series.map(s=>{
  const p=s.visiblePoints.find(p=>p.date===date);
  return {seriesId:s.seriesId,modelId:s.modelId,version:s.version,predicted:p?.predicted??null,errorPoints:p?.errorPoints??null,errorReturnPctPoints:p?.errorReturnPctPoints??null};
 })};
}

// Interim descriptive point comparisons only. Do not mix target maturity, versions or invent missing points.
export function forecastInterimSummary(series,asOf){
 if(series.mode){
  const groups=interimByRecording(series,asOf),valid=groups.simulationOnly?groups.simulation:groups.prior;
  return {plannedVisiblePoints:valid.count+groups.missing+groups.retrospective.count,comparedPoints:valid.count,missingPoints:groups.missing,
   retrospectivePoints:groups.retrospective.count,firstDate:valid.dates[0]??null,lastDate:valid.dates.at(-1)??null,maePctPoints:valid.mae,independentlyVerified:false};
 }
 const today=new Date(asOf).toISOString().slice(0,10);const p=series.visiblePoints.filter(x=>x.date<today&&x.date<series.targetDate);const valid=p.filter(x=>Number.isFinite(x.errorReturnPctPoints));return {plannedVisiblePoints:p.length,comparedPoints:valid.length,missingPoints:p.length-valid.length,firstDate:valid[0]?.date??null,lastDate:valid.at(-1)?.date??null,maePctPoints:valid.length?valid.reduce((n,x)=>n+Math.abs(x.errorReturnPctPoints),0)/valid.length:null,independentlyVerified:false};}


// An issued declaration may have been recorded after some intermediate closes.
export function interimByRecording(series,asOf){
 const today=new Date(asOf).toISOString().slice(0,10);
 const simulation=series.mode==='historical-simulation';
 const recorded=instant(series.recordedAt);
 const groups={prior:[],retrospective:[],simulation:[],missing:[]};
 for(const p of series.visiblePoints){
  if(p.date>=today||p.date>=series.targetDate)continue;
  const available=instant(p.availableAt);
  const key=!Number.isFinite(p.errorReturnPctPoints)||available===null||available>instant(asOf)||recorded===null||recorded>instant(asOf)?'missing':
   simulation?'simulation':recorded<available?'prior':'retrospective';
  groups[key].push(p);
 }
 const describe=points=>({count:points.length,dates:points.map(p=>p.date),
  mae:points.length?points.reduce((sum,p)=>sum+Math.abs(p.errorReturnPctPoints),0)/points.length:null});
 return {prior:describe(groups.prior),retrospective:describe(groups.retrospective),simulation:describe(groups.simulation),
  missing:groups.missing.length,simulationOnly:simulation,actualForecastCount:0};
}

// Selected-date context uses the original base even when the chart has been cropped.
export function forecastPointContext(series,date){
 const point=series.visiblePoints.find(p=>p.date===date);
 if(!point)return null;
 const available=instant(point.availableAt),recorded=instant(series.recordedAt);
 const timing=series.mode==='historical-simulation'?'simulation':
  available===null||recorded===null?'unknown':recorded<available?'prior':'retrospective';
 const base=series.confirmedBase;
 const change=value=>Number.isFinite(value)&&Number.isFinite(base)&&base>0?100*(value-base)/base:null;
 return {timing,availableAt:point.availableAt,recordedAt:series.recordedAt,
  stage:date===series.targetDate?'target':'interim',baseDate:series.baseDate,
  predictedReturn:change(point.predicted),observedReturn:change(point.observed)};
}

// Input is one validated forecastView. Compare only dates shared by every visible version.
export function commonInterimErrors(view,asOf){
 const series=view.series;
 if(series.length<2)return null;
 const first=series[0];
 req(series.every(s=>s.mode===first.mode&&s.baseDate===first.baseDate&&s.targetDate===first.targetDate),'동일 예측 조건 필요');
 const bySeries=series.map(s=>{
  const t=interimByRecording(s,asOf);
  const valid=new Set((t.simulationOnly?t.simulation:t.prior).dates);
  return new Map(s.visiblePoints.filter(p=>valid.has(p.date)).map(p=>[p.date,p]));
 });
 const dates=[...bySeries[0].keys()].filter(d=>bySeries.every(m=>m.has(d)));
 const rows=bySeries.map(m=>{
  const errors=dates.map(d=>m.get(d).errorReturnPctPoints);
  return {eligible:m.size,mae:errors.length?errors.reduce((s,e)=>s+Math.abs(e),0)/errors.length:null,
   bias:errors.length?errors.reduce((s,e)=>s+e,0)/errors.length:null};
 });
 const flat=bySeries.map((m,index)=>{
  if(!dates.length)return null;
  const base=series[index].confirmedBase;
  let better=0,worse=0,tied=0,matched=0,total=0;
  for(const date of dates){
   const p=m.get(date);
   const observedMove=p.observed-base;
   const gap=Math.abs(observedMove)-Math.abs(p.predicted-p.observed);
   // Treat numerical subtraction noise at the index scale as a tie.
   const tolerance=Number.EPSILON*4*Math.max(base,p.predicted,p.observed);
   if(Math.abs(gap)<=tolerance)tied++;
   else if(gap>0)better++;
   else worse++;
   if(Math.sign(p.predicted-base)===Math.sign(observedMove))matched++;
   total+=100*Math.abs(observedMove)/base;
  }
  const mae=total/dates.length;
  return {mae,gain:mae-rows[index].mae,better,worse,tied,matched};
 });
 return {dates,rows,flat,simulation:first.mode==='historical-simulation'};
}

