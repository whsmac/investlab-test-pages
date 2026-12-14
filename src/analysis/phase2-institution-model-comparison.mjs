// Local as-of comparison: institutions' supplied statements are not authenticated forecasts.
import {readInstitutionPacket} from './phase2-institution-outlook.mjs';
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const utcDay=t=>new Date(instant(t)).toISOString().slice(0,10);
const span=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const mean=a=>a.length?a.reduce((n,x)=>n+x,0)/a.length:null;
export function compareInstitutionForecasts(forecast,institution,opts){
 const {consent,asOf,ticker,mode,baseDate,targetDate,models,version,scenario,maxAgeDays}=opts;
 req(consent===true&&instant(asOf)!==null&&['NDX','SPX'].includes(ticker)&&['declared-issued','historical-simulation'].includes(mode)&&day(baseDate)&&day(targetDate)&&baseDate<targetDate&&['first','latest'].includes(version)&&Array.isArray(models)&&models.length<=6&&new Set(models).size===models.length&&typeof scenario==='string'&&scenario.length>0&&[0,7,30].includes(maxAgeDays),'비교 기준 확인');
 const d=readForecastReview(forecast,opts),records=readInstitutionPacket(institution,{consent});
 const r=reviewForecasts(forecast,{consent,asOf,ticker,mode,baseDate,version});
 const scoped=records.filter(x=>x.ticker===ticker&&x.scenario===scenario);
 const groups=new Map();
 for(const x of scoped){const k=JSON.stringify([x.groupId,x.institution]);const a=groups.get(k)??[];a.push(x);groups.set(k,a);}
 const raw=new Map(d.series.flatMap(a=>a.map(x=>[x.seriesId+'|'+x.version,x])));
 const observations=new Map(d.observations.filter(x=>x.ticker===ticker).map(x=>[x.date,x]));
 const selected=r.rows.filter(x=>x.targetDate===targetDate&&models.includes(x.modelId));
 const rows=[],audit=[];
 for(const modelId of models){
  const candidates=selected.filter(x=>x.modelId===modelId);
  if(candidates.length!==1){audit.push({modelId,status:candidates.length?'duplicate-model':'missing-model'});continue;}
  const m=candidates[0],f=raw.get(m.seriesId+'|'+m.version),cutoff=instant(f.issuedAt),base=observations.get(baseDate);
  if(mode!=='declared-issued'){audit.push({modelId,status:'simulation-excluded'});continue;}
  if(utcDay(f.recordedAt)>=targetDate||utcDay(f.issuedAt)>=targetDate||m.status!=='local-target-comparison'||targetDate>=utcDay(asOf)||!base||instant(base.availableAt)>instant(f.inputAvailableThrough)){
   audit.push({modelId,status:'model-or-outcome-unconfirmed'});continue;
  }
  for(const list of groups.values()){
   const {groupId,institution:name}=list[0],entry={modelId,groupId,institution:name};
   const matching=list.filter(x=>x.precision==='day'&&x.target===targetDate&&instant(x.publishedAt)<=cutoff);
   if(!matching.length){audit.push({...entry,status:'no-exact-prior-target'});continue;}
   matching.sort((a,b)=>instant(b.publishedAt)-instant(a.publishedAt));
   const x=matching[0],age=span(utcDay(x.publishedAt),utcDay(f.issuedAt));
   if(matching.filter(y=>instant(y.publishedAt)===instant(x.publishedAt)).length!==1){audit.push({...entry,status:'ambiguous-latest'});continue;}
   if(age>maxAgeDays){audit.push({...entry,status:'stale',ageDays:age});continue;}
   let prediction;
   if(x.unit==='index_points')prediction=x.value;
   else if(x.unit==='return_pct'&&x.baseDate===baseDate&&x.baseValue===base.close&&instant(base.availableAt)<=instant(x.publishedAt))prediction=base.close*(1+x.value/100);
   else{audit.push({...entry,status:'unsupported-unit-or-baseline'});continue;}
   if(!Number.isFinite(prediction)||prediction<=0){audit.push({...entry,status:'invalid-target-value'});continue;}
   const actual=observations.get(targetDate).close,modelPrediction=f.points.at(-1).value;
   const modelError=100*(modelPrediction-actual)/base.close,institutionError=100*(prediction-actual)/base.close;
   rows.push({...entry,recordId:x.id,sourceUrl:x.sourceUrl,publishedAt:x.publishedAt,issuedAt:f.issuedAt,ageDays:age,modelVersion:f.modelVersion,version:f.version,baseDate,targetDate,actual,modelPrediction,institutionPrediction:prediction,modelErrorPctPoints:modelError,institutionErrorPctPoints:institutionError,flatErrorPctPoints:100*(base.close-actual)/base.close,absoluteErrorDifferencePctPoints:Math.abs(institutionError)-Math.abs(modelError),modelDirectionMatch:Math.sign(modelPrediction-base.close)===Math.sign(actual-base.close),institutionDirectionMatch:Math.sign(prediction-base.close)===Math.sign(actual-base.close)});
   audit.push({...entry,status:'paired'});
  }
 }
 return {rows,audit,scenario,maxAgeDays,scopedGroupCount:groups.size,unresolvedPrecisionCount:scoped.filter(x=>x.precision!=='day').length,modelEligible:false,independentlyVerified:false,actualEvaluatedPairs:0,aggregateRankingAllowed:false};
}
