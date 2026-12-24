import {annualAssumptionReturn} from './phase2-forecast-paired.mjs';
// Local as-of comparison: institutions' supplied statements are not authenticated forecasts.
import {classifyLocalRegime,LOCAL_REGIME_POLICY,REGIME_BUCKETS} from './phase2-warning-regime.mjs';
import {readInstitutionPacket} from './phase2-institution-outlook.mjs';
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const utcDay=t=>new Date(instant(t)).toISOString().slice(0,10);
const span=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const mean=a=>{if(!a.length)return null;const sum=a.reduce((n,x)=>n+x,0);return Number.isFinite(sum)?sum/a.length:a.reduce((n,x)=>n+x/a.length,0);};
export function compareInstitutionForecasts(forecast,institution,opts){
 const {consent,asOf,ticker,mode,baseDate,targetDate,models,version,scenario,maxAgeDays}=opts;
 req(consent===true&&instant(asOf)!==null&&['NDX','SPX'].includes(ticker)&&['declared-issued','historical-simulation'].includes(mode)&&day(baseDate)&&day(targetDate)&&baseDate<targetDate&&['first','latest'].includes(version)&&Array.isArray(models)&&models.length<=6&&new Set(models).size===models.length&&typeof scenario==='string'&&scenario.length>0&&[0,7,30].includes(maxAgeDays),'비교 기준 확인');
 const d=readForecastReview(forecast,opts),records=readInstitutionPacket(institution,{consent});
 const r=reviewForecasts(forecast,{consent,asOf,ticker,mode,baseDate,version});
 return comparePrepared(d,records,r.rows,opts);
}
// Retrospective diagnostic only. Never use the earlier declaration to
// replace the selected publication or restore an excluded forecast pair.
function cutoffRevision(matching,f,base,actual,modelError,maxAgeDays){
 const current=matching[0],cutoff=instant(f.inputAvailableThrough);
 if(instant(current.publishedAt)<=cutoff)return null;
 const prior=matching.find(x=>instant(x.publishedAt)<=cutoff);
 if(!prior)return {status:'missing'};
 if(matching.filter(x=>instant(x.publishedAt)===instant(prior.publishedAt)).length!==1)
  return {status:'ambiguous'};
 if(span(utcDay(prior.publishedAt),utcDay(f.issuedAt))>maxAgeDays)return {status:'stale'};
 if(current.unit!==prior.unit||(current.scenarioCondition??null)!==(prior.scenarioCondition??null))return {status:'scope'};
 if(prior.unit==='return_pct'&&(prior.baseDate!==f.baseDate||prior.baseValue!==base.close||
    instant(base.availableAt)>instant(prior.publishedAt)))return {status:'baseline'};
 const target=x=>x.unit==='index_points'?x.value:base.close*(1+x.value/100);
 const before=target(prior),after=target(current);
 const error=v=>Math.abs(100*(v-actual)/base.close);
 const gain=error(before)-error(after);
 if(!Number.isFinite(gain)||!Number.isFinite(before)||before<=0)return {status:'invalid'};
 const sign=v=>Math.abs(v)<=1e-9?0:Math.sign(v);
 const lead=v=>sign(error(v)-Math.abs(modelError));
 return {status:'compared',publishedAt:prior.publishedAt,recordId:prior.id,before,after,gain,
  reversed:lead(before)*lead(after)<0,afterCutoffCount:matching.filter(x=>instant(x.publishedAt)>cutoff).length};
}
function comparePrepared(d,records,reviewRows,opts){
 const {asOf,ticker,mode,baseDate,targetDate,models,scenario,maxAgeDays}=opts;
 const scoped=records.filter(x=>x.ticker===ticker&&x.scenario===scenario&&instant(x.publishedAt)<=instant(asOf));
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
   const modelError=100*(modelPrediction-actual)/base.close,institutionError=100*(prediction-actual)/base.close,flatError=100*(base.close-actual)/base.close;
   if(![modelError,institutionError,flatError].every(Number.isFinite)){audit.push({...entry,status:'nonfinite-error'});continue;}
   const afterInput=instant(x.publishedAt)>instant(f.inputAvailableThrough);
   const delayed=instant(f.recordedAt)!==instant(f.issuedAt);
   const timing=afterInput?(delayed?'both':'lateStatement'):(delayed?'delayedRecord':'included');
   const revision=cutoffRevision(matching,f,base,actual,modelError,maxAgeDays);
   rows.push({...entry,timing,revision,inputThrough:f.inputAvailableThrough,recordedAt:f.recordedAt,recordId:x.id,sourceUrl:x.sourceUrl,publishedAt:x.publishedAt,seriesId:f.seriesId,issuedAt:f.issuedAt,ageDays:age,modelVersion:f.modelVersion,version:f.version,baseDate,targetDate,actual,modelPrediction,institutionPrediction:prediction,modelErrorPctPoints:modelError,institutionErrorPctPoints:institutionError,flatErrorPctPoints:flatError,absoluteErrorDifferencePctPoints:Math.abs(institutionError)-Math.abs(modelError),modelDirectionMatch:Math.sign(modelPrediction-base.close)===Math.sign(actual-base.close),institutionDirectionMatch:Math.sign(prediction-base.close)===Math.sign(actual-base.close)});
   audit.push({...entry,status:'paired'});
  }
 }
 const inputTiming={included:0,lateStatement:0,delayedRecord:0,both:0};
 for(const row of rows)inputTiming[row.timing]++;
 return {rows,audit,scenario,maxAgeDays,inputTiming,scopedGroupCount:groups.size,unresolvedPrecisionCount:scoped.filter(x=>x.precision!=='day').length,modelEligible:false,independentlyVerified:false,actualEvaluatedPairs:0,aggregateRankingAllowed:false};
}

