// Offline-only reconciliation against an expressly supplied extracted date,close CSV.
// No download, source sharing, source authentication, calendar certification, or file writes.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {monthlyFiveMA} from '../src/analysis/phase2-event-discovery.mjs';
const require=(ok,message)=>{if(!ok)throw Error(message);};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const mIndex=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
export function auditMonthlyPath(csv,{ticker,from,to,excludeDates=[]}={}){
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
 const down=independent.filter(m=>m.downDates.length>0),closed=down.filter(m=>m.confirmationDate),recovered=closed.filter(m=>m.recoveredAtLast);
 return {ticker,from,to,retainedObservations:rows.length,warmupObservations:rows.filter(r=>r.date<from).length,studyObservations:rows.filter(r=>r.date>=from).length,excludedCount:excluded.size,eligibleMonths:independent.length,nextMonthObserved:independent.filter(m=>m.confirmationDate).length,pendingMonths:independent.filter(m=>!m.confirmationDate).length,downMonths:down.length,observedDownMonths:closed.length,recoveredDownMonths:recovered.length,stillBelowDownMonths:closed.length-recovered.length,pendingDownMonths:down.length-closed.length,monthlyDownCandidates:events.filter(e=>e.direction==='down').length,monthlyUpCandidates:events.filter(e=>e.direction==='up').length,downCrossings:independent.reduce((sum,m)=>sum+m.downDates.length,0),upCrossings:independent.reduce((sum,m)=>sum+m.upDates.length,0),matched,calendarVerified:false,sourceVerified:false,modelEligible:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [file,ticker,from,to,...excludeDates]=process.argv.slice(2);
 require(file&&ticker&&from&&to,'usage: node scripts/phase2-a01-monthly-path-audit.mjs <local date-close extract> <NDX|SPX> <from> <to> [explicit exclusion dates...]');
 process.stdout.write(JSON.stringify(auditMonthlyPath(readFileSync(file,'utf8'),{ticker,from,to,excludeDates}),null,2)+'\n');
}
