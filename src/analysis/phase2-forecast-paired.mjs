// D7 paired target evaluation. Descriptive local research only; no model promotion.
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
import {classifyLocalRegime,LOCAL_REGIME_POLICY,REGIME_BUCKETS} from './phase2-warning-regime.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const span=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const identity=r=>JSON.stringify([r.modelVersion,r.parametersHash]);
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
export function annualAssumptionReturn(annualGrowthPct,horizonDays){
 req(Number.isFinite(annualGrowthPct)&&annualGrowthPct>=0&&annualGrowthPct<=100,'가상 연간 상승률 0~100% 확인');
 req(Number.isInteger(horizonDays)&&horizonDays>0&&horizonDays<=3660,'비교 기간 확인');
 return 100*Math.expm1(Math.log1p(annualGrowthPct/100)*horizonDays/365);
}
function prepareComparison(packet,opts){
 const data=readForecastReview(packet,opts);
 const result=reviewForecasts(packet,{...opts,baseDate:null});
 const raw=new Map(data.series.flatMap(a=>a.map(r=>[r.seriesId+'|'+r.version,r])));
 const observations=data.observations.filter(o=>o.ticker===opts.ticker&&o.date>='2000-01-01').sort((a,b)=>a.date.localeCompare(b.date));
 return {observations,raw,rows:result.rows};
}
export function pairedForecastReview(packet,opts){
 validateScope(opts);
 return comparePrepared(prepareComparison(packet,opts),opts);
}