// One explicitly selected institution/department, all selected models on identical windows.
// The candidate universe is the supplied union; absent-all-model windows are unobservable.
export function compareInstitutionCohort(forecast,institution,opts){
 const {consent,asOf,ticker,mode,models,version,scenario,maxAgeDays,groupId,institutionName,horizonDays,from,to}=opts;
 req(consent===true&&instant(asOf)!==null&&['NDX','SPX'].includes(ticker)&&mode==='declared-issued'&&['first','latest'].includes(version)&&Array.isArray(models)&&models.length>=1&&models.length<=6&&new Set(models).size===models.length&&models.every(x=>typeof x==='string')&&typeof scenario==='string'&&scenario.length>0&&typeof groupId==='string'&&typeof institutionName==='string'&&[0,7,30].includes(maxAgeDays)&&Number.isInteger(horizonDays)&&horizonDays>0&&horizonDays<=3660&&day(from)&&day(to)&&from<=to,'누적 비교 기준 확인');
 const d=readForecastReview(forecast,opts);
 const records=readInstitutionPacket(institution,{consent}).filter(x=>x.ticker===ticker&&x.scenario===scenario&&x.groupId===groupId&&x.institution===institutionName&&instant(x.publishedAt)<=instant(asOf));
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
     item.timing={
      publishedAt:r.rows[0].publishedAt,inputThrough:first.inputAvailableThrough,issuedAt:first.issuedAt,
      afterInput:instant(r.rows[0].publishedAt)>instant(first.inputAvailableThrough),
      delayed:f.filter(x=>instant(x.recordedAt)!==instant(x.issuedAt)).map(x=>x.modelId)
     };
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
 const timing=compareInputTiming(audit,paired,metrics);
 return {timing,n,candidateCount:audit.length,audit,paired,metrics,mixedConfigurations:mixed,minimumSampleMet:n>=50,groupId,institutionName,horizonDays,scenario,version,maxAgeDays,independentlyVerified:false,calendarVerified:false,planPreregistrationVerified:false,actualEvaluatedPairs:0,aggregateRankingAllowed:false};
}

