// Offline research: completed calendar buckets, never infer a period end from price rows.
import {analyzeWaves,WAVE_POLICY} from './wave-research.mjs';
const dayMs=86400000;
const key=(date,frame)=>{
 if(frame==='MONTH')return date.slice(0,7);
 const d=new Date(date+'T00:00:00Z');return new Date(d.getTime()-((d.getUTCDay()+6)%7)*dayMs).toISOString().slice(0,10);
};
export function buildCompletedWaveBars(input,frame){
 if(!['WEEK','MONTH'].includes(frame))throw Error('wave timeframe');
 // Reuse strict daily cutoff, missing close and calendar validation.
 analyzeWaves({...input,thresholdPct:5});
 const {calendarSessions,rows,asOf}=input, end=rows.length-1;
 const buckets=[];let start=0;
 for(let i=1;i<=end+1;i++){
  if(i<=end&&key(calendarSessions[i],frame)===key(calendarSessions[start],frame))continue;
  const last=i-1,group=rows.slice(start,i);
  // Calendar scope may start mid-period; exclude first bucket conservatively.
  // Last bucket is complete only if the supplied next expected session is in a new bucket.
  const complete=start>0&&i<calendarSessions.length&&key(calendarSessions[i],frame)!==key(calendarSessions[start],frame);
  const missing=group.filter(r=>r.close===null).length;
  buckets.push({period:key(group[0].date,frame),startDate:group[0].date,endDate:group.at(-1).date,expectedObservedSessions:group.length,missingSessions:missing,status:start===0?'LEFT_BOUNDARY_UNKNOWN':!complete?'PERIOD_NOT_CONFIRMED_COMPLETE':missing?'MISSING_SESSION':'COMPLETE',included:complete,close:complete&&!missing?group.at(-1).close:null});
  start=i;
 }
 const included=buckets.filter(b=>b.included);
 return {frame,asOf,buckets,rows:included.map(b=>({date:b.endDate,close:b.close})),calendarSessions:included.map(b=>b.endDate),calendarVerified:false};
}
export function analyzeMultiTimeframeWaves(input){
 const daily=WAVE_POLICY.thresholdsPct.map(thresholdPct=>analyzeWaves({...input,thresholdPct}));
 const frames=[{frame:'DAY',durationUnit:'expected trading sessions',asOf:input.asOf,barAudit:null,scales:daily}];
 for(const frame of ['WEEK','MONTH']){
  const bars=buildCompletedWaveBars(input,frame);
  const scales=bars.rows.length?WAVE_POLICY.thresholdsPct.map(thresholdPct=>analyzeWaves({ticker:input.ticker,calendarSessions:bars.calendarSessions,rows:bars.rows,asOf:bars.rows.at(-1).date,thresholdPct})):[];
  frames.push({frame,durationUnit:'completed expected bars',asOf:bars.rows.at(-1)?.date??null,barAudit:bars.buckets,scales});
 }
 return {format:'INVESTLAB_MULTI_WAVE_V1',ticker:input.ticker,asOf:input.asOf,frames,calendarVerified:false,firstAvailableVerified:false,modelEligible:false,alertsEnabled:false};
}