// Keep horizon reservations and sample denominators independent, including empty cohorts.
export function sixModelHorizons(packet,{consent=false,asOf,ticker,mode,from,to,version}={}){
 const models=['A','B','C','D','E','F'];
 const opts={consent,asOf,ticker,mode,from,to,version,models};
 req(day(from)&&day(to)&&from<=to&&['first','latest'].includes(version),'평가 기간 및 버전 선택 필요');
 const data=prepareComparison(packet,opts);
 const buckets=new Map();
 for(const row of data.rows){
  if(!models.includes(row.modelId)||row.targetDate<from||row.targetDate>to)continue;
  const days=span(row.baseDate,row.targetDate);
  if(!buckets.has(days))buckets.set(days,[]);
  buckets.get(days).push(row);
 }
 return [...buckets].sort(([a],[b])=>a-b).map(([horizonDays,rows])=>{
  const scope={...opts,horizonDays};
  validateScope(scope);
  return comparePrepared({...data,rows},scope);
 });
}
function validateScope(opts){
 const {models,horizonDays,from,to,version,annualGrowthPct=null}=opts;
 req(annualGrowthPct===null||Number.isFinite(annualGrowthPct)&&annualGrowthPct>=0&&annualGrowthPct<=100,'가상 연간 상승률 0~100% 확인');
 req(Array.isArray(models)&&models.length>=2&&models.length<=6&&new Set(models).size===models.length&&models.every(x=>typeof x==='string'),'비교 모델 2~6개 선택');
 req(Number.isInteger(horizonDays)&&horizonDays>0&&horizonDays<=3660&&day(from)&&day(to)&&from<=to&&['first','latest'].includes(version),'동일 기간 및 버전 선택 필요');
}
function comparePrepared({observations,raw,rows:forecasts},opts){
 const {models,horizonDays,from,to,version,annualGrowthPct=null}=opts;
 // Fixed exogenous assumption, never fitted to the evaluated sample.
 const growthReturnPct=annualGrowthPct===null?null:annualAssumptionReturn(annualGrowthPct,horizonDays);
 const groups=new Map();
 for(const r of forecasts){
  if(!models.includes(r.modelId)||span(r.baseDate,r.targetDate)!==horizonDays||r.targetDate<from||r.targetDate>to)continue;
  const key=r.baseDate+'|'+r.targetDate,a=groups.get(key)??[];a.push(r);groups.set(key,a);
 }
 const audit=[],paired=[],revisionWindows=[];let reservedEnd=null;
 const configs=new Map(models.map(m=>[m,new Set()]));
 for(const [key,a] of [...groups].sort((x,y)=>x[0].localeCompare(y[0]))){
  const [baseDate,targetDate]=key.split('|');
  const item={baseDate,targetDate,status:null};
  // Reserve the earliest supplied window before checking completeness or outcome.
  if(reservedEnd!==null&&baseDate<reservedEnd){item.status='overlap';audit.push(item);continue;}
  reservedEnd=targetDate;
  const rows=models.map(m=>a.filter(r=>r.modelId===m));
  const issues=[];
  for(const [i,group] of rows.entries()){
   const modelId=models[i];
   if(group.length!==1){issues.push({modelId,reason:group.length?'duplicate':'missing-model'});continue;}
   const [entry]=group;
   if(opts.mode==='declared-issued'&&entry.recordingDelayed)issues.push({modelId,reason:'late-recording'});
   if(entry.status!=='local-target-comparison')issues.push({modelId,reason:entry.status});
  }
  if(issues.length)item.issues=issues;
  if(rows.some(x=>x.length>1))item.status='duplicate';
  else if(rows.some(x=>!x.length))item.status='missing-model';
  else{
   const selected=rows.map(x=>x[0]),original=selected.map(r=>raw.get(r.seriesId+'|'+r.version));
   const first=original[0];
   // The first selected model is a comparison point, not an authoritative source.
   const differences=[];
   for(const r of original.slice(1)){
    const fields=[];
    if(r.baseClose!==first.baseClose)fields.push('baseClose');
    for(const key of ['issuedAt','inputAvailableThrough']){
     if(Date.parse(r[key])!==Date.parse(first[key]))fields.push(key);
    }
    if(fields.length)differences.push({reference:first.modelId,modelId:r.modelId,fields});
   }
   if(differences.length){item.status='different-cutoff';item.differences=differences;}
   else if(opts.mode==='declared-issued'&&selected.some(r=>r.recordingDelayed))item.status='late-recording';
   else if(selected.some(r=>r.status!=='local-target-comparison'))item.status='incomplete';
   else{
    item.status='paired';
    if(opts.mode==='declared-issued'){
     const delayed=selected.filter(r=>r.comparison.timing!=='at-issue').map(r=>r.modelId);
     if(delayed.length)item.sameDayDelayed=delayed;
    }
    if(version==="latest")revisionWindows.push(revisionWindow(selected,original,raw,growthReturnPct));
    const errors=selected.map((r,i)=>{
     configs.get(r.modelId).add(identity(original[i]));
     return {modelId:r.modelId,modelVersion:r.modelVersion,parametersHash:r.parametersHash,seriesId:r.seriesId,version:r.version,
      errorPctPoints:r.finalErrorReturnPctPoints,errorPoints:r.finalErrorPoints,directionMatch:r.directionMatch,
      flatErrorPctPoints:100*r.flatBaselineErrorPoints/first.baseClose};
    });
    const flat=errors[0].flatErrorPctPoints,actualReturnPct=-flat;
    const past=observations.filter(o=>o.date<=baseDate).slice(-61);
    const regime=past.some((o,i)=>i>0&&span(past[i-1].date,o.date)>7)?{bucket:'UNKNOWN',reason:'history-gap',trendReturnPct:null,volPct:null,historyFrom:null,historyThrough:null}:classifyLocalRegime(observations,{anchor:baseDate,inputAvailableThrough:first.inputAvailableThrough});
    const timing=opts.mode==='historical-simulation'?'simulation':selected.every(r=>r.comparison.timing==='at-issue')?'at-issue':'same-day';
    paired.push({baseDate,targetDate,errors,regime,timing,observedSign:Math.sign(-selected[0].flatBaselineErrorPoints)||0,...(growthReturnPct===null?{}:{growthBenchmark:{predictedReturnPct:growthReturnPct,actualReturnPct,errorPctPoints:growthReturnPct-actualReturnPct,directionMatch:Math.sign(growthReturnPct)===Math.sign(actualReturnPct)}})});
   }
  }
  audit.push(item);
 }
 const mixed=[...configs].filter(([,s])=>s.size>1).map(([m])=>m);
 const n=paired.length;
 const growthBenchmark=growthReturnPct===null?null:{annualGrowthPct,horizonReturnPct:growthReturnPct,dayBasis:365,n,maePctPoints:mean(paired.map(p=>Math.abs(p.growthBenchmark.errorPctPoints))),directionRate:mean(paired.map(p=>Number(p.growthBenchmark.directionMatch))),assumptionOnly:true};
 // Never pool multiple model configurations into a single claimed model performance.
 const metrics=models.map(modelId=>{
  const a=paired.map(p=>p.errors.find(e=>e.modelId===modelId)),stable=!mixed.includes(modelId);
  const errors=a.map(x=>Math.abs(x.errorPctPoints));
  return {modelId,n,stableConfiguration:stable,modelVersion:stable&&n?a[0].modelVersion:null,
   maePctPoints:stable?mean(errors):null,meanSignedErrorPctPoints:stable?mean(a.map(x=>x.errorPctPoints)):null,
   directionRate:stable?mean(a.map(x=>Number(x.directionMatch))):null,
   flatMaePctPoints:stable?mean(a.map(x=>Math.abs(x.flatErrorPctPoints))):null,
   improvementPctPoints:stable&&n?mean(a.map(x=>Math.abs(x.flatErrorPctPoints)))-mean(errors):null,
   ...(growthBenchmark?{growthImprovementPctPoints:stable&&n?growthBenchmark.maePctPoints-mean(errors):null}:{})};
 });
 // Apply the time filter to entire cohorts after overlap reservation.
 const strict=paired.filter(p=>p.timing==='at-issue');
 const timing={atIssue:strict.length,sameDay:paired.filter(p=>p.timing==='same-day').length,
  simulation:paired.filter(p=>p.timing==='simulation').length,
  metrics:models.map((modelId,i)=>{
   const result={modelId,mae:null,flatGain:null,growthGain:null};
   if(!strict.length||mixed.includes(modelId))return result;
   const mae=mean(strict.map(p=>Math.abs(p.errors[i].errorPctPoints)));
   const flat=mean(strict.map(p=>Math.abs(p.errors[i].flatErrorPctPoints)));
   const growth=growthBenchmark?mean(strict.map(p=>Math.abs(p.growthBenchmark.errorPctPoints))):null;
   return {...result,mae,flatGain:flat-mae,growthGain:growth===null?null:growth-mae};
  })};
 // Compare direction on identical windows, without inferring crash alerts.
 function directionSummary(sample){
  return models.map((modelId,i)=>{
   const n=sample.length;
   if(!n||mixed.includes(modelId))return {modelId,n,status:!n?'empty':'mixed'};
   const correct=sample.filter(p=>p.errors[i].directionMatch).length;
   const bySign=[1,0,-1].map(sign=>{
    const rows=sample.filter(p=>p.observedSign===sign);
    return {sign,n:rows.length,correct:rows.filter(p=>p.errors[i].directionMatch).length};
   });
   function compare(sign){
    const baseline=bySign.find(b=>b.sign===sign);
    return {correct:baseline.n,onlyModel:correct-baseline.correct,onlyBaseline:baseline.n-baseline.correct,
     deltaPP:100*(correct-baseline.n)/n};
   }
   return {modelId,n,status:'local',correct,bySign,flat:compare(0),
    growth:growthBenchmark?compare(Math.sign(growthReturnPct)):null};
  });
 }
 const directionSummaryByTime={all:directionSummary(paired),atIssue:directionSummary(strict)};
 const regimeSegments=REGIME_BUCKETS.map(bucket=>{
  const rows=paired.filter(p=>p.regime.bucket===bucket),n=rows.length;
  return {bucket,n,minimumSampleMet:bucket!=='UNKNOWN'&&n>=50,flatMaePctPoints:mean(rows.map(p=>Math.abs(p.errors[0].flatErrorPctPoints))),growthMaePctPoints:growthBenchmark?mean(rows.map(p=>Math.abs(p.growthBenchmark.errorPctPoints))):null,metrics:models.map(modelId=>{const stable=!mixed.includes(modelId),a=rows.map(p=>p.errors.find(e=>e.modelId===modelId));return {modelId,n,stableConfiguration:stable,maePctPoints:stable?mean(a.map(x=>Math.abs(x.errorPctPoints))):null,directionRate:stable?mean(a.map(x=>Number(x.directionMatch))):null};})};
 });
 const regimeReview={policy:LOCAL_REGIME_POLICY,segments:regimeSegments,unknownCount:regimeSegments.find(s=>s.bucket==='UNKNOWN').n,calendarVerified:false,regimePredictionAccuracy:null,actualEvaluatedPairs:0};
 // Provisional threshold for descriptive review only; not proof of statistical sufficiency.
 return {n,...(version==="latest"?{revisionWindows}:{}),timing,directionSummaryByTime,regimeReview,...(growthBenchmark?{growthBenchmark}:{}),candidateCount:audit.length,audit,paired,metrics,mixedConfigurations:mixed,minimumSampleMet:n>=50,
  horizonDays,horizonBasis:'calendar-days',selectionRule:'earliest-supplied-window-reserved-before-completeness',candidateUniverse:'supplied-union-only',planPreregistrationVerified:false,version,mode:opts.mode,ticker:opts.ticker,
  independentlyVerified:false,calendarVerified:false,actualForecastCount:0,modelPromotionAllowed:false};
}

