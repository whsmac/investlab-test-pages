// Compare two caller-supplied, validated local snapshots. This is not an immutable archive or proof of issuance.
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
 return {forecast,observation,modes,lineage:compareSeries(a,b,forecast.audit),priorFirstCount:first.length,retainedFirstCount:first.filter(x=>x.status==='unchanged').length,priorForecastContentRetained:forecast.priorCount>0&&forecast.counts.changed===0&&forecast.counts.missing===0,
 priorObservationContentRetained:observation.priorCount>0&&observation.counts.changed===0&&observation.counts.missing===0,independentlyVerified:false,immutableArchive:false,chronologyVerified:false,actualForecastCount:0,modelPromotionAllowed:false};
}
