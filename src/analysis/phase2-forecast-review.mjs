// D7 local research review: supplied records, not authenticated actual issuance.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const price=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1e12;
const iso=v=>instant(v)!==null;
const utcDay=v=>new Date(instant(v)).toISOString().slice(0,10);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const modes=['declared-issued','historical-simulation'];
const fields=['seriesId','version','revisionOf','ticker','modelId','modelVersion','parametersHash','inputHash','mode','baseDate','baseClose','targetDate','issuedAt','recordedAt','inputAvailableThrough','points'];
export function readForecastReview(packet,{consent=false,asOf}={}){
 req(consent===true&&iso(asOf)&&exact(packet,['format','forecasts','observations'])&&packet.format==='INVESTLAB_FORECAST_LOCAL_V1'&&Array.isArray(packet.forecasts)&&packet.forecasts.length<=2000&&Array.isArray(packet.observations)&&packet.observations.length<=20000,'자료 형식 또는 이용조건 확인 필요');
 const bySeries=new Map(),seen=new Set();
 for(const r of packet.forecasts){
  req(exact(r,fields)&&id(r.seriesId)&&Number.isInteger(r.version)&&r.version>=1&&r.version<=1000&&['NDX','SPX'].includes(r.ticker)&&id(r.modelId)&&id(r.modelVersion)&&hash(r.parametersHash)&&hash(r.inputHash)&&modes.includes(r.mode),'예측 식별/버전 오류');
  req(day(r.baseDate)&&day(r.targetDate)&&r.baseDate<r.targetDate&&price(r.baseClose)&&[r.issuedAt,r.recordedAt,r.inputAvailableThrough].every(iso)&&instant(r.inputAvailableThrough)<=instant(r.issuedAt)&&instant(r.issuedAt)<=instant(r.recordedAt)&&instant(r.recordedAt)<=instant(asOf),'예측 자료 시점 오류');
  req(utcDay(r.issuedAt)>=r.baseDate&&utcDay(r.issuedAt)<r.targetDate,'기준일/목표일 오류');
  req(Array.isArray(r.points)&&r.points.length>=1&&r.points.length<=1000,'예측경로 오류');
  let prior=utcDay(r.issuedAt);
  for(const p of r.points){req(exact(p,['date','value'])&&day(p.date)&&p.date>prior&&p.date<=r.targetDate&&price(p.value),'예측값 또는 날짜 오류');prior=p.date;}
  req(prior===r.targetDate,'목표일 예측값 필요');
  const key=r.seriesId+'|'+r.version;req(!seen.has(key),'중복 예측 버전');seen.add(key);
  const a=bySeries.get(r.seriesId)??[];a.push(structuredClone(r));bySeries.set(r.seriesId,a);
 }
 for(const a of bySeries.values()){
  a.sort((x,y)=>x.version-y.version);
  const first=a[0];
  req(first.version===1&&first.revisionOf===null,'최초 예측 누락');
  for(let i=1;i<a.length;i++){
   const p=a[i-1],r=a[i];
   req(r.version===p.version+1&&r.revisionOf===p.version&&instant(r.issuedAt)>instant(p.issuedAt)&&instant(r.recordedAt)>=instant(p.recordedAt),'예측 수정 이력 오류');
   req(['ticker','modelId','mode','baseDate','baseClose','targetDate'].every(k=>r[k]===first[k]),'다른 예측 기준 혼합 금지');
  }
 }
 const observations=new Map();
 for(const o of packet.observations){
  req(exact(o,['ticker','date','close','availableAt','sourceRef'])&&['NDX','SPX'].includes(o.ticker)&&day(o.date)&&price(o.close)&&iso(o.availableAt)&&utcDay(o.availableAt)>=o.date&&instant(o.availableAt)<=instant(asOf)&&id(o.sourceRef),'실측 입력 오류');
  const key=o.ticker+'|'+o.date;req(!observations.has(key),'동일 날짜 실측 중복');observations.set(key,structuredClone(o));
 }
 return {series:[...bySeries.values()],observations:[...observations.values()],independentlyVerified:false,actualForecastCount:0,modelPromotionAllowed:false};
}
function recordingCategory(record,target){
 if(record.mode==='historical-simulation')return 'simulation';
 if(target&&instant(record.recordedAt)>=instant(target.availableAt))return 'after-outcome';
 return instant(record.issuedAt)===instant(record.recordedAt)?'at-issue':
  utcDay(record.recordedAt)===utcDay(record.issuedAt)?'same-day':'later';
}
function endpointComparison(first,r,base,target,mature){
 const timing=recordingCategory(r,target),initialTiming=recordingCategory(first,target);
 const result={timing,initialTiming,flatGain:null,initialGain:null,initialStatus:'unavailable',firstVersion:first.modelVersion};
 if(!mature||timing==='after-outcome')return result;
 const error=Math.abs(r.points.at(-1).value-target.close);
 result.flatGain=Math.abs(base.close-target.close)-error;
 if(r.version===1){result.initialStatus='original';return result;}
 if(instant(base.availableAt)>instant(first.inputAvailableThrough)){
  result.initialStatus='missing-baseline';return result;
 }
 if(r.mode==='declared-issued'&&instant(first.recordedAt)>instant(r.issuedAt)){
  result.initialStatus='unconfirmed-order';return result;
 }
 result.initialGain=Math.abs(first.points.at(-1).value-target.close)-error;
 result.initialStatus='compared';
 return result;
}
export function reviewForecasts(packet,{consent=false,asOf,ticker,mode,baseDate=null,version='first'}={}){
 req(['NDX','SPX'].includes(ticker)&&modes.includes(mode)&&['first','latest','all'].includes(version)&&(baseDate===null||day(baseDate)),'조회 조건 오류');
 const data=readForecastReview(packet,{consent,asOf}),obs=new Map(data.observations.filter(o=>o.ticker===ticker).map(o=>[o.date,o]));
 const series=data.series.filter(a=>a[0].ticker===ticker&&a[0].mode===mode&&(!baseDate||a[0].baseDate===baseDate));
 const rows=[];
 for(const a of series){
  const chosen=version==='all'?a:version==='first'?[a[0]]:[a.at(-1)];
  for(const r of chosen){
   const base=obs.get(r.baseDate);
   const baseMatches=base&&base.close===r.baseClose&&instant(base.availableAt)<=instant(r.inputAvailableThrough);
   const points=r.points.map(p=>{
    const o=obs.get(p.date);const observed=o?.close??null;
    return {date:p.date,predicted:p.value,observed,errorPoints:observed===null?null:p.value-observed,
            errorReturnPctPoints:observed===null||!baseMatches?null:100*(p.value-observed)/r.baseClose};
   });
   const last=points.at(-1),target=obs.get(r.targetDate);
   // Preserve the chart for retrospective inspection, but never award a
   // declared forecast an endpoint score once its target was available.
   const retrospective=recordingCategory(r,target)==='after-outcome';
   const mature=!retrospective&&r.targetDate<utcDay(asOf)&&last.observed!==null&&!!baseMatches;
   const status=!baseMatches?'baseline-unconfirmed':retrospective?'retrospective-only':mature?'local-target-comparison':r.targetDate>=utcDay(asOf)?'pending-target':'missing-target-observation';
   rows.push({comparison:endpointComparison(a[0],r,base,target,mature),seriesId:r.seriesId,version:r.version,modelId:r.modelId,modelVersion:r.modelVersion,parametersHash:r.parametersHash,inputHash:r.inputHash,issuedAt:r.issuedAt,recordedAt:r.recordedAt,baseDate:r.baseDate,targetDate:r.targetDate,mode:r.mode,status,recordingDelayed:utcDay(r.recordedAt)!==utcDay(r.issuedAt),points,finalErrorPoints:mature?last.errorPoints:null,finalErrorReturnPctPoints:mature?last.errorReturnPctPoints:null,directionMatch:mature?Math.sign(last.predicted-r.baseClose)===Math.sign(last.observed-r.baseClose):null,flatBaselineErrorPoints:mature?r.baseClose-last.observed:null});
  }
 }
 return {rows,baseDates:[...new Set(series.map(a=>a[0].baseDate))].sort(),mode,ticker,actualForecastCount:0,independentlyVerified:false,modelPromotionAllowed:false};
}