// Bounds after dropping one already paired window. No re-selection or
// fitting. Removing the largest gain minimizes the remaining mean.
export function pairedGainSensitivity(review,atIssueOnly=false){
 const sample=review.paired.filter(p=>!atIssueOnly||p.timing==='at-issue');
 const benchmarks=review.growthBenchmark?['flat','growth']:['flat'];
 return review.metrics.flatMap(m=>benchmarks.map(benchmark=>{
  const base={modelId:m.modelId,benchmark,n:sample.length,atIssueOnly};
  if(!m.stableConfiguration||!sample.length)return {...base,status:m.stableConfiguration?'empty':'mixed'};
  const points=sample.map(p=>{
   const x=p.errors.find(e=>e.modelId===m.modelId);
   const reference=benchmark==='growth'?p.growthBenchmark.errorPctPoints:x.flatErrorPctPoints;
   return {date:p.targetDate,gain:Math.abs(reference)-Math.abs(x.errorPctPoints)};
  });
  if(points.some(p=>!Number.isFinite(p.gain)))return {...base,status:'invalid'};
  const best=points.reduce((a,b)=>b.gain>a.gain?b:a);
  const worst=points.reduce((a,b)=>b.gain<a.gain?b:a);
  const avg=skip=>{
   const n=points.length-(skip?1:0);
   return points.reduce((s,p)=>p===skip?s:s+p.gain/n,0);
  };
  const n=points.length,better=points.filter(x=>x.gain>1e-9).length,worse=points.filter(x=>x.gain< -1e-9).length;
  const gain=avg(null),low=n>1?avg(best):null,high=n>1?avg(worst):null;
  if(![gain,low??0,high??0].every(Number.isFinite))return {...base,status:'invalid'};
  return {...base,status:'local',gain,better,worse,equal:n-better-worse,best,worst,low,high,
   signReversal:n>1&&low< -1e-9&&high>1e-9};
 }));
}

