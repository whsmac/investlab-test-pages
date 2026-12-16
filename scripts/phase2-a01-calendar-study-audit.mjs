// A-01 offline audit: explicitly supplied date/close CSV only.
// No network, file writes, actual calendar certification, or raw/per-date output.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {reviewPatternCalendar} from '../src/analysis/phase2-pattern-window.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
const gap=(a,b)=>Date.parse(b)-Date.parse(a)>7*86400000;
const categories=['month-start','month-end','quarter-end','year-end'];
function parse(csv){
 req(typeof csv==='string','CSV required');const lines=csv.trim().split(/\r?\n/);if(/^date,close$/i.test(lines[0]))lines.shift();
 req(lines.length>0&&lines.length<=12000,'input count');
 const rows=lines.map((s,i)=>{const m=s.match(/^(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}),(\d+)(?:\.(\d{1,6}))?$/);req(m,'date/close format row '+(i+1));const d=m[1],date=d.includes('/')?d.slice(6,10)+'-'+d.slice(0,2)+'-'+d.slice(3,5):d,close=Number(m[2]+'.'+(m[3]??'0'));
  req(day(date)&&date>='2000-01-01'&&Number.isFinite(close)&&close>0,'date/close scope row '+(i+1));
  return {date,close,scaled:BigInt(m[2])*1000000n+BigInt((m[3]??'').padEnd(6,'0'))};
 });
 for(let i=1;i<rows.length;i++)req(rows[i].date>rows[i-1].date,'duplicate or unordered dates');return rows;
}
// Month buckets, not the production engine's neighbor month-difference implementation.
// Exact integer rational comparisons for return ordering and signs.
function oracle(input,from){
 const buckets=new Map();for(let i=0;i<input.length;i++){const k=month(input[i].date);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(i);}
 const out=[];let excluded=0;
 for(const group of buckets.values()){for(const i of group){const r=input[i];if(r.date<from)continue;const p=input[i-1],n=input[i+1];if(!p||!n||gap(p.date,r.date)||gap(r.date,n.date)){excluded++;continue;}
  const flags=[],k=month(r.date);if(i===group[0]&&buckets.has(k-1))flags.push(categories[0]);
  if(i===group.at(-1)&&buckets.has(k+1)){flags.push(categories[1]);if(k%3===0)flags.push(categories[2]);if(k%12===0)flags.push(categories[3]);}
  out.push({date:r.date,flags,num:r.scaled-p.scaled,den:p.scaled});
 }}return {out,excluded};
}
const pct=x=>100*Number(x.num)/Number(x.den);
function stats(a){const vals=a.slice().sort((x,y)=>{const z=x.num*y.den-y.num*x.den;return z<0n?-1:z>0n?1:0;});return {count:a.length,upCount:a.filter(x=>x.num>0n).length,meanPct:a.length?a.reduce((s,x)=>s+pct(x),0)/a.length:null,medianPct:a.length?(pct(vals[(a.length-1)>>1])+pct(vals[a.length>>1]))/2:null};}
const near=(a,b)=>a===null||b===null?a===b:Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
const statsMatch=(a,b)=>Object.keys(a).every(k=>near(a[k],b[k]));
export function reconcileCalendarStudy(csv,{ticker,searchFrom,start,end,excludeDates=[]}={}){
 req(['NDX','SPX'].includes(ticker)&&[searchFrom,start,end].every(day)&&searchFrom>='2000-01-01'&&searchFrom<=start&&start<=end,'research scope');
 req(Array.isArray(excludeDates)&&new Set(excludeDates).size===excludeDates.length&&excludeDates.every(day),'exclusion dates');
 const raw=parse(csv),seen=new Set(raw.map(r=>r.date)),excluded=new Set(excludeDates);req(excludeDates.every(d=>seen.has(d)&&d<=end),'exclusion not in input cutoff');
 const rows=raw.filter(r=>r.date<=end&&!excluded.has(r.date)),slice=rows.filter(r=>r.date>=searchFrom),prior=slice.filter(r=>r.date<start);
 const actual=reviewPatternCalendar(rows,{ticker,searchFrom,start,end}),ref=oracle(prior,searchFrom),cur=oracle(slice,start);
 const ordinary=stats(ref.out.filter(x=>!x.flags.length));
 const checks=[actual.referenceCount===ref.out.length,actual.currentCount===cur.out.length,actual.referenceExcluded===ref.excluded,actual.currentExcluded===cur.excluded,statsMatch(actual.ordinary,ordinary)];
 for(const [i,k] of categories.entries()){const g=actual.groups[i],r=stats(ref.out.filter(x=>x.flags.includes(k))),c=stats(cur.out.filter(x=>x.flags.includes(k)));checks.push(g.id===k&&statsMatch(g.reference,r),statsMatch(g.current,c));checks.push(near(g.medianDifferencePctPoints,r.count>=10&&ordinary.count>=10?r.medianPct-ordinary.medianPct:null));}
 const expected=cur.out.filter(x=>x.flags.length);
 checks.push(expected.length===actual.currentBoundaries.length,expected.every((x,i)=>x.date===actual.currentBoundaries[i].date&&JSON.stringify(x.flags)===JSON.stringify(actual.currentBoundaries[i].flags)&&near(pct(x),actual.currentBoundaries[i].returnPct)));
 req(checks.every(Boolean),'independent calendar study reconciliation failed');
 // Deliberately return only aggregate counts/summary, never source or date-level price/return arrays.
 return {inputCount:raw.length,retainedCount:rows.length,exclusionCount:excludeDates.length,studyCount:slice.length,referenceCount:actual.referenceCount,referenceExcluded:actual.referenceExcluded,currentCount:actual.currentCount,currentExcluded:actual.currentExcluded,ordinary:actual.ordinary,groups:actual.groups,checksMatched:checks.length,currentBoundaryRowsMatched:expected.length,overlappingGroups:true,calendarVerified:false,institutionalIntentVerified:false,modelEligible:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [file,ticker,searchFrom,start,end,...excludeDates]=process.argv.slice(2);req(file&&ticker&&searchFrom&&start&&end,'usage: node scripts/phase2-a01-calendar-study-audit.mjs <local-date-close.csv> <NDX|SPX> <searchFrom> <start> <end> [excluded date ...]');
 console.log(JSON.stringify(reconcileCalendarStudy(readFileSync(file,'utf8'),{ticker,searchFrom,start,end,excludeDates}),null,2));
}