// Declared single-feature addition, using the existing non-overlapping
// matched cohort. No actual training, authenticity, or causal proof.
export function reviewInstitutionContribution(forecast,institution,plan,opts){
 const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
 const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const id=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
 req(exact(plan,['format','baseline','augmented','feature','evidence'])&&plan.format==='INVESTLAB_INSTITUTION_ABLATION_LOCAL_V1','기여도 계획 형식 오류');
 const {baseline:a,augmented:b,feature}=plan;
 const valid=m=>exact(m,['id','version','parametersHash','recipeHash','trainingDataHash','trainingAvailableThrough','features'])&&id(m.id)&&id(m.version)&&[m.parametersHash,m.recipeHash,m.trainingDataHash].every(hash)&&instant(m.trainingAvailableThrough)!==null&&Array.isArray(m.features)&&m.features.length<=100&&m.features.every(id)&&new Set(m.features).size===m.features.length;
 req(valid(a)&&valid(b)&&a.id!==b.id&&a.recipeHash===b.recipeHash&&a.trainingDataHash===b.trainingDataHash&&instant(a.trainingAvailableThrough)===instant(b.trainingAvailableThrough),'동일 학습방법 및 자료 선언 필요');
 req(feature==='institution-outlook'&&!a.features.includes(feature)&&b.features.length===a.features.length+1&&b.features.includes(feature)&&a.features.every(x=>b.features.includes(x)),'기관 전망 단일 추가만 허용');
 const cohort=compareInstitutionCohort(forecast,institution,{...opts,models:[a.id,b.id]});
 const data=readForecastReview(forecast,opts),statements=readInstitutionPacket(institution,{consent:opts.consent});
 const raw=new Map(data.series.filter(series=>series[0].ticker===opts.ticker&&series[0].mode===opts.mode).map(series=>{const r=opts.version==='first'?series[0]:series.at(-1);return [JSON.stringify([r.modelId,r.baseDate,r.targetDate]),r];}));
 const evidence=new Map();
 req(Array.isArray(plan.evidence)&&plan.evidence.length<=cohort.candidateCount,'기여도 증거 범위 오류');
 const keys=new Set(cohort.audit.map(x=>x.baseDate+'|'+x.targetDate));
 for(const e of plan.evidence){
  req(exact(e,['baseDate','targetDate','recordId','availableAt','baselineInputHash','augmentedInputHash','commonInputHash'])&&day(e.baseDate)&&day(e.targetDate)&&typeof e.recordId==='string'&&e.recordId.length>0&&instant(e.availableAt)!==null&&instant(e.availableAt)<=instant(opts.asOf)&&[e.baselineInputHash,e.augmentedInputHash,e.commonInputHash].every(hash),'증거 식별/가용시점 오류');
  const k=e.baseDate+'|'+e.targetDate;req(keys.has(k)&&!evidence.has(k),'증거 범위 또는 중복 오류');evidence.set(k,e);
 }
 const paired=new Map(cohort.paired.map(x=>[x.baseDate+'|'+x.targetDate,x])),audit=[],included=[];
 for(const x of cohort.audit){
  const k=x.baseDate+'|'+x.targetDate,item={baseDate:x.baseDate,targetDate:x.targetDate,status:x.status,cohortDetails:x.details??[]};
  if(x.status==='paired'){
   const p=paired.get(k),e=evidence.get(k),f=raw.get(JSON.stringify([a.id,x.baseDate,x.targetDate])),g=raw.get(JSON.stringify([b.id,x.baseDate,x.targetDate]));
   const statement=statements.find(r=>r.id===p.recordId);
   if(f.modelVersion!==a.version||g.modelVersion!==b.version||f.parametersHash!==a.parametersHash||g.parametersHash!==b.parametersHash)item.status='configuration-mismatch';
   else if(instant(a.trainingAvailableThrough)>instant(f.inputAvailableThrough))item.status='training-after-cutoff';
   else if(!e)item.status='evidence-missing';
   else if(e.recordId!==p.recordId||!statement)item.status='statement-link-mismatch';
   else if(instant(statement.publishedAt)>instant(e.availableAt)||instant(e.availableAt)>instant(f.inputAvailableThrough))item.status='evidence-after-cutoff';
   else if(e.baselineInputHash!==f.inputHash||e.augmentedInputHash!==g.inputHash||e.baselineInputHash===e.augmentedInputHash)item.status='input-link-mismatch';
   else{
    const l=p.rows.find(r=>r.modelId===a.id),r=p.rows.find(r=>r.modelId===b.id);
    Object.assign(item,{status:'included',recordId:p.recordId,statementPublishedAt:statement.publishedAt,statementAvailableAt:e.availableAt,inputAvailableThrough:f.inputAvailableThrough,baselineSeriesId:f.seriesId,baselineForecastVersion:f.version,augmentedSeriesId:g.seriesId,augmentedForecastVersion:g.version,baselineAbsoluteError:Math.abs(l.modelErrorPctPoints),augmentedAbsoluteError:Math.abs(r.modelErrorPctPoints),baselineDirectionMatch:l.modelDirectionMatch,augmentedDirectionMatch:r.modelDirectionMatch});
    item.delayedModels=[...x.timing.delayed];
    item.delayedRoles=item.delayedModels.map(id=>id===a.id?'baseline':'augmented');
    item.improvementPctPoints=item.baselineAbsoluteError-item.augmentedAbsoluteError;included.push(item);
   }
  }
  audit.push(item);
 }
 const n=included.length,baselineMae=mean(included.map(x=>x.baselineAbsoluteError)),augmentedMae=mean(included.map(x=>x.augmentedAbsoluteError));
 const outcomeCounts={improved:included.filter(x=>x.improvementPctPoints>0).length,tied:included.filter(x=>x.improvementPctPoints===0).length,worsened:included.filter(x=>x.improvementPctPoints<0).length,bothHit:included.filter(x=>x.baselineDirectionMatch&&x.augmentedDirectionMatch).length,baselineOnly:included.filter(x=>x.baselineDirectionMatch&&!x.augmentedDirectionMatch).length,augmentedOnly:included.filter(x=>!x.baselineDirectionMatch&&x.augmentedDirectionMatch).length,neitherHit:included.filter(x=>!x.baselineDirectionMatch&&!x.augmentedDirectionMatch).length};
 // Subset only after eligibility and chronology have been fixed. Never replace a delayed pair.
 const simultaneous=included.filter(x=>!x.delayedModels.length);
 const improvementPctPoints=mean(included.map(x=>x.improvementPctPoints));
 const strictGain=mean(simultaneous.map(x=>x.improvementPctPoints));
 const recordingTiming={
  included:simultaneous.length,delayed:n-simultaneous.length,
  improvementPctPoints:strictGain,
  reversed:strictGain===null||improvementPctPoints===null?null:
   Math.abs(strictGain)>1e-9&&Math.abs(improvementPctPoints)>1e-9&&Math.sign(strictGain)!==Math.sign(improvementPctPoints)
 };
 return {recordingTiming,outcomeCounts,n,candidates:cohort.candidateCount,cohortPairs:cohort.n,selectedMaxAgeDays:opts.maxAgeDays,audit,baselineMaePctPoints:baselineMae,augmentedMaePctPoints:augmentedMae,improvementPctPoints,baselineDirectionRate:mean(included.map(x=>Number(x.baselineDirectionMatch))),augmentedDirectionRate:mean(included.map(x=>Number(x.augmentedDirectionMatch))),minimumSampleMet:n>=50&&n===cohort.candidateCount,independentlyVerified:false,trainingEquivalenceVerified:false,commonInputEquivalenceVerified:false,actualEvaluatedPairs:0,causalityVerified:false,modelPromotionAllowed:false};
}

