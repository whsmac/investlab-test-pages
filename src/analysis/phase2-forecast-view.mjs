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
 const series=rows.map(x=>({...x,visiblePoints:x.points.filter(p=>p.date>=from&&p.date<=to),targetInView:x.targetDate>=from&&x.targetDate<=to}));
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
