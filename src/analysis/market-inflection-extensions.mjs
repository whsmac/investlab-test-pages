// Candidate descriptions on observed prices only; no forecast or alert rules.
const DAY=86400000,WEEK=7*DAY;
function validate(rows){
 if(!Array.isArray(rows)||rows.length>12000)throw Error('invalid history');
 let prev='';for(const r of rows){if(typeof r.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date||r.date<=prev||!Number.isFinite(r.close)||r.close<=0)throw Error('invalid observation');prev=r.date;}
}
const point=(rows,i)=>({index:i,date:rows[i].date,close:rows[i].close});
export const SURGE_LOOKBACK=20;
export const SURGE_THRESHOLDS=[10,15,20,30];
export function surgeEpisodes(rows){
 validate(rows);const out=[];let active=null;
 const ret=i=>100*(rows[i].close/rows[i-SURGE_LOOKBACK].close-1);
 function finish(end){
  const e=active,tail=end??rows.length-1;
  out.push({id:'UP-'+rows[e.start].date,base:point(rows,e.start-SURGE_LOOKBACK),trigger:point(rows,e.start),strongest:point(rows,e.max),strongestBase:point(rows,e.max-SURGE_LOOKBACK),
   thresholds:Object.fromEntries(Object.entries(e.crossings).map(([k,i])=>[k,point(rows,i)])),maxRollingGainPct:ret(e.max),end:end===null?null:point(rows,end),observedThrough:point(rows,tail),
   leftCensored:e.start===SURGE_LOOKBACK,status:end===null?'open_at_data_end':'closed_below_candidate_threshold',historicalOutcomeOnly:true});active=null;
 }
 for(let i=SURGE_LOOKBACK;i<rows.length;i++){
  const r=ret(i);
  if(r+1e-9<SURGE_THRESHOLDS[0]){if(active)finish(i);continue;}
  if(!active)active={start:i,max:i,crossings:{}};
  if(r>ret(active.max))active.max=i;
  for(const k of SURGE_THRESHOLDS)if(r+1e-9>=k&&!(k in active.crossings))active.crossings[k]=i;
 }
 if(active)finish(null);return out;
}
export function surgeWindow(rows,e,{before=60,after=60}={}){
 if(!Number.isInteger(before)||!Number.isInteger(after)||before<0||after<0)throw Error('invalid window');
 const start=Math.max(0,e.trigger.index-before),end=Math.min(rows.length-1,(e.end?.index??e.observedThrough.index)+after);
 return {rows:rows.slice(start,end+1).map((r,j)=>{const i=start+j;return {date:r.date,value:i>=SURGE_LOOKBACK?100*(r.close/rows[i-SURGE_LOOKBACK].close-1):null,sessionOffset:i-e.trigger.index};}),beforeTruncated:e.trigger.index-before<SURGE_LOOKBACK,afterTruncated:!e.end||e.end.index+after>=rows.length};
}
function monday(ds){const d=new Date(ds+'T00:00:00Z');return d.getTime()-((d.getUTCDay()+6)%7)*DAY;}
export function completedObservedWeeks(rows){
 validate(rows);const groups=[];
 for(let i=0;i<rows.length;i++){const r=rows[i],start=monday(r.date),last=groups.at(-1);if(last?.start===start)last.point=point(rows,i);else groups.push({start,point:point(rows,i),first:point(rows,i)});}
 // A new observed week is required to close the previous bucket. No calendar completeness assertion.
 return groups.slice(0,-1).map((g,i)=>({...g,confirmedOn:groups[i+1].first.date,adjacentConfirmation:groups[i+1].start-g.start===WEEK}));
}
export function weeklyMAResearch(rows){
 const weeks=completedObservedWeeks(rows),series=[],events=[];let run=[],prev=null;
 for(const w of weeks){
  if(run.length&&w.start-run.at(-1).start!==WEEK){run=[];prev=null;}
  run.push(w);if(run.length>200)run.shift();
  const ma=run.length===200?run.reduce((s,g)=>s+g.point.close,0)/200:null;
  const x={date:w.point.date,close:w.point.close,ma,confirmedOn:w.confirmedOn,adjacentConfirmation:w.adjacentConfirmation};
  series.push(x);
  // Both sides of the crossing must have a 200-week MA and adjacent confirmation.
  if(prev&&prev.ma!==null&&ma!==null&&prev.adjacentConfirmation&&w.adjacentConfirmation){
   const a=prev.close-prev.ma,b=x.close-ma;
   if((a>=0&&b<0)||(a<=0&&b>0))events.push({id:'MA-'+x.date,direction:b<0?'below':'above',observationDate:x.date,confirmationDate:x.confirmedOn,close:x.close,ma,previousDate:prev.date,previousClose:prev.close,previousMA:prev.ma,historicalOutcomeOnly:true});
  }
  prev=x;
 }
 return {series,events,calendarCompletenessVerified:false,latestWeekExcluded:true,backtestEligible:false};
}