// Exact calendar-day horizons, independently evaluated. No pooled score,
// conversion to trading sessions/months, or recommendation of a horizon.
export function reviewInstitutionContributionHorizons(forecast,institution,plan,opts){
 const {horizonsDays,...common}=opts;
 req(Array.isArray(horizonsDays)&&horizonsDays.length>=1&&horizonsDays.length<=10&&new Set(horizonsDays).size===horizonsDays.length&&horizonsDays.every(n=>Number.isInteger(n)&&n>=1&&n<=3660),'기간은 서로 다른 정확 달력일 1~3660일');
 req(!Object.hasOwn(common,'horizonDays'),'단일/복수 기간 혼합 금지');
 req(plan&&Array.isArray(plan.evidence),'기간별 증거 자료 필요');
 const days=[...horizonsDays].sort((a,b)=>a-b);
 const d=readForecastReview(forecast,common);
 // Every evidence row must belong to a requested target-date and horizon.
 // The single-horizon reviewer further checks cohort identity and duplicates.
 for(const e of plan.evidence)req(e&&day(e.baseDate)&&day(e.targetDate)&&days.includes(span(e.baseDate,e.targetDate))&&e.targetDate>=common.from&&e.targetDate<=common.to,'요청 기간 외 증거');
 const results=days.map(horizonDays=>{
  const evidence=plan.evidence.filter(e=>span(e.baseDate,e.targetDate)===horizonDays);
  const result=reviewInstitutionContribution(forecast,institution,{...plan,evidence},{...common,horizonDays});
  return {horizonDays,...result,coverageStatus:result.candidates===0?'no-candidates':result.n===0?'no-comparable-windows':result.n<50?'limited-sample':result.n!==result.candidates?'incomplete-coverage':'count-reference-met-unverified'};
 });
 // A period may overlap another period or reuse an outcome date. Counts
 // cannot be summed as independent samples. Expose overlaps descriptively.
 const windows=results.flatMap(r=>r.audit.filter(x=>x.status==='included').map(x=>({...x,horizonDays:r.horizonDays})));
 const overlappingPairs=[],commonTargetComparisons=[];
 for(let i=0;i<results.length;i++)for(let j=i+1;j<results.length;j++){
  const left=windows.filter(x=>x.horizonDays===results[i].horizonDays),right=windows.filter(x=>x.horizonDays===results[j].horizonDays);
  const sharedTargets=new Set(left.filter(x=>right.some(y=>y.targetDate===x.targetDate)).map(x=>x.targetDate)).size;
  const overlappingLeftWindows=left.filter(x=>right.some(y=>x.baseDate<y.targetDate&&y.baseDate<x.targetDate)).length;
  overlappingPairs.push({leftDays:results[i].horizonDays,rightDays:results[j].horizonDays,sharedTargets,overlappingLeftWindows});
  const leftAudit=new Map(results[i].audit.map(x=>[x.targetDate,x])),rightAudit=new Map(results[j].audit.map(x=>[x.targetDate,x]));
  const targets=[...new Set([...leftAudit.keys(),...rightAudit.keys()])].sort();
  const rows=targets.map(targetDate=>{const a=leftAudit.get(targetDate),b=rightAudit.get(targetDate),paired=a?.status==='included'&&b?.status==='included';const side=x=>({baseDate:x?.baseDate??null,status:x?.status??'missing-horizon',recordId:paired?x.recordId:null,baselineAbsoluteError:paired?x.baselineAbsoluteError:null,augmentedAbsoluteError:paired?x.augmentedAbsoluteError:null,improvementPctPoints:paired?x.improvementPctPoints:null});return {targetDate,paired,left:side(a),right:side(b)};});
  const paired=rows.filter(x=>x.paired),summarize=side=>({baselineMaePctPoints:mean(paired.map(x=>x[side].baselineAbsoluteError)),augmentedMaePctPoints:mean(paired.map(x=>x[side].augmentedAbsoluteError)),improvementPctPoints:mean(paired.map(x=>x[side].improvementPctPoints))});
  commonTargetComparisons.push({leftDays:results[i].horizonDays,rightDays:results[j].horizonDays,candidates:rows.length,n:paired.length,left:summarize('left'),right:summarize('right'),rows});
 }
 return {results,overlappingPairs,commonTargetComparisons,declaredForecastSeries:d.series.length,calendarUnit:'calendar-days',tradingCalendarVerified:false,crossHorizonIndependent:false,pooledScore:null,recommendedHorizon:null,actualEvaluatedPairs:0,independentlyVerified:false,modelPromotionAllowed:false};
}