// Split the reserved sample, never select replacement windows after a split.
export function pairedConfigurationReview(review){
 const groups=new Map(),ids=new Map();
 for(const row of review.paired){
  const settings=row.errors.map(e=>JSON.stringify([e.modelId,identity(e)]));
  const labels=settings.map(key=>{
   if(!ids.has(key))ids.set(key,ids.size+1);
   return ids.get(key);
  });
  const key=JSON.stringify([row.timing,labels]);
  if(!groups.has(key))groups.set(key,{timing:row.timing,labels,rows:[]});
  groups.get(key).rows.push(row);
 }
 return Array.from(groups.values(),({timing,labels,rows})=>{
  const n=rows.length;
  const metrics=rows[0].errors.map(({modelId,modelVersion},i)=>{
   const errors=rows.map(p=>p.errors[i]);
   const base={modelId,modelVersion,setting:labels[i]};
   if(errors.some(e=>!Number.isFinite(e.errorPctPoints)))return {...base,status:'invalid'};
   const mae=mean(errors.map(e=>Math.abs(e.errorPctPoints)));
   function compare(benchmark){
    const gaps=rows.map((p,j)=>{
     const e=errors[j],ref=benchmark==='flat'?e.flatErrorPctPoints:p.growthBenchmark.errorPctPoints;
     return {baseDate:p.baseDate,targetDate:p.targetDate,gain:Math.abs(ref)-Math.abs(e.errorPctPoints),
      directionMatch:e.directionMatch,signedError:e.errorPctPoints,observedSign:p.observedSign};
    });
    if(gaps.some(x=>!Number.isFinite(x.gain)))return {benchmark,status:'invalid'};
    const losses=gaps.filter(x=>x.gain<0);
    const worst=losses.reduce((a,b)=>!a||b.gain<a.gain?b:a,null);
    const missed=losses.filter(x=>!x.directionMatch);
    const excess=a=>a.reduce((s,x)=>s-x.gain,0)/n;
    return {benchmark,status:'local',gain:mean(gaps.map(x=>x.gain)),worst,
     wins:gaps.filter(x=>x.gain>0).length,ties:gaps.filter(x=>x.gain===0).length,
     losses:losses.length,misses:missed.length,missCost:excess(missed),
     magnitudeCost:excess(losses.filter(x=>x.directionMatch)),
     saved:-excess(gaps.filter(x=>x.gain>0))};
   }
   return {...base,status:'local',mae,hits:errors.filter(e=>e.directionMatch).length,
    comparisons:review.growthBenchmark?[compare('flat'),compare('growth')]:[compare('flat')]};
  });
  return {timing,n,from:rows[0].baseDate,to:rows.at(-1).targetDate,metrics};
 });
}

