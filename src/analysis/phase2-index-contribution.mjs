// Declared single-feature index forecast ablation; local descriptive review only.
import {readForecastReview} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const utcDay=t=>new Date(instant(t)).toISOString().slice(0,10);
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const difference=(a,b)=>a===null||b===null?null:a-b;
export function reviewIndexContribution(forecast,p,opts={}){
 const d=readForecastReview(forecast,opts),now=instant(opts.asOf);
 req(exact(p,['format','plan','signal','baseline','augmented','windows'])&&p.format==='INVESTLAB_INDEX_ABLATION_LOCAL_V1','지수 기여도 자료 형식 오류');
 const q=p.plan,s=p.signal,a=p.baseline,b=p.augmented;
 req(exact(q,['ticker','mode','version','horizonDays'])&&['NDX','SPX'].includes(q.ticker)&&['declared-issued','historical-simulation'].includes(q.mode)&&['first','latest'].includes(q.version)&&Number.isInteger(q.horizonDays)&&q.horizonDays>=1&&q.horizonDays<=3660,'평가 기준 오류');
 req(exact(s,['id','label','definitionHash'])&&id(s.id)&&typeof s.label==='string'&&s.label.trim()===s.label&&s.label.length>0&&s.label.length<=100&&hash(s.definitionHash),'지표 정의 오류');
 const variant=m=>exact(m,['id','version','parametersHash','recipeHash','trainingDataHash','trainingAvailableThrough','features'])&&id(m.id)&&id(m.version)&&[m.parametersHash,m.recipeHash,m.trainingDataHash].every(hash)&&instant(m.trainingAvailableThrough)!==null&&instant(m.trainingAvailableThrough)<=now&&Array.isArray(m.features)&&m.features.length<=100&&m.features.every(id)&&new Set(m.features).size===m.features.length;
 req(variant(a)&&variant(b)&&a.id!==b.id&&a.recipeHash===b.recipeHash&&a.trainingDataHash===b.trainingDataHash&&instant(a.trainingAvailableThrough)===instant(b.trainingAvailableThrough),'동일 학습자료/방법 선언 필요');
 req(!a.features.includes(s.id)&&b.features.includes(s.id)&&b.features.length===a.features.length+1&&a.features.every(x=>b.features.includes(x)),'단일 지표 추가만 허용');
 req(Array.isArray(p.windows)&&p.windows.length<=1000,'평가 계획 범위 오류');
 const groups=new Map(),observations=new Map(d.observations.filter(o=>o.ticker===q.ticker).map(o=>[o.date,o]));
 for(const series of d.series){
  const f=q.version==='first'?series[0]:series.at(-1);
  if(f.ticker!==q.ticker||f.mode!==q.mode||![a.id,b.id].includes(f.modelId))continue;
  const key=f.baseDate+'|'+f.targetDate+'|'+f.modelId,arr=groups.get(key)??[];arr.push(f);groups.set(key,arr);
 }
 let prev='',reservedEnd='';const audit=[],targets=[],paths=[];
 for(const w of p.windows){
  req(exact(w,['baseDate','targetDate','issuedAt','inputAvailableThrough','pathDates','evidence'])&&day(w.baseDate)&&day(w.targetDate)&&w.baseDate>prev&&(Date.parse(w.targetDate)-Date.parse(w.baseDate))/86400000===q.horizonDays&&instant(w.issuedAt)!==null&&instant(w.inputAvailableThrough)!==null&&instant(w.inputAvailableThrough)<=instant(w.issuedAt)&&instant(w.issuedAt)<=now&&utcDay(w.issuedAt)>=w.baseDate&&utcDay(w.issuedAt)<w.targetDate,'평가 계획 시점/기간 오류');
  prev=w.baseDate;
  req(Array.isArray(w.pathDates)&&w.pathDates.length>=1&&w.pathDates.length<=1000&&w.pathDates.at(-1)===w.targetDate&&w.pathDates.every((x,i)=>day(x)&&x>(i?w.pathDates[i-1]:utcDay(w.issuedAt))&&x<=w.targetDate),'계획 경로일 오류');
  const e=w.evidence;
  req(e===null||exact(e,['definitionHash','availableAt','evidenceHash','sourceRef','baselineInputHash','augmentedInputHash','commonInputHash','state'])&&e.definitionHash===s.definitionHash&&instant(e.availableAt)!==null&&instant(e.availableAt)<=now&&[e.evidenceHash,e.baselineInputHash,e.augmentedInputHash,e.commonInputHash].every(hash)&&id(e.sourceRef)&&typeof e.state==='boolean','지표 증거 오류');
  const r={baseDate:w.baseDate,targetDate:w.targetDate,status:null,pathStatus:'not-evaluated',plannedPoints:w.pathDates.length,comparedPoints:0,state:null};
  const add=status=>{r.status=status;audit.push(r);};
  if(w.baseDate<reservedEnd){add('overlap');continue;}reservedEnd=w.targetDate;
  if(w.targetDate>=utcDay(opts.asOf)){add('pending');continue;}
  const g=[a,b].map(m=>groups.get(w.baseDate+'|'+w.targetDate+'|'+m.id)??[]);
  if(g.some(x=>x.length>1)){add('duplicate-model');continue;}
  if(g.some(x=>!x.length)){add('missing-model');continue;}
  const [x,y]=g.map(v=>v[0]),base=observations.get(w.baseDate),target=observations.get(w.targetDate);
  if([x,y].some((f,i)=>f.modelVersion!==[a,b][i].version||f.parametersHash!==[a,b][i].parametersHash)){add('configuration-mismatch');continue;}
  if([x,y].some(f=>instant(f.issuedAt)!==instant(w.issuedAt)||instant(f.inputAvailableThrough)!==instant(w.inputAvailableThrough))){add('cutoff-mismatch');continue;}
  if(q.mode==='declared-issued'&&[x,y].some(f=>utcDay(f.recordedAt)>=w.pathDates[0])){add('late-recording');continue;}
  if(!base||!target||x.baseClose!==base.close||y.baseClose!==base.close||instant(base.availableAt)>instant(w.inputAvailableThrough)){add('observation-unconfirmed');continue;}
  if(instant(a.trainingAvailableThrough)>instant(w.inputAvailableThrough)){add('training-after-cutoff');continue;}
  if(!e){add('evidence-missing');continue;}
  if(instant(e.availableAt)>instant(w.inputAvailableThrough)){add('evidence-after-cutoff');continue;}
  if(e.baselineInputHash!==x.inputHash||e.augmentedInputHash!==y.inputHash){add('input-link-mismatch');continue;}
  const error=(value,obs)=>100*(value-obs.close)/base.close;
  const v=x.points.at(-1).value,z=y.points.at(-1).value;
  r.state=e.state;r.baselineError=error(v,target);r.augmentedError=error(z,target);r.flatError=error(base.close,target);
  r.baselineDirection=Math.sign(v-base.close)===Math.sign(target.close-base.close);
  r.augmentedDirection=Math.sign(z-base.close)===Math.sign(target.close-base.close);
  targets.push(r);
  const xm=new Map(x.points.map(p=>[p.date,p.value])),ym=new Map(y.points.map(p=>[p.date,p.value]));
  const gaps={baseline:0,augmented:0,observation:0};
  r.firstGap=null;
  for(const date of w.pathDates){
   const missing=[];
   if(!xm.has(date))missing.push('baseline');
   if(!ym.has(date))missing.push('augmented');
   if(!observations.has(date))missing.push('observation');
   if(!missing.length){r.comparedPoints++;continue;}
   for(const key of missing)gaps[key]++;
   r.firstGap??={date,missing};
  }
  r.gaps=gaps;
  // Path metric requires the entire declared schedule and at least one intermediate point.
  if(w.pathDates.length<2)r.pathStatus='target-only';
  else if(r.comparedPoints!==w.pathDates.length)r.pathStatus='incomplete-path';
  else{
   r.pathStatus='complete-path';
   r.baselinePathMae=mean(w.pathDates.map(t=>Math.abs(error(xm.get(t),observations.get(t)))));
   r.augmentedPathMae=mean(w.pathDates.map(t=>Math.abs(error(ym.get(t),observations.get(t)))));
   paths.push(r);
  }
  add('included');
 }
 const targetSummary=rows=>{const baselineMae=mean(rows.map(r=>Math.abs(r.baselineError))),augmentedMae=mean(rows.map(r=>Math.abs(r.augmentedError)));return {n:rows.length,baselineMae,augmentedMae,maeReduction:difference(baselineMae,augmentedMae),flatMae:mean(rows.map(r=>Math.abs(r.flatError))),baselineBias:mean(rows.map(r=>r.baselineError)),augmentedBias:mean(rows.map(r=>r.augmentedError)),baselineDirectionRate:mean(rows.map(r=>Number(r.baselineDirection))),augmentedDirectionRate:mean(rows.map(r=>Number(r.augmentedDirection)))};};
 const baselinePathMae=mean(paths.map(r=>r.baselinePathMae)),augmentedPathMae=mean(paths.map(r=>r.augmentedPathMae));
 return {ticker:q.ticker,mode:q.mode,version:q.version,horizonDays:q.horizonDays,signal:s,baselineId:a.id,augmentedId:b.id,plannedCount:p.windows.length,target:targetSummary(targets),path:{n:paths.length,baselineMae:baselinePathMae,augmentedMae:augmentedPathMae,maeReduction:difference(baselinePathMae,augmentedPathMae)},states:[true,false].map(state=>({state,...targetSummary(targets.filter(r=>r.state===state))})),audit,minimumSampleMet:targets.length>=50&&targets.length===p.windows.length,independentlyVerified:false,trainingEquivalenceVerified:false,planPreregistrationVerified:false,calendarVerified:false,causalityVerified:false,actualEvaluatedWindows:0,modelPromotionAllowed:false};
}
