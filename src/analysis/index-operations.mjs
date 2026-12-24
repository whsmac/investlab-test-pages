import {INDEXES,WINDOWS,HORIZONS,METHODS,validDay,validateIndexForwardSummary} from './index-forward-summary.mjs';
const keys=(o,a)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===a.map(String).sort().join('|');
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const stamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const stages=['success','failure','skipped','cancelled','unknown'];
export const SOURCE_KEYS=['NDX','SPX','VIX','TNX'];
export function validateAttempt(a){
 if(!keys(a,['format','runId','attempt','checkedAt','jobStatus','steps','sources'])||a.format!=='INVESTLAB_INDEX_OPS_ATTEMPT_V1'||!integer(a.runId)||a.runId===0||!integer(a.attempt)||a.attempt===0||!stamp(a.checkedAt)||!stages.includes(a.jobStatus)||!keys(a.steps,['prices','legacy','pattern','macro','indexFreeze','indexAppend'])||Object.values(a.steps).some(x=>!stages.includes(x))||!keys(a.sources,SOURCE_KEYS))throw Error('invalid operations attempt');
 for(const s of Object.values(a.sources)){if(!keys(s,['status','last'])||!['ok','unavailable','unknown'].includes(s.status)||(s.status==='ok'?!validDay(s.last):s.last!==null))throw Error('invalid operations source');}
 return a;
}
export function validateOperations(d){
 if(!keys(d,['format','notificationsEnabled','snapshotAt','chartSession','archiveFirst','archiveLast','coverage','missingDates','missingTotal','latestAttempt','evaluation'])||d.format!=='INVESTLAB_INDEX_OPERATIONS_V1'||d.notificationsEnabled!==false||!stamp(d.snapshotAt)||![d.chartSession,d.archiveFirst,d.archiveLast].every(x=>x===null||validDay(x))||!['VERIFIED','SOURCE_UNAVAILABLE','ARCHIVE_OUTSIDE_CHART','NO_RECORDS','DATE_MISMATCH'].includes(d.coverage)||!integer(d.missingTotal)||!Array.isArray(d.missingDates)||d.missingDates.length!==Math.min(30,d.missingTotal)||d.missingDates.some((x,i)=>!validDay(x)||(i&&x<=d.missingDates[i-1]))||!keys(d.evaluation,HORIZONS))throw Error('invalid operations');
 if(d.latestAttempt!==null)validateAttempt(d.latestAttempt);
 if(d.coverage!=='VERIFIED'&&d.missingTotal!==0)throw Error('unverified gaps');
 for(const h of HORIZONS){const x=d.evaluation[h];if(!keys(x,['due','completed','pending','overdue'])||![x.due,x.completed,x.pending,x.overdue].every(v=>v===null||integer(v))||!integer(x.completed)||!integer(x.pending)||(x.due===null)!==(x.overdue===null)||(x.due!==null&&x.overdue>x.due))throw Error('invalid evaluation');}
 return d;
}
export function buildOperations({records,outcomes,attempts,chart,snapshotAt}){
 const dates=Object.keys(records).sort(),first=dates[0]??null,last=dates.at(-1)??null;
 const a=chart?.series?.NDX,b=chart?.series?.SPX;
 const aligned=a?.status==='ok'&&b?.status==='ok'&&a.rows.length===b.rows.length&&a.rows.every((r,i)=>r.date===b.rows[i].date);
 const sessions=aligned?a.rows.map(r=>r.date):[],latest=sessions.at(-1)??null,positions=new Map(sessions.map((d,i)=>[d,i]));
 const coverage=!aligned?'SOURCE_UNAVAILABLE':!dates.length?'NO_RECORDS':first<sessions[0]?'ARCHIVE_OUTSIDE_CHART':dates.some(d=>!positions.has(d))?'DATE_MISMATCH':'VERIFIED';
 // A latest chart session without a frozen observation is outstanding, not
 // proof of a missed run: the next scheduled pre-open run may not be due yet.
 const missing=coverage==='VERIFIED'?sessions.filter(d=>d>=first&&d<latest&&!Object.hasOwn(records,d)):[];
 const evaluation={};for(const h of HORIZONS){const completed=dates.filter(d=>Object.hasOwn(outcomes,d+'-'+h)).length;
 const due=coverage==='VERIFIED'?dates.filter(d=>sessions.length-1-positions.get(d)>=h):null;
 evaluation[h]={due:due?.length??null,completed,pending:dates.length-completed,overdue:due?due.filter(d=>!Object.hasOwn(outcomes,d+'-'+h)).length:null};}
 const latestAttempt=attempts.map(validateAttempt).sort((x,y)=>x.checkedAt.localeCompare(y.checkedAt)||x.runId-y.runId||x.attempt-y.attempt).at(-1)??null;
 return validateOperations({format:'INVESTLAB_INDEX_OPERATIONS_V1',notificationsEnabled:false,snapshotAt,chartSession:latest,archiveFirst:first,archiveLast:last,coverage,missingDates:missing.slice(-30),missingTotal:missing.length,latestAttempt,evaluation});
}
export function readiness(summary,k,w,h,t,macro=false){
 validateIndexForwardSummary(summary);const s=summary.horizons[h].series[k][w],n=macro?s.macroPaired:s.paired,models=macro?s.macroModels:s.models;
 const base=models.historical,events=base.risk[t].tp+base.risk[t].fn;
 return Object.entries(models).map(([method,m])=>{const r=m.risk[t],precision=r.tp+r.fp?r.tp/(r.tp+r.fp):null,recall=r.tp+r.fn?r.tp/(r.tp+r.fn):null,fpr=r.fp+r.tn?r.fp/(r.fp+r.tn):null;
 const benchmarks=method==='jointMacro'?[base,models.price,models.technical,models.joint,models.jointRestricted]:[base];const minRisk=Math.min(...benchmarks.map(x=>x.risk[t].brier??Infinity)),minMAE=Math.min(...benchmarks.map(x=>x.mae??Infinity));
 const enough=n>=30&&events>=10&&n-events>=10,criteria={samples:n>=30,events:events>=10,nonEvents:n-events>=10,mae:n>=30&&m.mae!==null&&minMAE>0&&m.mae<=.98*minMAE,brier:enough&&r.brier!==null&&minRisk>0&&r.brier<=.95*minRisk,precision:precision!==null&&precision>=.5,recall:recall!==null&&recall>=.5,fpr:fpr!==null&&fpr<=.3};
 const pass=method!=='historical'&&enough&&['brier','precision','recall','fpr'].every(x=>criteria[x]);
 return {method,n,events,nonEvents:n-events,precision,recall,fpr,criteria,state:method==='historical'?'BASELINE':!enough?'INSUFFICIENT':pass?'REVIEW_ONLY':'NOT_MET',notificationsEnabled:false};});
}