// Intersect vintages only after reserving the latest common windows.
function revisionWindow(selected,original,raw,growthReturnPct){
 const {baseDate,targetDate,baseClose,mode}=original[0];
 const first=original.map(r=>raw.get(r.seriesId+'|1'));
 const hold=status=>({baseDate,targetDate,status});
 if(original.some(r=>r.version===1))return hold('unrevised');
 if(selected.some(r=>r.comparison.initialStatus!=='compared'))return hold('unavailable');
 if(first.some(f=>Date.parse(f.issuedAt)!==Date.parse(first[0].issuedAt)||
  Date.parse(f.inputAvailableThrough)!==Date.parse(first[0].inputAvailableThrough)))return hold('cutoff');
 if(mode==='declared-issued'&&selected.some(r=>!['at-issue','same-day'].includes(r.comparison.initialTiming)))return hold('late');
 const timing=mode==='historical-simulation'?'simulation':selected.every(r=>
  r.comparison.initialTiming==='at-issue'&&r.comparison.timing==='at-issue')?'at-issue':'same-day';
 const shift=Date.parse(original[0].inputAvailableThrough)-Date.parse(first[0].inputAvailableThrough);
 const flatSigned=100*selected[0].flatBaselineErrorPoints/baseClose;
 const benchmarks={flat:Math.abs(flatSigned)};
 if(growthReturnPct!==null)benchmarks.growth=Math.abs(growthReturnPct+flatSigned);
 const models=selected.map((r,i)=>{
  const f=first[i],latest=original[i];
  const initial=100*Math.abs(f.points.at(-1).value-r.points.at(-1).observed)/baseClose;
  const final=Math.abs(r.finalErrorReturnPctPoints);
  const misses=error=>error-benchmarks.flat>1e-9&&error-benchmarks.growth>1e-9;
  const transition=growthReturnPct===null?null:
   misses(initial)?(misses(final)?'persistent':'resolved'):(misses(final)?'new':'neither');
  return {modelId:r.modelId,initial,final,gain:initial-final,transition,
   settingChanged:identity(f)!==identity(latest),inputChanged:f.inputHash!==latest.inputHash};
 });
 if(models.some(m=>![m.initial,m.final].every(Number.isFinite))||
  !Object.values(benchmarks).every(Number.isFinite))return hold('invalid');
 return {baseDate,targetDate,status:'compared',timing,shiftHours:shift/3600000,models,benchmarks};
}

