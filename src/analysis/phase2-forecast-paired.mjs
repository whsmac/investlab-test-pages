// D7 paired target evaluation. Descriptive local research only; no model promotion.
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const span=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const identity=r=>JSON.stringify([r.modelVersion,r.parametersHash]);
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
export function pairedForecastReview(packet,opts){
 const {models,horizonDays,from,to,version}=opts;
 req(Array.isArray(models)&&models.length>=2&&models.length<=6&&new Set(models).size===models.length&&models.every(x=>typeof x==='string'),'비교 모델 2~6개 선택');
 req(Number.isInteger(horizonDays)&&horizonDays>0&&horizonDays<=3660&&day(from)&&day(to)&&from<=to&&['first','latest'].includes(version),'동일 기간 및 버전 선택 필요');
 const data=readForecastReview(packet,opts);
 const result=reviewForecasts(packet,{...opts,baseDate:null});
 const raw=new Map(data.series.flatMap(a=>a.map(r=>[r.seriesId+'|'+r.version,r])));
 const groups=new Map();
 for(const r of result.rows){
  if(!models.includes(r.modelId)||span(r.baseDate,r.targetDate)!==horizonDays||r.targetDate<from||r.targetDate>to)continue;
  const key=r.baseDate+'|'+r.targetDate,a=groups.get(key)??[];a.push(r);groups.set(key,a);
 }
 const audit=[],paired=[];let lastEnd=null;
 const configs=new Map(models.map(m=>[m,new Set()]));
 for(const [key,a] of [...groups].sort((x,y)=>x[0].localeCompare(y[0]))){
  const [baseDate,targetDate]=key.split('|');
  const item={baseDate,targetDate,status:null};
  const rows=models.map(m=>a.filter(r=>r.modelId===m));
  if(rows.some(x=>x.length>1))item.status='duplicate';
  else if(rows.some(x=>!x.length))item.status='missing-model';
  else{
   const selected=rows.map(x=>x[0]),original=selected.map(r=>raw.get(r.seriesId+'|'+r.version));
   const first=original[0];
   if(original.some(r=>r.baseClose!==first.baseClose||Date.parse(r.issuedAt)!==Date.parse(first.issuedAt)||Date.parse(r.inputAvailableThrough)!==Date.parse(first.inputAvailableThrough)))item.status='different-cutoff';
   else if(opts.mode==='declared-issued'&&selected.some(r=>r.recordingDelayed))item.status='late-recording';
   else if(selected.some(r=>r.status!=='local-target-comparison'))item.status='incomplete';
   else if(lastEnd!==null&&baseDate<lastEnd)item.status='overlap';
   else{
    item.status='paired';lastEnd=targetDate;
    const errors=selected.map((r,i)=>{
     configs.get(r.modelId).add(identity(original[i]));
     return {modelId:r.modelId,modelVersion:r.modelVersion,parametersHash:r.parametersHash,seriesId:r.seriesId,version:r.version,
      errorPctPoints:r.finalErrorReturnPctPoints,errorPoints:r.finalErrorPoints,directionMatch:r.directionMatch,
      flatErrorPctPoints:100*r.flatBaselineErrorPoints/first.baseClose};
    });
    paired.push({baseDate,targetDate,errors});
   }
  }
  audit.push(item);
 }
 const mixed=[...configs].filter(([,s])=>s.size>1).map(([m])=>m);
 const n=paired.length;
 // Never pool multiple model configurations into a single claimed model performance.
 const metrics=models.map(modelId=>{
  const a=paired.map(p=>p.errors.find(e=>e.modelId===modelId)),stable=!mixed.includes(modelId);
  const errors=a.map(x=>Math.abs(x.errorPctPoints));
  return {modelId,n,stableConfiguration:stable,modelVersion:stable&&n?a[0].modelVersion:null,
   maePctPoints:stable?mean(errors):null,meanSignedErrorPctPoints:stable?mean(a.map(x=>x.errorPctPoints)):null,
   directionRate:stable?mean(a.map(x=>Number(x.directionMatch))):null,
   flatMaePctPoints:stable?mean(a.map(x=>Math.abs(x.flatErrorPctPoints))):null,
   improvementPctPoints:stable&&n?mean(a.map(x=>Math.abs(x.flatErrorPctPoints)))-mean(errors):null};
 });
 // Provisional threshold for descriptive review only; not proof of statistical sufficiency.
 return {n,candidateCount:audit.length,audit,paired,metrics,mixedConfigurations:mixed,minimumSampleMet:n>=50,
  horizonDays,horizonBasis:'calendar-days',version,mode:opts.mode,ticker:opts.ticker,
  independentlyVerified:false,calendarVerified:false,actualForecastCount:0,modelPromotionAllowed:false};
}