// Compare only publication metadata from already validated research reports.
// A capped history contains a suffix, so it cannot prove full-cohort equality.
export function compareIndexPublications({summary,history,operations}){
 const reports=[],differences=[];
 if(summary)reports.push({id:'summary',last:summary.latestSession,total:summary.recordCount,
  completed:HORIZONS.map(h=>summary.horizons[h].matured)});
 if(operations){
  const totals=HORIZONS.map(h=>operations.evaluation[h].completed+operations.evaluation[h].pending);
  if(new Set(totals).size!==1||totals.some(n=>!integer(n)))differences.push('operations-totals');
  reports.push({id:'operations',last:operations.archiveLast,total:totals[0],
   completed:HORIZONS.map(h=>operations.evaluation[h].completed)});
 }
 if(history){
  const truncated=history.totalRecords>history.records.length;
  reports.push({id:'history',last:history.records.at(-1)?.session??null,total:history.totalRecords,
   completed:truncated?null:HORIZONS.map(h=>history.records.filter(r=>INDEXES.every(k=>r.series[k].outcomes[h])).length)});
  if(!truncated&&operations&&(history.records[0]?.session??null)!==operations.archiveFirst)differences.push('first');
  for(const h of HORIZONS){
   if(history.records.some(r=>new Set(INDEXES.map(k=>r.series[k].outcomes[h]?.end??null)).size>1))
    differences.push('end-'+h);
  }
 }
 if(new Set(reports.map(r=>r.last)).size>1)differences.push('last');
 if(new Set(reports.map(r=>r.total)).size>1)differences.push('count');
 for(const [i,h] of HORIZONS.entries()){
  const values=reports.filter(r=>r.completed).map(r=>r.completed[i]);
  if(new Set(values).size>1)differences.push('completed-'+h);
 }
 return {reports,differences};
}

// A pending record is not necessarily overdue. Derive this breakdown only
// from the published counts, never from today's date or a price download.
export function evaluationBacklog(report){
 const rows=HORIZONS.map(h=>{
  const {completed,pending,due,overdue}=report.evaluation[h];
  const unknown={h,completed,pending,waiting:null,overdue:null};
  if(report.coverage!=='VERIFIED'||due===null||overdue===null)return {...unknown,state:'unknown'};
  if(!integer(completed+pending)||overdue>pending||overdue>due||due-overdue!==completed)
   return {...unknown,state:'conflict'};
  return {h,completed,pending,waiting:pending-overdue,overdue,
   state:overdue?'overdue':pending?'waiting':completed?'complete':'empty'};
 });
 const totals=rows.map(r=>r.completed+r.pending);
 if(new Set(totals).size!==1)return rows.map(r=>({...r,state:'conflict',waiting:null,overdue:null}));
 return rows;
}
