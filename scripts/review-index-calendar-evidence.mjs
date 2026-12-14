// Read-only comparison of a library calendar candidate with reviewed exchange notices.
// Matching sampled dates does not certify the full calendar or either index.
import {validateCalendar} from './audit-index-history.mjs';
import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const allowed={NASDAQ:'www.nasdaqtrader.com',NYSE:'www.nyse.com'};
function sourceOK(x){try{const u=new URL(x.sourceUrl);return u.protocol==='https:'&&u.hostname===allowed[x.exchange]&&!u.username&&!u.password&&!u.hash&&u.port==='';}catch{return false;}}
export function reviewCalendarEvidence(calendar,checkpoints){
 const c=validateCalendar(calendar);req(Array.isArray(checkpoints)&&checkpoints.length>0&&checkpoints.length<=10000,'checkpoint count');
 const seen=new Set(),dates=new Set(c.sessions),results=[];
 for(const x of checkpoints){
  req(x&&Object.keys(x).sort().join('|')==='date|exchange|expected|sourceUrl'&&day(x.date)&&['session','closed'].includes(x.expected)&&Object.hasOwn(allowed,x.exchange)&&sourceOK(x),'checkpoint schema');
  const key=x.exchange+'|'+x.date;req(!seen.has(key),'duplicate checkpoint');seen.add(key);
  const inScope=x.date>=c.start&&x.date<=c.end;
  const observed=inScope?(dates.has(x.date)?'session':'closed'):null;
  results.push({...x,observed,status:!inScope?'outside_scope':observed===x.expected?'match':'mismatch'});
 }
 const count=status=>results.filter(x=>x.status===status).length;
 return {format:'INVESTLAB_INDEX_CALENDAR_EVIDENCE_REVIEW_V1',start:c.start,end:c.end,results,matched:count('match'),mismatched:count('mismatch'),outsideScope:count('outside_scope'),calendarVerified:false,sourceIdentityVerified:false,rightsVerified:false,firstAvailableVerified:false,backtestEligible:false,modelEligible:false,requests:0,databaseWrites:0};
}
async function json(p){req((await stat(p)).size<=4000000,'file size');return JSON.parse(await readFile(p,'utf8'));}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [calendarPath,evidencePath]=process.argv.slice(2);req(calendarPath&&evidencePath,'usage: review-index-calendar-evidence.mjs candidate.json evidence.json');
 const e=await json(evidencePath);req(e.format==='INVESTLAB_INDEX_SOURCE_CALENDAR_EVIDENCE_V1','evidence format');
 console.log(JSON.stringify(reviewCalendarEvidence(await json(calendarPath),e.checkpoints),null,2));
}
