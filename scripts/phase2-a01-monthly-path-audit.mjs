// Offline-only reconciliation against an expressly supplied extracted date,close CSV.
// No download, source sharing, source authentication, calendar certification, or file writes.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {monthlyFiveMA,movingAverageEvents} from '../src/analysis/phase2-event-discovery.mjs';
const require=(ok,message)=>{if(!ok)throw Error(message);};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const mIndex=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
function reconcileMonthlyPath(csv,{ticker,from,to,excludeDates=[]}={}){
 require(typeof csv==='string'&&['NDX','SPX'].includes(ticker)&&day(from)&&day(to)&&from>='2000-01-01'&&from<=to,'research scope');
 require(Array.isArray(excludeDates)&&new Set(excludeDates).size===excludeDates.length&&excludeDates.every(day),'exclusion dates');
 const lines=csv.trim().split(/\r?\n/);if(/^date,close$/i.test(lines[0]))lines.shift();
 require(lines.length>0&&lines.length<=12000,'input count');
 const raw=lines.map((line,i)=>{
  const m=line.match(/^(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}),(\d+(?:\.\d{1,6})?)$/);require(m,'date/close format row '+(i+1));
  const date=m[1].includes('/')?m[1].slice(6,10)+'-'+m[1].slice(0,2)+'-'+m[1].slice(3,5):m[1],close=Number(m[2]),[whole,fraction='']=m[2].split('.');
  require(day(date)&&date>='2000-01-01'&&Number.isFinite(close)&&close>0,'date/close scope row '+(i+1));
  return {date,close,exact:BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'))};
 });
 for(let i=1;i<raw.length;i++)require(raw[i].date>raw[i-1].date,'duplicate or unordered dates');
 const seen=new Set(raw.map(x=>x.date)),excluded=new Set(excludeDates);
 require(excludeDates.every(d=>seen.has(d)&&d<=to),'exclusion not in input cutoff');
 const rows=raw.filter(r=>r.date<=to&&!excluded.has(r.date));require(rows.length>0,'no observations in cutoff');
 for(let i=1;i<rows.length;i++)require(Date.parse(rows[i].date)-Date.parse(rows[i-1].date)<=7*86400000,'audit requires one supplied observation segment');
 const buckets=new Map();
 for(const r of rows){const key=mIndex(r.date);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(r);}
 const months=[...buckets.values()],independent=[],events=[];
 for(let i=4;i<months.length;i++){
  const cur=months[i],first=cur[0],end=cur.at(-1),prior=months.slice(i-4,i).map(m=>m.at(-1).exact),sum=prior.reduce((a,v)=>a+v,0n);
  // Integer signs avoid the production engine's floating-point average.
  let sign=i>=5?4n*prior[3]-months.slice(i-5,i-1).reduce((a,m)=>a+m.at(-1).exact,0n):null;
  const previousSign=sign,downDates=[],upDates=[];
  for(const obs of cur){const z=4n*obs.exact-sum;if(sign!==null){if(sign>=0n&&z<0n)downDates.push(obs.date);else if(sign<=0n&&z>0n)upDates.push(obs.date);}sign=z;}
  if(end.date<from||end.date>to)continue;
  const confirmationDate=months[i+1]?.[0].date??null,lastSide=sign<0n?'below':sign>0n?'above':'equal';
  independent.push({ticker,month:end.date.slice(0,7),firstDate:first.date,date:end.date,observations:cur.length,confirmationDate,status:confirmationDate?'next-month-observed':'month-end-unconfirmed',initialSignAvailable:previousSign!==null,downDates,upDates,lastSide,recoveredAtLast:downDates.length>0&&lastSide!=='below',calendarVerified:false,modelEligible:false});
  if(confirmationDate&&previousSign!==null){const direction=previousSign>=0n&&sign<0n?'down':previousSign<=0n&&sign>0n?'up':null;if(direction)events.push({date:end.date,direction});}
 }
 const actual=monthlyFiveMA(rows,{ticker,from,to,asOf:to}),matched=JSON.stringify(independent)===JSON.stringify(actual.intramonth)&&JSON.stringify(events)===JSON.stringify(actual.events.map(({date,direction})=>({date,direction})));
 require(matched,'integer oracle and production monthly path mismatch');
 return {ticker,from,to,rows,independent,events,excluded,matched};
}
export function auditMonthlyPath(csv,opts){
 const {ticker,from,to,rows,independent,events,excluded,matched}=reconcileMonthlyPath(csv,opts);
 const down=independent.filter(m=>m.downDates.length>0),closed=down.filter(m=>m.confirmationDate),recovered=closed.filter(m=>m.recoveredAtLast);
 return {ticker,from,to,retainedObservations:rows.length,warmupObservations:rows.filter(r=>r.date<from).length,studyObservations:rows.filter(r=>r.date>=from).length,excludedCount:excluded.size,eligibleMonths:independent.length,nextMonthObserved:independent.filter(m=>m.confirmationDate).length,pendingMonths:independent.filter(m=>!m.confirmationDate).length,downMonths:down.length,observedDownMonths:closed.length,recoveredDownMonths:recovered.length,stillBelowDownMonths:closed.length-recovered.length,pendingDownMonths:down.length-closed.length,monthlyDownCandidates:events.filter(e=>e.direction==='down').length,monthlyUpCandidates:events.filter(e=>e.direction==='up').length,downCrossings:independent.reduce((sum,m)=>sum+m.downDates.length,0),upCrossings:independent.reduce((sum,m)=>sum+m.upDates.length,0),matched,calendarVerified:false,sourceVerified:false,modelEligible:false};
}