// Classify only included paired research windows by history through their
// common base day and availability cutoff. Unknown remains a separate bucket.
export function segmentInstitutionContributionByRegime(forecast,plan,review,opts){
 const data=readForecastReview(forecast,opts);
 const observations=data.observations.filter(x=>x.ticker===opts.ticker).sort((a,b)=>a.date.localeCompare(b.date));
 const raw=new Map(data.series.filter(a=>a[0].ticker===opts.ticker&&a[0].mode===opts.mode&&a[0].modelId===plan.baseline.id).map(a=>{const f=opts.version==='first'?a[0]:a.at(-1);return [f.baseDate+'|'+f.targetDate,f];}));
 const assignments=[];
 for(const row of review.audit.filter(x=>x.status==='included')){
  const f=raw.get(row.baseDate+'|'+row.targetDate);
  req(f,'기여도 기준 예측 누락');
  const past=observations.filter(o=>o.date<=row.baseDate).slice(-61);
  const gap=past.some((o,i)=>i>0&&span(past[i-1].date,o.date)>7);
  const classified=gap?{bucket:'UNKNOWN',reason:'history-gap',trendReturnPct:null,volPct:null,historyFrom:null,historyThrough:null}:classifyLocalRegime(observations,{anchor:row.baseDate,inputAvailableThrough:f.inputAvailableThrough});
  assignments.push({...row,...classified});
 }
 const segments=REGIME_BUCKETS.map(bucket=>{
  const rows=assignments.filter(x=>x.bucket===bucket),n=rows.length;
  return {bucket,n,baselineMaePctPoints:mean(rows.map(x=>x.baselineAbsoluteError)),augmentedMaePctPoints:mean(rows.map(x=>x.augmentedAbsoluteError)),improvementPctPoints:mean(rows.map(x=>x.improvementPctPoints)),baselineDirectionRate:mean(rows.map(x=>Number(x.baselineDirectionMatch))),augmentedDirectionRate:mean(rows.map(x=>Number(x.augmentedDirectionMatch))),minimumSampleMet:bucket!=='UNKNOWN'&&n>=50};
 });
 const unknownCount=assignments.filter(x=>x.bucket==='UNKNOWN').length;
 return {policy:LOCAL_REGIME_POLICY,segments,assignments,pairedCount:review.n,classifiedCount:assignments.length-unknownCount,unknownCount,calendarVerified:false,historicalAvailabilityVerified:false,regimeGeneralizationVerified:false,actualEvaluatedPairs:0,modelPromotionAllowed:false};
}

