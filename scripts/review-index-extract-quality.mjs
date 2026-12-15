// Local diagnostic for an independently permitted text extract; no data acquisition, conversion or export.
// A readable extract is not original bytes, an authenticated index, a verified calendar or training data.
import {createHash} from 'node:crypto';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function reviewIndexExtractQuality(text,{ticker,start='2000-01-01',end,localDiagnosticConfirmed=false}={}){
 if(localDiagnosticConfirmed!==true)throw Error('explicit local diagnostic permission required');
 if(!['NDX','SPX'].includes(ticker)||!day(start)||!day(end)||start>end||start<'2000-01-01')throw Error('scope');
 if(typeof text!=='string'||!text.length||Buffer.byteLength(text)>4000000)throw Error('extract size');
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/),nonblank=lines.map((line,i)=>({line,i:i+1})).filter(x=>x.line.trim()!=='');
 const header=nonblank.shift()?.line??'',headerExact=header==='DATE,'+ticker;
 const seen=new Set(),years=new Map(),issues={malformed:[],invalidDate:[],invalidValue:[],duplicate:[],outOfOrder:[],weekend:[],afterEnd:[]};
 let prev=null,first=null,last=null,total=0,inScope=0,beforeStart=0,weekdayCandidates=0;
 for(const {line,i} of nonblank){
  const m=line.match(/^(\d{2})\/(\d{2})\/(\d{4}),(\d+(?:\.\d+)?)$/);
  if(!m){issues.malformed.push(i);continue;}
  const date=m[3]+'-'+m[1]+'-'+m[2];if(!day(date)){issues.invalidDate.push(i);continue;}
  const v=Number(m[4]);if(!Number.isFinite(v)||v<=0){issues.invalidValue.push(i);continue;}
  total++;if(first===null||date<first)first=date;if(last===null||date>last)last=date;
  const duplicate=seen.has(date);if(duplicate)issues.duplicate.push(i);seen.add(date);
  if(prev!==null&&date<prev)issues.outOfOrder.push(i);prev=date;
  const weekend=[0,6].includes(new Date(date+'T00:00:00Z').getUTCDay());if(weekend)issues.weekend.push(i);
  if(date<start){beforeStart++;continue;}if(date>end){issues.afterEnd.push(i);continue;}
  inScope++;const y=date.slice(0,4);years.set(y,(years.get(y)??0)+1);
  if(!weekend&&!duplicate)weekdayCandidates++;
 }
 return {format:'INVESTLAB_INDEX_EXTRACT_QUALITY_V1',ticker,requestedStart:start,requestedEnd:end,extractHash:createHash('sha256').update(text).digest('hex'),headerExact,first,last,total,inScope,beforeStart,weekdayCandidates,yearRowCounts:Object.fromEntries([...years].sort()),issueCounts:Object.fromEntries(Object.entries(issues).map(([k,v])=>[k,v.length])),issueLines:issues,originalBytesVerified:false,sourceIdentityVerified:false,calendarVerified:false,rightsVerified:false,firstAvailableVerified:false,backtestEligible:false,modelEligible:false,publicReleaseAllowed:false,requests:0,databaseWrites:0};
}
