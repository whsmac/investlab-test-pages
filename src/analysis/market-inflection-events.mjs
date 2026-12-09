// Descriptive historical episodes, not alert rules or predictions.
export const CANDIDATE_DRAWDOWNS=[10,15,20,30];
function validDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;}
export function drawdownEpisodes(rows){
 if(!Array.isArray(rows)||rows.length>12000)throw Error('invalid history');
 let last='';for(const r of rows){if(!validDate(r.date)||r.date<=last||!Number.isFinite(r.close)||r.close<=0)throw Error('invalid observation');last=r.date;}
 if(!rows.length)return [];
 let peak=0,active=null;const out=[];
 const drop=(i,p)=>100*(1-rows[i].close/rows[p].close);
 function point(i){return {index:i,date:rows[i].date,close:rows[i].close};}
 function finalize(recovery){
  const e=active,tail=recovery??rows.length-1;
  out.push({id:'DD-'+rows[e.trigger].date,peak:point(e.peak),trigger:point(e.trigger),trough:point(e.trough),
   thresholds:Object.fromEntries(Object.entries(e.crossings).map(([k,i])=>[k,point(i)])),
   maxDrawdownPct:drop(e.trough,e.peak),recovery:recovery===null?null:point(recovery),observedThrough:point(tail),
   peakAtDataBoundary:e.peak===0,status:recovery===null?'unrecovered_at_data_end':'recovered_in_observed_history',
   sessionsPeakToTrigger:e.trigger-e.peak,sessionsTriggerToTrough:e.trough-e.trigger,
   sessionsTroughToRecovery:recovery===null?null:recovery-e.trough,
   historicalOutcomeOnly:true});
  active=null;
 }
 for(let i=1;i<rows.length;i++){
  if(!active&&rows[i].close>=rows[peak].close){peak=i;continue;}
  const d=drop(i,peak);
  if(!active&&d+1e-9>=CANDIDATE_DRAWDOWNS[0])active={peak,trigger:i,trough:i,crossings:{}};
  if(!active)continue;
  if(rows[i].close<rows[active.trough].close)active.trough=i;
  for(const threshold of CANDIDATE_DRAWDOWNS)if(d+1e-9>=threshold&&!(threshold in active.crossings))active.crossings[threshold]=i;
  if(rows[i].close>=rows[peak].close){finalize(i);peak=i;}
 }
 if(active)finalize(null);
 return out;
}
export function eventWindow(rows,event,{before=60,after=60}={}){
 if(!Number.isInteger(before)||!Number.isInteger(after)||before<0||after<0)throw Error('invalid window');
 const start=Math.max(0,Math.min(event.peak.index,event.trigger.index-before));
 const finish=Math.min(rows.length-1,(event.recovery?.index??event.observedThrough.index)+after);
 return {rows:rows.slice(start,finish+1).map((r,j)=>({date:r.date,value:100*(r.close/event.peak.close-1),sessionOffset:start+j-event.trigger.index})),
   beforeTruncated:event.trigger.index-before<0,afterTruncated:event.recovery===null||event.recovery.index+after>=rows.length,
   triggerDate:event.trigger.date,peakDate:event.peak.date};
}