// Publication age at the declared model input cutoff, not at the outcome.
// Availability and publication timestamps are supplied evidence only.
export function segmentInstitutionContributionByAge(review){
 const bands=[{id:'0-24h',max:24},{id:'24-168h',max:168},{id:'168-720h',max:720},{id:'720h+',max:Infinity}];
 const assignments=review.audit.filter(x=>x.status==='included').map(x=>{
  const published=instant(x.statementPublishedAt),available=instant(x.statementAvailableAt),cutoff=instant(x.inputAvailableThrough);
  req(published!==null&&available!==null&&cutoff!==null&&published<=available&&available<=cutoff,'발표/가용/입력 시점 연결 오류');
  const ageHours=(cutoff-published)/3600000,availableAgeHours=(cutoff-available)/3600000,availabilityDelayHours=(available-published)/3600000;
  return {...x,ageHours,availableAgeHours,availabilityDelayHours,band:bands.find(b=>ageHours<=b.max).id};
 });
 const segments=bands.map(b=>{
  const rows=assignments.filter(x=>x.band===b.id),n=rows.length;
  return {id:b.id,n,baselineMaePctPoints:mean(rows.map(x=>x.baselineAbsoluteError)),augmentedMaePctPoints:mean(rows.map(x=>x.augmentedAbsoluteError)),improvementPctPoints:mean(rows.map(x=>x.improvementPctPoints)),baselineDirectionRate:mean(rows.map(x=>Number(x.baselineDirectionMatch))),augmentedDirectionRate:mean(rows.map(x=>Number(x.augmentedDirectionMatch))),meanAvailabilityDelayHours:mean(rows.map(x=>x.availabilityDelayHours)),minimumSampleMet:n>=50};
 });
 const staleExcluded=review.audit.filter(x=>x.status==='unpaired'&&x.cohortDetails?.some(d=>d.status==='stale')).length;
 return {segments,assignments,pairedCount:assignments.length,candidateCount:review.candidates,staleExcluded,selectedMaxAgeDays:review.selectedMaxAgeDays,independentlyVerified:false,availabilityVerified:false,validityPeriodVerified:false,recommendedMaxAgeDays:null,actualEvaluatedPairs:0,modelPromotionAllowed:false};
}

