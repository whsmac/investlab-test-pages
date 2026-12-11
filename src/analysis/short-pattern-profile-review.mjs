// Fixed same-anchor retrospective profile comparison, not a validated live forecast.
import {buildTechnicalFeatures,compareTechnicalPatterns,MA_PERIODS,REQUESTED_MA_PERIODS,RESEARCH_MA_PERIODS} from './technical-patterns.mjs';
const profiles=[{id:'price',method:'price',maPeriods:MA_PERIODS},{id:'legacy',method:'technical',maPeriods:MA_PERIODS},{id:'requested',method:'technical',maPeriods:REQUESTED_MA_PERIODS}];
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null,ratio=(n,d)=>d?n/d:null;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const q=(a,p)=>{const x=[...a].sort((a,b)=>a-b),i=(x.length-1)*p,k=Math.floor(i);return x[k]+(x[Math.min(k+1,x.length-1)]-x[k])*(i-k);};
export function reviewShortProfiles(rows,{ticker,window,horizon,anchors,thresholdPct=10,alertThresholdPct=30}={}, {calendarSessions=null}={}){
 if(!['NDX','SPX'].includes(ticker)||![5,20].includes(window)||![5,10,20].includes(horizon)||!Array.isArray(anchors)||!anchors.length||anchors.length>500||anchors.some((d,i)=>!day(d)||(i>0&&anchors[i-1]>=d))||![3,5,10,15,20].includes(thresholdPct)||!Number.isFinite(alertThresholdPct)||alertThresholdPct<0||alertThresholdPct>100)throw Error('fixed profile review plan required');
 if(calendarSessions!==null&&(!Array.isArray(calendarSessions)||!calendarSessions.length||calendarSessions.length>12000||calendarSessions.some((d,i)=>!day(d)||i>0&&calendarSessions[i-1]>=d)))throw Error('calendar session sequence');
 const ci=calendarSessions===null?null:new Map(calendarSessions.map((d,i)=>[d,i]));
 if(ci&&anchors.some(d=>!ci.has(d)))throw Error('anchor outside calendar');
 const f=buildTechnicalFeatures(rows,{includeVolume:false,maPeriods:RESEARCH_MA_PERIODS,sessionIndex:ci}),idx=new Map(f.map((r,i)=>[r.date,i])),audit=[],paired=[];
 let lastEnd=-1;
 for(const date of anchors){
  const i=idx.get(date);
  if(ci){
   const a=ci.get(date);
   if(a<=lastEnd){audit.push({date,status:'OVERLAP'});continue;}
   lastEnd=a+horizon;
   const query=calendarSessions.slice(Math.max(0,a-window+1),a+1),future=calendarSessions.slice(a+1,a+1+horizon);
   if(future.length<horizon){audit.push({date,status:'PENDING_CALENDAR_TAIL',expectedOutcomeSessions:future});continue;}
   if(i===undefined){audit.push({date,status:'MISSING_ANCHOR'});continue;}
   const missingQuery=query.filter(d=>!idx.has(d)),missingOutcome=future.filter(d=>!idx.has(d));
   if(query.length!==window||missingQuery.length){audit.push({date,status:'MISSING_QUERY_SESSIONS',missingQuery});continue;}
   if(missingOutcome.length){audit.push({date,status:'MISSING_OUTCOME_SESSIONS',missingOutcome});continue;}
   if(query.some((d,j)=>f[i-window+1+j]?.date!==d)||future.some((d,j)=>f[i+1+j]?.date!==d))throw Error('calendar sequence mismatch');
  }
  if(i===undefined){audit.push({date,status:'MISSING_ANCHOR'});continue;}
  if(!ci&&i<=lastEnd){audit.push({date,status:'OVERLAP'});continue;}
  // Reserve the outcome horizon before inspecting any model or outcome; never substitute a nearby date.
  if(!ci)lastEnd=i+horizon;
  if(i+horizon>=f.length){audit.push({date,status:'PENDING_OUTCOME'});continue;}
  if(i<window-1||f[i-window+1].segment!==f[i+horizon].segment){audit.push({date,status:'GAP_OR_SHORT_QUERY'});continue;}
  const results=profiles.map(p=>({id:p.id,result:compareTechnicalPatterns(f,{asOf:date,priceBasis:'index_close',window,horizon,crashThresholdPct:thresholdPct,method:p.method,maPeriods:p.maPeriods})}));
  const statuses=results.map(({id,result:r})=>({id,status:r.status,matches:r.matchCount}));
  if(results.some(({id,result:r})=>!r.statistics||(id!=='price'&&r.periods.length!==profiles.find(p=>p.id===id).maPeriods.length))){audit.push({date,status:'UNPAIRED',profiles:statuses});continue;}
  const actual=f.slice(i+1,i+horizon+1).map(r=>100*(r.close/f[i].close-1)),event=Number(actual.some(v=>v<=-thresholdPct));
  const score=({id,result:r})=>{
   const median=r.statistics.medianPathPct,terminal=median.at(-1),a=actual.at(-1),frequency=r.statistics.observedCrashFrequencyPct/100;
   return {id,pathMAE:mean(actual.map((v,j)=>Math.abs(v-median[j]))),terminalMAE:Math.abs(a-terminal),directionHit:Number(Math.sign(a)===Math.sign(terminal)),pointCoverage:mean(actual.map((v,j)=>Number(v>=q(r.matches.map(m=>m.futurePathPct[j]),.1)&&v<=q(r.matches.map(m=>m.futurePathPct[j]),.9)))),brier:(frequency-event)**2,alert:frequency>=alertThresholdPct/100};
  };
  paired.push({date,outcomeEnd:f[i+horizon].date,event,flatPathMAE:mean(actual.map(Math.abs)),scores:results.map(score)});
  audit.push({date,status:'PAIRED',profiles:statuses});
 }
 const events=paired.filter(p=>p.event).length;
 const metrics=profiles.map(p=>{
  const ss=paired.map(r=>({...r.scores.find(s=>s.id===p.id),event:r.event})),tp=ss.filter(s=>s.alert&&s.event).length,fp=ss.filter(s=>s.alert&&!s.event).length;
  return {id:p.id,n:ss.length,pathMAE:mean(ss.map(s=>s.pathMAE)),terminalMAE:mean(ss.map(s=>s.terminalMAE)),directionAccuracy:mean(ss.map(s=>s.directionHit)),pointwiseCoverage:mean(ss.map(s=>s.pointCoverage)),brier:mean(ss.map(s=>s.brier)),tp,fp,fn:events-tp,tn:ss.length-events-fp,recall:ratio(tp,events),precision:ratio(tp,tp+fp),falsePositiveRate:ratio(fp,ss.length-events)};
 });
 return {format:'INVESTLAB_SHORT_PROFILE_REVIEW_V1',ticker,window,horizon,thresholdPct,alertThresholdPct,planned:anchors.length,paired:paired.length,events,coverage:ratio(paired.length,anchors.length),flatPathMAE:mean(paired.map(p=>p.flatPathMAE)),audit,metrics,points:paired,calendarSequenceChecked:ci!==null,calendarVerified:false,preregistrationVerified:false,firstAvailableVerified:false,prospectiveVerified:false,modelPromotionAllowed:false,actualAlertsEnabled:false};
}