// Joint outcomes on the exact same windows. Do not pool simulations or delayed entries.
export function pairedBenchmarkOutcomes(review){
 if(!review.growthBenchmark)return [];
 const sign=g=>g>1e-9?'better':g< -1e-9?'worse':'equal';
 const out=[];
 for(const m of review.metrics){
  if(!m.stableConfiguration)continue;
  for(const timing of ['at-issue','same-day','simulation']){
   const cells=new Map();
   for(const p of review.paired){
    if(p.timing!==timing)continue;
    const e=p.errors.find(x=>x.modelId===m.modelId);
    const loss=Math.abs(e.errorPctPoints);
    const flatGain=Math.abs(e.flatErrorPctPoints)-loss,growthGain=Math.abs(p.growthBenchmark.errorPctPoints)-loss;
    req(Number.isFinite(flatGain)&&Number.isFinite(growthGain),'단순 기준 오차 확인');
    const flat=sign(flatGain),growth=sign(growthGain),key=flat+'|'+growth;
    if(!cells.has(key))cells.set(key,{flat,growth,windows:[]});
    // Losing to flat with the right nonzero direction implies an overshoot.
    const pattern=flat!=='worse'||growth!=='worse'?null:
     p.observedSign===0?'flatActual':e.directionMatch?'overshoot':'opposite';
    cells.get(key).windows.push({baseDate:p.baseDate,targetDate:p.targetDate,flatGain,growthGain,pattern,
     actualReturnPct:-e.flatErrorPctPoints||0,predictedReturnPct:e.errorPctPoints-e.flatErrorPctPoints});
   }
   if(!cells.size)continue;
   const groups=[...cells.values()];
   out.push({modelId:m.modelId,timing,n:groups.reduce((sum,c)=>sum+c.windows.length,0),
    betterBoth:cells.get('better|better')?.windows.length??0,worseBoth:cells.get('worse|worse')?.windows.length??0,groups});
  }
 }
 return out;
}

// Only classify a window when every selected model has an eligible result.
export function jointLossOverlap(review,outcomes=pairedBenchmarkOutcomes(review)){
 if(!outcomes.length||review.metrics.length<2||review.metrics.some(m=>!m.stableConfiguration))return [];
 const groups=new Map();
 for(const x of outcomes){
  if(!groups.has(x.timing))groups.set(x.timing,new Map());
  const windows=groups.get(x.timing);
  for(const c of x.groups)for(const w of c.windows){
   const key=w.baseDate+'|'+w.targetDate;
   if(!windows.has(key))windows.set(key,{baseDate:w.baseDate,targetDate:w.targetDate,models:new Set(),losses:[]});
   const row=windows.get(key);
   row.models.add(x.modelId);
   if(w.pattern)row.losses.push({modelId:x.modelId,pattern:w.pattern});
  }
 }
 const result=[];
 for(const [timing,windows] of groups){
  const rows=[];
  for(const {baseDate,targetDate,models,losses} of windows.values()){
   if(models.size!==review.metrics.length)continue;
   const kind=!losses.length?'none':losses.length===models.size?'all':losses.length===1?'one':'some';
   rows.push({baseDate,targetDate,kind,losses:losses.sort((a,b)=>a.modelId.localeCompare(b.modelId))});
  }
  rows.sort((a,b)=>a.baseDate.localeCompare(b.baseDate));
  if(rows.length)result.push({timing,rows,counts:Object.fromEntries(['all','some','one','none'].map(k=>[k,rows.filter(x=>x.kind===k).length]))});
 }
 return result;
}


// Each row represents a model and a window. Never pool different information sets.
export function revisionTransitionGroups(review){
 const groups=new Map();
 for(const w of review.revisionWindows??[]){
  if(w.status!=='compared')continue;
  const cutoff=w.shiftHours>0?'later':w.shiftHours<0?'earlier':'same';
  for(const m of w.models){
   if(!m.transition)continue;
   const key=JSON.stringify([m.modelId,w.timing,cutoff,m.settingChanged,m.inputChanged]);
   if(!groups.has(key))groups.set(key,{modelId:m.modelId,timing:w.timing,cutoff,
    settingChanged:m.settingChanged,inputChanged:m.inputChanged,
    counts:{resolved:0,new:0,persistent:0,neither:0},windows:[]});
   const g=groups.get(key);
   g.counts[m.transition]++;
   g.windows.push({baseDate:w.baseDate,targetDate:w.targetDate,shiftHours:w.shiftHours,transition:m.transition});
  }
 }
 return [...groups.values()];
}