// Distinct pre-declared cohorts known only when next-month observation becomes available.
// Return/MDD start at that same observation, not the preceding month close.
const median=a=>{const v=[...a].sort((x,y)=>x-y);return v.length?(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2:null;};
const mean=a=>a.length?a.reduce((sum,x)=>sum+x,0)/a.length:null;
function followupCohorts(rows,groups){
 const first=new Map(),idx=new Map();rows.forEach((x,i)=>{idx.set(x.date,i);const m=mIndex(x.date);if(!first.has(m))first.set(m,i);});
 const outcomes={};let independentDrawdownChecks=0;
 for(const [label,ms] of Object.entries(groups))outcomes[label]=[1,3,6,12].map(months=>{
  const returns=[],drawdowns=[];for(const m of ms){
   const i=idx.get(m.confirmationDate),j=first.get(mIndex(m.confirmationDate)+months);if(j===undefined)continue;
   require(Number.isInteger(i)&&j>i,'forward window order');const ret=100*(rows[j].close/rows[i].close-1);let peak=rows[i].close,mdd=0;
   for(let k=i;k<=j;k++){peak=Math.max(peak,rows[k].close);mdd=Math.min(mdd,100*(rows[k].close/peak-1));}
   // Independent all ordered peak/trough pairs, not the running-peak implementation.
   let oracle=0;for(let k=i;k<=j;k++)for(let p=i;p<=k;p++)oracle=Math.min(oracle,100*(rows[k].close/rows[p].close-1));
   require(Math.abs(mdd-oracle)<=1e-10,'drawdown oracle mismatch');independentDrawdownChecks++;returns.push(ret);drawdowns.push(mdd);
  }
  return {months,total:ms.length,observed:returns.length,censored:ms.length-returns.length,meanReturn:mean(returns),medianReturn:median(returns),meanMDD:mean(drawdowns),medianMDD:median(drawdowns),negative:returns.filter(x=>x<0).length};
 });
 return {cohorts:outcomes,independentDrawdownChecks};
}
export function auditMonthlyPathFollowup(csv,opts){
 const {ticker,from,to,rows,independent,events,matched}=reconcileMonthlyPath(csv,opts);
 const down=new Set(events.filter(e=>e.direction==='down').map(e=>e.date)),groups={'confirmed-monthly-down':[],'provisional-down-recovered':[],'other-completed-month':[]};
 for(const m of independent)if(m.confirmationDate){const label=down.has(m.date)?'confirmed-monthly-down':m.recoveredAtLast?'provisional-down-recovered':'other-completed-month';groups[label].push(m);}
 return {ticker,from,to,...followupCohorts(rows,groups),matched,calendarVerified:false,sourceVerified:false,modelEligible:false};
}


// One approved compound subcriterion: monthly 5-MA downward crossing plus at least
// one supplied daily 200-MA downward crossing in the SAME observed month.
// This is a descriptive co-observation, not a forecast or calibrated rule.
export function auditMonthlyCompound200(csv,opts){
 const {ticker,from,to,rows,independent,events,matched}=reconcileMonthlyPath(csv,opts);
 const completed=independent.filter(m=>m.confirmationDate),idx=new Map(rows.map((x,i)=>[x.date,i]));
 // Previous and current 200-close windows must exist from the first day of each included month.
 const eligible=completed.filter(m=>idx.get(m.firstDate)>=200);
 const groups={'both-down':[],'monthly-only':[],'daily200-only':[],'neither':[]},monthDown=new Set(events.filter(e=>e.direction==='down').map(e=>e.date));
 let daily200Crossings=0,daily200Down=0;
 if(eligible.length){
  const start=eligible[0].firstDate,ordered=movingAverageEvents(rows,{ticker,from:start,to,asOf:to,periods:[200]}).events.map(({date,direction})=>({date,direction})).sort((a,b)=>a.date.localeCompare(b.date));
  let running=0n,prior=null;const independentCrosses=[];
  for(let i=0;i<rows.length;i++){
   const r=rows[i];running+=r.exact;if(i>=200)running-=rows[i-200].exact;if(i<199)continue;
   const sign=200n*r.exact-running;
   if(r.date>=start&&prior!==null){if(prior>=0n&&sign<0n)independentCrosses.push({date:r.date,direction:'down'});else if(prior<=0n&&sign>0n)independentCrosses.push({date:r.date,direction:'up'});}
   prior=sign;
  }
  require(JSON.stringify(ordered)===JSON.stringify(independentCrosses),'200-observation integer oracle mismatch');
  const dailyDown=ordered.filter(x=>x.direction==='down').map(x=>x.date);daily200Crossings=ordered.length;daily200Down=dailyDown.length;
  for(const m of eligible){const a=monthDown.has(m.date),b=dailyDown.some(d=>d>=m.firstDate&&d<=m.date);groups[a?(b?'both-down':'monthly-only'):(b?'daily200-only':'neither')].push(m);}
 }
 require(Object.values(groups).reduce((sum,ms)=>sum+ms.length,0)===eligible.length,'compound cohort partition mismatch');
 return {ticker,from,to,completedMonthlyObservations:completed.length,eligibleMonths:eligible.length,insufficientDailyWarmupMonths:completed.length-eligible.length,daily200Crossings,daily200Down,...followupCohorts(rows,groups),matched,dailyAuditPerformed:eligible.length>0,independentDailyMatch:eligible.length?true:null,dailyCrossingFrom:eligible[0]?.firstDate??null,dailyCrossingThrough:eligible.length?to:null,calendarVerified:false,sourceVerified:false,modelEligible:false};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2),mode=['--followup','--compound200'].includes(args[0])?args.shift():null;
 const [file,ticker,from,to,...excludeDates]=args;
 require(file&&ticker&&from&&to,'usage: node scripts/phase2-a01-monthly-path-audit.mjs [--followup|--compound200] <local date-close extract> <NDX|SPX> <from> <to> [explicit exclusion dates...]');
 process.stdout.write(JSON.stringify((mode==='--compound200'?auditMonthlyCompound200:mode==='--followup'?auditMonthlyPathFollowup:auditMonthlyPath)(readFileSync(file,'utf8'),{ticker,from,to,excludeDates}),null,2)+'\n');
}