// Keep each originally chosen statement. Do not search for an older
// replacement when its publication falls after the common input cutoff.
// A shared institution release is one event regardless of model count.
// Keep the diagnostic outside the strict sample, even when earlier data exist.
function cutoffWindows(paired){
 const reasons={},events=[];
 let improved=0,worsened=0,tied=0;
 for(const window of paired){
  const first=window.rows[0],revision=first.revision;
  if(!revision)continue;
  const delayed=window.rows.filter(r=>instant(r.issuedAt)!==instant(r.recordedAt)).map(r=>r.modelId);
  const event={baseDate:window.baseDate,targetDate:window.targetDate,delayed,status:revision.status};
  events.push(event);
  if(revision.status!=='compared'){
   reasons[revision.status]=(reasons[revision.status]??0)+1;
   continue;
  }
  const {gain,before,after,publishedAt,afterCutoffCount}=revision;
  if(Math.abs(gain)<=1e-9)tied++;
  else if(gain>0)improved++;
  else worsened++;
  Object.assign(event,{gain,before,after,publishedAt,afterCutoffCount,
   selectedAt:first.publishedAt,inputThrough:first.inputThrough,
   reversals:window.rows.filter(r=>r.revision.reversed).map(r=>r.modelId)});
 }
 return {events,reasons,improved,worsened,tied,compared:improved+worsened+tied};
}
function compareInputTiming(audit,paired,metrics){
 const counts={included:0,lateStatement:0,delayedRecord:0,both:0};
 const windows=audit.filter(x=>x.status==='paired').map(({baseDate,targetDate,timing:t})=>{
  const status=t.afterInput?(t.delayed.length?'both':'lateStatement'):(t.delayed.length?'delayedRecord':'included');
  counts[status]++;
  return {baseDate,targetDate,...t,status};
 });
 const inside=new Set(windows.filter(w=>w.status==='included').map(w=>w.baseDate));
 const selected=paired.filter(x=>inside.has(x.baseDate));
 const comparisons=metrics.map(m=>{
  const modelId=m.modelId;
  // A small subset must not override a configuration hold on the parent set.
  if(!m.stableConfiguration||!selected.length)
   return {modelId,reason:m.stableConfiguration?'empty':'mixed',stats:null};
  const rows=selected.map(p=>p.rows.find(x=>x.modelId===modelId));
  const accuracy={modelOnly:0,institutionOnly:0,both:0,neither:0};
  const smaller={model:0,institution:0,equal:0};
  for(const r of rows){
   const diff=r.absoluteErrorDifferencePctPoints;
   smaller[Math.abs(diff)<=1e-9?'equal':diff>0?'model':'institution']++;
   accuracy[r.modelDirectionMatch?(r.institutionDirectionMatch?'both':'modelOnly'):
    r.institutionDirectionMatch?'institutionOnly':'neither']++;
  }
  const model=mean(rows.map(r=>Math.abs(r.modelErrorPctPoints)));
  const institution=mean(rows.map(r=>Math.abs(r.institutionErrorPctPoints)));
  return {modelId,reason:null,stats:{n:rows.length,model,institution,
   improvement:institution-model,flat:mean(rows.map(r=>Math.abs(r.flatErrorPctPoints))),
   smaller,accuracy,directionDifference:100*(accuracy.modelOnly-accuracy.institutionOnly)/rows.length}};
 });
 const excluded={};
 for(const x of audit)if(x.status!=='paired')excluded[x.status]=(excluded[x.status]??0)+1;
 const sensitivity=metrics.map((m,i)=>{
  const {modelId}=m,strict=comparisons[i].stats;
  if(!strict||!m.stableConfiguration)return {modelId,change:null};
  const direction=100*(m.modelDirectionRate-m.institutionDirectionRate);
  const change=(full,filtered)=>{
   const sign=x=>Math.abs(x)<=1e-9?0:Math.sign(x);
   return {full,filtered,difference:filtered-full,reversed:sign(full)*sign(filtered)<0};
  };
  return {modelId,change:{error:change(m.improvementPctPoints,strict.improvement),
   direction:change(direction,strict.directionDifference)}};
 });
 return {cutoff:cutoffWindows(paired),counts,windows,comparisons,excluded,sensitivity,availabilityVerified:false,aggregateRankingAllowed:false};
}

