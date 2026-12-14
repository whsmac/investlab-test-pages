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
 return comparePrepared(d,records,r.rows,opts);
}
function comparePrepared(d,records,reviewRows,opts){
 const {asOf,ticker,mode,baseDate,targetDate,models,scenario,maxAgeDays}=opts;
 const scoped=records.filter(x=>x.ticker===ticker&&x.scenario===scenario);
 const groups=new Map();
 for(const x of scoped){const k=JSON.stringify([x.groupId,x.institution]);const a=groups.get(k)??[];a.push(x);groups.set(k,a);}
 const raw=new Map(d.series.flatMap(a=>a.map(x=>[x.seriesId+'|'+x.version,x])));
 const observations=new Map(d.observations.filter(x=>x.ticker===ticker).map(x=>[x.date,x]));
 const selected=reviewRows.filter(x=>x.baseDate===baseDate&&x.targetDate===targetDate&&models.includes(x.modelId));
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

// One explicitly selected institution/department, all selected models on identical windows.
// The candidate universe is the supplied union; absent-all-model windows are unobservable.
export function compareInstitutionCohort(forecast,institution,opts){
 const {consent,asOf,ticker,mode,models,version,scenario,maxAgeDays,groupId,institutionName,horizonDays,from,to}=opts;
 req(consent===true&&instant(asOf)!==null&&['NDX','SPX'].includes(ticker)&&mode==='declared-issued'&&['first','latest'].includes(version)&&Array.isArray(models)&&models.length>=1&&models.length<=6&&new Set(models).size===models.length&&models.every(x=>typeof x==='string')&&typeof scenario==='string'&&scenario.length>0&&typeof groupId==='string'&&typeof institutionName==='string'&&[0,7,30].includes(maxAgeDays)&&Number.isInteger(horizonDays)&&horizonDays>0&&horizonDays<=3660&&day(from)&&day(to)&&from<=to,'누적 비교 기준 확인');
 const d=readForecastReview(forecast,opts);
 const records=readInstitutionPacket(institution,{consent}).filter(x=>x.ticker===ticker&&x.scenario===scenario&&x.groupId===groupId&&x.institution===institutionName);
 req(records.length>0,'선택 기관/부문 자료 없음');
 const result=reviewForecasts(forecast,{consent,asOf,ticker,mode,version});
 const raw=new Map(d.series.flatMap(a=>a.map(x=>[x.seriesId+'|'+x.version,x])));
 const groups=new Map();
 for(const r of result.rows){
  if(!models.includes(r.modelId)||span(r.baseDate,r.targetDate)!==horizonDays||r.targetDate<from||r.targetDate>to)continue;
  const k=r.baseDate+'|'+r.targetDate,a=groups.get(k)??[];a.push(r);groups.set(k,a);
 }
 const audit=[],paired=[],configs=new Map(models.map(m=>[m,new Set()]));let reservedEnd='';
 for(const [key,a] of [...groups].sort((x,y)=>x[0].localeCompare(y[0]))){
  const [baseDate,targetDate]=key.split('|'),item={baseDate,targetDate,status:null,details:[]};
  if(baseDate<reservedEnd){item.status='overlap';audit.push(item);continue;}
  // Fix chronology before looking at completeness or error.
  reservedEnd=targetDate;
  const selected=models.map(m=>a.filter(x=>x.modelId===m));
  if(selected.some(x=>x.length>1))item.status='duplicate-model';
  else if(selected.some(x=>x.length===0))item.status='missing-model';
  else{
   const f=selected.map(x=>raw.get(x[0].seriesId+'|'+x[0].version)),first=f[0];
   if(f.some(x=>x.baseClose!==first.baseClose||instant(x.issuedAt)!==instant(first.issuedAt)||instant(x.inputAvailableThrough)!==instant(first.inputAvailableThrough)))item.status='different-cutoff';
   else if(f.some(x=>utcDay(x.recordedAt)!==utcDay(x.issuedAt)))item.status='late-recording';
   else{
    const r=comparePrepared(d,records,a,{...opts,baseDate,targetDate});
    item.details=r.audit.filter(x=>x.status!=='paired').map(x=>({modelId:x.modelId,status:x.status}));
    if(r.rows.length!==models.length)item.status='unpaired';
    else if(new Set(r.rows.map(x=>x.recordId)).size!==1)item.status='different-statement';
    else{
     item.status='paired';
     for(const x of f)configs.get(x.modelId).add(JSON.stringify([x.modelVersion,x.parametersHash]));
     paired.push({baseDate,targetDate,recordId:r.rows[0].recordId,publishedAt:r.rows[0].publishedAt,ageDays:r.rows[0].ageDays,rows:r.rows});
    }
   }
  }
  audit.push(item);
 }
 const n=paired.length,mixed=[...configs].filter(([,s])=>s.size>1).map(([m])=>m);
 const metrics=models.map(modelId=>{
  const a=paired.map(p=>p.rows.find(r=>r.modelId===modelId)),stable=!mixed.includes(modelId);
  const own=stable?mean(a.map(r=>Math.abs(r.modelErrorPctPoints))):null,external=mean(a.map(r=>Math.abs(r.institutionErrorPctPoints)));
  return {modelId,n,stableConfiguration:stable,modelVersion:stable&&n?a[0].modelVersion:null,modelMaePctPoints:own,institutionMaePctPoints:external,flatMaePctPoints:mean(a.map(r=>Math.abs(r.flatErrorPctPoints))),modelDirectionRate:stable?mean(a.map(r=>Number(r.modelDirectionMatch))):null,institutionDirectionRate:mean(a.map(r=>Number(r.institutionDirectionMatch))),modelMeanSignedErrorPctPoints:stable?mean(a.map(r=>r.modelErrorPctPoints)):null,improvementPctPoints:own===null||external===null?null:external-own};
 });
 return {n,candidateCount:audit.length,audit,paired,metrics,mixedConfigurations:mixed,minimumSampleMet:n>=50,groupId,institutionName,horizonDays,scenario,version,maxAgeDays,independentlyVerified:false,calendarVerified:false,planPreregistrationVerified:false,actualEvaluatedPairs:0,aggregateRankingAllowed:false};
}
