// Compare two caller-supplied, validated local snapshots. This is not an immutable archive or proof of issuance.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {readForecastReview} from './phase2-forecast-review.mjs';
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const rows=data=>data.series.flat();
const forecastKey=x=>x.seriesId+'|'+x.version;
const observationKey=x=>x.ticker+'|'+x.date;
function compare(oldRows,newRows,key,identify){
 const oldMap=new Map(oldRows.map(x=>[key(x),x])),newMap=new Map(newRows.map(x=>[key(x),x]));
 const audit=[];
 for(const [k,x] of oldMap){const y=newMap.get(k);audit.push({...identify(x),status:!y?'missing':same(x,y)?'unchanged':'changed',changedFields:y?Object.keys(x).filter(f=>!same(x[f],y[f])).sort():[]});}
 for(const [k,x] of newMap)if(!oldMap.has(k))audit.push({...identify(x),status:'added',changedFields:[]});
 const counts=Object.fromEntries(['unchanged','changed','missing','added'].map(s=>[s,audit.filter(x=>x.status===s).length]));
 return {priorCount:oldRows.length,currentCount:newRows.length,counts,audit};
}
// An appended version is a continuation only when every earlier version survives unchanged.
function compareSeries(a,b,audit){
 const index=data=>new Map(data.series.map(group=>[group[0].seriesId,group]));
 const old=index(a),current=index(b);
 const changed=new Set(audit.filter(x=>x.status==='changed').map(x=>x.seriesId));
 const series=[];
 for(const seriesId of [...new Set([...old.keys(),...current.keys()])].sort()){
  const before=old.get(seriesId)??[],after=current.get(seriesId)??[];
  const priorMode=before[0]?.mode??null,currentMode=after[0]?.mode??null;
  const modeChanged=!!(priorMode&&currentMode&&priorMode!==currentMode);
  const status=!before.length?'new':!after.length?'missing':changed.has(seriesId)?'rewritten':
   before.length>after.length?'shortened':before.length<after.length?'extended':'same';
  const additions=after.slice(before.length).map((r,i)=>{
   const prev=after[before.length+i-1];
   return {version:r.version,issuedAt:r.issuedAt,recordedAt:r.recordedAt,modelVersion:r.modelVersion,
    path:status==="extended"?revisionPath(prev,r):null,
    previousModelVersion:prev?.modelVersion??null,
    parametersChanged:prev?prev.parametersHash!==r.parametersHash:null,inputChanged:prev?prev.inputHash!==r.inputHash:null};
  });
  series.push({seriesId,priorMode,currentMode,modeChanged,status,priorVersions:before.length,currentVersions:after.length,additions});
 }
 const count=status=>series.filter(s=>s.status===status).length;
 return {series,extended:count('extended'),newSeries:count('new'),conflicts:count('rewritten')+count('shortened')+count('missing'),
  modeChanges:series.filter(s=>s.modeChanged).length,
  preservedExtensions:series.filter(s=>s.status==='extended').reduce((n,s)=>n+s.additions.length,0)};
}

export function compareForecastSnapshots(prior,current,{consent=false,asOf}={}){
 const a=readForecastReview(prior,{consent,asOf}),b=readForecastReview(current,{consent,asOf});
 const forecast=compare(rows(a),rows(b),forecastKey,x=>({seriesId:x.seriesId,version:x.version,mode:x.mode,ticker:x.ticker}));
 const observation=compare(a.observations,b.observations,observationKey,x=>({ticker:x.ticker,date:x.date}));
 const first=forecast.audit.filter(x=>x.version===1&&x.status!=='added'),modes=['declared-issued','historical-simulation'].map(mode=>({mode,unchanged:forecast.audit.filter(x=>x.mode===mode&&x.status==='unchanged').length,changed:forecast.audit.filter(x=>x.mode===mode&&x.status==='changed').length,missing:forecast.audit.filter(x=>x.mode===mode&&x.status==='missing').length,added:forecast.audit.filter(x=>x.mode===mode&&x.status==='added').length}));
 const lineage=compareSeries(a,b,forecast.audit);
 return {pathEdits:pathEdits(a,b,forecast.audit),impact:observationImpact(a,b,forecast,observation,asOf),forecast,observation,modes,lineage,modelChanges:modelChanges(b,lineage),priorFirstCount:first.length,retainedFirstCount:first.filter(x=>x.status==='unchanged').length,priorForecastContentRetained:forecast.priorCount>0&&forecast.counts.changed===0&&forecast.counts.missing===0,
 priorObservationContentRetained:observation.priorCount>0&&observation.counts.changed===0&&observation.counts.missing===0,independentlyVerified:false,immutableArchive:false,chronologyVerified:false,actualForecastCount:0,modelPromotionAllowed:false};
}