// Reuse the strict, non-overlapping selection. No backfill after a model
// misses a cutoff and no pooling versions across incomparable settings.
export function institutionBenchmarkPairs(cohort,annualGrowthPct=null){
 const expected=annualGrowthPct===null?0:annualAssumptionReturn(annualGrowthPct,cohort.horizonDays);
 const keys=new Set(cohort.timing.windows.filter(w=>w.status==='included').map(w=>w.baseDate+'|'+w.targetDate));
 const windows=cohort.paired.filter(p=>keys.has(p.baseDate+'|'+p.targetDate));
 return cohort.timing.comparisons.map(({modelId,stats,reason})=>{
  if(!stats)return {modelId,reason,summary:null};
  req(windows.length===stats.n&&keys.size===stats.n,'공통 비교 기간 확인');
  const counts={both:0,modelOnly:0,institutionOnly:0,neither:0};
  const rows=windows.map(p=>{
   const r=p.rows.find(x=>x.modelId===modelId);
   const baseline=Math.abs(r.flatErrorPctPoints+expected);
   const own=baseline-Math.abs(r.modelErrorPctPoints),external=baseline-Math.abs(r.institutionErrorPctPoints);
   const result=own>1e-9?(external>1e-9?'both':'modelOnly'):(external>1e-9?'institutionOnly':'neither');
   counts[result]++;
   return {baseDate:p.baseDate,targetDate:p.targetDate,baseline,own,external,result,
    observed:-r.flatErrorPctPoints||0,ownError:r.modelErrorPctPoints,externalError:r.institutionErrorPctPoints,
    ownHit:r.modelDirectionMatch,externalHit:r.institutionDirectionMatch};
  });
  return {modelId,reason:null,summary:{expected,n:rows.length,counts,rows,
   modelLosses:benchmarkLosses(rows,'own','ownHit'),
   institutionLosses:benchmarkLosses(rows,'external','externalHit'),
   bothWorse:rows.filter(x=>x.own< -1e-9&&x.external< -1e-9).length,
   mae:mean(rows.map(x=>x.baseline)),own:mean(rows.map(x=>x.own)),external:mean(rows.map(x=>x.external))}};
 });
}

// Keep magnitude errors separate from directional misses. The two
// forecasts can miss on different windows despite identical average loss.
function benchmarkLosses(rows,field,hit){
 const result={improved:0,tied:0,directionMiss:0,magnitudeMiss:0,worst:null};
 for(const row of rows){
  const gain=row[field];
  if(gain>1e-9){result.improved++;continue;}
  if(gain>=-1e-9){result.tied++;continue;}
  result[row[hit]?'magnitudeMiss':'directionMiss']++;
  if(!result.worst||-gain>result.worst.excess){
   result.worst={baseDate:row.baseDate,targetDate:row.targetDate,excess:-gain,matched:row[hit],
    observed:row.observed,error:row[field+'Error']};
  }
 }
 return result;
}