// Only identical forecast versions isolate the effect of an observation edit.
// Both files are evaluated at the same review instant, not their presumed creation dates.
function observationImpact(prior,current,forecast,observation,asOf){
 const changed=new Map(observation.audit.filter(x=>x.status!=='unchanged').map(x=>[observationKey(x),x]));
 if(!changed.size)return [];
 const index=d=>new Map(d.observations.map(x=>[observationKey(x),x]));
 const a=index(prior),b=index(current);
 const retained=new Set(forecast.audit.filter(x=>x.status==='unchanged').map(forecastKey));
 const cutoff=new Date(instant(asOf)).toISOString().slice(0,10);
 const result=[];
 for(const f of rows(prior)){
  if(!retained.has(forecastKey(f)))continue;
  const base=f.ticker+'|'+f.baseDate,target=f.ticker+'|'+f.targetDate;
  if(!changed.has(base)&&!changed.has(target))continue;
  const evaluate=data=>{
   const origin=data.get(base),last=data.get(target);
   const state={base:origin?.close??null,close:last?.close??null,error:null,hit:null};
   if(!origin||origin.close!==f.baseClose||instant(origin.availableAt)>instant(f.inputAvailableThrough))
    return {...state,status:'baseline'};
   if(f.targetDate>=cutoff)return {...state,status:'pending'};
   if(!last)return {...state,status:'missing'};
   if(f.mode==='declared-issued'&&instant(f.recordedAt)>=instant(last.availableAt))
    return {...state,status:'retrospective'};
   const prediction=f.points.at(-1).value,error=Math.abs(100*(prediction-last.close)/origin.close);
   if(!Number.isFinite(error))return {...state,status:'invalid'};
   return {...state,status:'available',error,hit:Math.sign(prediction-origin.close)===Math.sign(last.close-origin.close)};
  };
  const before=evaluate(a),after=evaluate(b);
  const comparable=before.error!==null&&after.error!==null;
  let flatComparison=null;
  if(comparable){
   // Positive values mean less absolute error than predicting the base close.
   const gain=x=>{
    const flat=Math.abs(x.close-f.baseClose),model=Math.abs(x.close-f.points.at(-1).value);
    const diff=flat-model;
    const pct=100*(diff/f.baseClose);
    return Math.abs(pct)<=1e-9?0:pct; // Same tie band as the paired benchmark grid.
   };
   const left=gain(before),right=gain(after);
   if(Number.isFinite(left)&&Number.isFinite(right))
    flatComparison={before:left,after:right,reversal:(left<0&&right>0)||(left>0&&right<0)};
  }
  result.push({flatComparison,seriesId:f.seriesId,version:f.version,mode:f.mode,ticker:f.ticker,baseDate:f.baseDate,targetDate:f.targetDate,
   baseChange:changed.get(base)??null,targetChange:changed.get(target)??null,before,after,
   errorChange:comparable?after.error-before.error:null,directionChanged:comparable?before.hit!==after.hit:null});
 }
 return result;
}

// A newly appended revision never counts as an edit of the old path.
function pathEdits(prior,current,audit){
 const index=data=>new Map(rows(data).map(x=>[forecastKey(x),x]));
 const a=index(prior),b=index(current),edits=[];
 const scope=['ticker','modelId','mode','baseDate','baseClose','targetDate'];
 const dates=r=>new Map(r.points.map(p=>[p.date,p.value]));
 for(const x of audit){
  if(!x.changedFields.includes('points'))continue;
  const prev=a.get(forecastKey(x)),next=b.get(forecastKey(x));
  const blocked=scope.filter(k=>prev[k]!==next[k]);
  const changes=[];
  if(!blocked.length){
   const before=dates(prev),after=dates(next);
   for(const date of [...new Set([...before.keys(),...after.keys()])].sort()){
    const from=before.get(date)??null,to=after.get(date)??null;
    if(from===to)continue;
    changes.push({date,target:date===prev.targetDate,from,to,
     kind:from===null?'added':to===null?'removed':'modified',
     delta:from===null||to===null?null:to-from});
   }
  }
  edits.push({seriesId:x.seriesId,version:x.version,ticker:x.ticker,mode:x.mode,blocked,changes});
 }
 return edits;
}

// A valid extension can omit elapsed dates. Compare only common future points,
// using UTC issuance day as in readForecastReview. No interpolation or scoring.
function revisionPath(prev,next){
 const day=new Date(instant(next.issuedAt)).toISOString().slice(0,10);
 const future=new Map(prev.points.filter(p=>p.date>day).map(p=>[p.date,p.value]));
 const common=[];
 for(const {date,value} of next.points){
  if(!future.has(date))continue;
  const from=future.get(date);
  common.push({date,from,to:value,delta:value-from,target:date===next.targetDate});
 }
 const up=common.filter(c=>c.delta>0).length,down=common.filter(c=>c.delta<0).length;
 return {elapsed:prev.points.length-future.size,priorOnly:future.size-common.length,
  currentOnly:next.points.length-common.length,common,up,down,flat:common.length-up-down,
  targetDelta:common.at(-1).delta};
}


function modelChanges(data,lineage){
 const retained=new Map(lineage.series.filter(s=>s.status==='same'||s.status==='extended').map(s=>[s.seriesId,s.priorVersions]));
 const changes=[];
 for(const group of data.series){
  const {seriesId,ticker,modelId,mode}=group[0];
  if(!retained.has(seriesId))continue;
  for(let i=1;i<group.length;i++){
   const a=group[i-1],b=group[i];
   const label=a.modelVersion!==b.modelVersion,settings=a.parametersHash!==b.parametersHash;
   if(!label&&!settings)continue;
   changes.push({seriesId,ticker,modelId,mode,version:b.version,appended:b.version>retained.get(seriesId),
    issuedAt:b.issuedAt,recordedAt:b.recordedAt,from:a.modelVersion,to:b.modelVersion,
    kind:label?(settings?'both':'label'):'settings',inputChanged:a.inputHash!==b.inputHash});
  }
 }
 return changes.sort((a,b)=>instant(b.issuedAt)-instant(a.issuedAt)||a.seriesId.localeCompare(b.seriesId));
}

