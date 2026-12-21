// Offline coverage audit only; no fetching, redistribution, verified calendar or model input.
import {createHash} from 'node:crypto';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export const MAX_BYTES=4_000_000,MAX_SESSIONS=12000;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=x=>createHash('sha256').update(x).digest('hex');
const dateList=(a,start,end)=>Array.isArray(a)&&a.length>0&&a.length<=MAX_SESSIONS&&a.every((d,i)=>day(d)&&d>=start&&d<=end&&(i===0||a[i-1]<d));
function sourceUrl(s){try{const u=new URL(s);return typeof s==='string'&&s.length<=2048&&u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}}
export function parseIndexCsv(csv){
 req(typeof csv==='string'&&Buffer.byteLength(csv)<=MAX_BYTES,'CSV size');
 const lines=csv.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 req(lines.shift()==='date,close'&&lines.length>0&&lines.length<=MAX_SESSIONS,'CSV format: date,close');
 const out=new Map();let prev='';
 for(const line of lines){const a=line.split(',');req(a.length===2&&day(a[0])&&a[0]>prev,'CSV date order/duplicate');
  // Explicit missing close is retained; never interpolate or silently discard.
  const s=a[1],missing=s===''||s==='.';
  req(missing||/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&Number.isFinite(Number(s))&&Number(s)>0,'CSV close');
  out.set(a[0],missing?null:Number(s));prev=a[0];
 }return out;
}
export function validateCalendar(c){
 req(exact(c,['format','start','end','timezone','calendar','sourceRef','sessions','calendarVerified'])&&c.format==='INVESTLAB_INDEX_CALENDAR_CANDIDATE_V1'&&c.timezone==='America/New_York'&&c.calendar==='XNYS_PROXY'&&typeof c.sourceRef==='string'&&c.sourceRef.trim().length>0&&c.sourceRef.length<=200&&c.calendarVerified===false,'calendar candidate format');
 req(day(c.start)&&day(c.end)&&c.start>='2000-01-01'&&c.end>=c.start&&dateList(c.sessions,c.start,c.end),'calendar scope');
 req(c.sessions.every(d=>![0,6].includes(new Date(d).getUTCDay())),'weekend session candidate');return c;
}
function validateInput(x,c,ticker){
 req(exact(x,['metadata','csv'])&&exact(x.metadata,['ticker','priceBasis','currency','sourceUrl','sourceName','acquiredDate','rightsScope','rightsEvidenceRef','fileSha256'])&&x.metadata.ticker===ticker&&x.metadata.priceBasis==='index_close'&&x.metadata.currency==='USD'&&sourceUrl(x.metadata.sourceUrl)&&typeof x.metadata.sourceName==='string'&&x.metadata.sourceName.trim()&&x.metadata.sourceName.length<=100&&day(x.metadata.acquiredDate)&&x.metadata.acquiredDate>=c.end,'source metadata');
 req(x.metadata.rightsScope==='LOCAL_RESEARCH_DECLARED'&&typeof x.metadata.rightsEvidenceRef==='string'&&x.metadata.rightsEvidenceRef.trim().length>0&&x.metadata.rightsEvidenceRef.length<=300,'local research permission declaration required');
 req(hex(x.metadata.fileSha256)&&typeof x.csv==='string'&&sha(x.csv)===x.metadata.fileSha256,'file hash mismatch');
 const map=parseIndexCsv(x.csv);req([...map.keys()].every(d=>d>=c.start&&d<=c.end),'CSV date outside requested scope');return map;
}
function stats(map,c){
 const expected=new Set(c.sessions),missing=[],explicitMissing=[],extra=[],nonSessionBlank=[];let maxGap=0,gap=0;
 for(const d of c.sessions){if(!map.has(d)||map.get(d)===null){missing.push(d);if(map.has(d))explicitMissing.push(d);gap++;maxGap=Math.max(gap,maxGap);}else gap=0;}
 for(const [d,v] of map)if(!expected.has(d)){if(v===null)nonSessionBlank.push(d);else extra.push(d);}
 const dates=c.sessions.filter(d=>map.has(d)&&map.get(d)!==null);
 return {expected:c.sessions.length,valid:dates.length,first:dates[0]??null,last:dates.at(-1)??null,coverage:dates.length/c.sessions.length,missing,explicitMissing,extra,nonSessionBlank,maxConsecutiveMissing:maxGap};
}
export function auditIndexHistory(calendar,inputs,{localResearchConfirmed=false}={}){
 req(localResearchConfirmed===true,'explicit local research confirmation required');const c=validateCalendar(calendar);
 req(exact(inputs,['NDX','SPX']),'both index files required');
 const maps=Object.fromEntries(['NDX','SPX'].map(t=>[t,validateInput(inputs[t],c,t)]));
 const s=Object.fromEntries(['NDX','SPX'].map(t=>[t,stats(maps[t],c)]));
 const common=c.sessions.filter(d=>['NDX','SPX'].every(t=>maps[t].has(d)&&maps[t].get(d)!==null));
 const years=[];for(let y=Number(c.start.slice(0,4));y<=Number(c.end.slice(0,4));y++){const ds=c.sessions.filter(d=>d.startsWith(String(y)+'-'));years.push({year:y,expected:ds.length,ndx:ds.filter(d=>maps.NDX.get(d)>0).length,spx:ds.filter(d=>maps.SPX.get(d)>0).length,common:ds.filter(d=>maps.NDX.get(d)>0&&maps.SPX.get(d)>0).length});}
 return {format:'INVESTLAB_INDEX_HISTORY_AUDIT_V1',requestedStart:c.start,requestedEnd:c.end,calendarCandidate:c.calendar,calendarHash:sha(JSON.stringify(c)),sourceHashes:{NDX:inputs.NDX.metadata.fileSha256,SPX:inputs.SPX.metadata.fileSha256},series:s,common:{count:common.length,first:common[0]??null,last:common.at(-1)??null,coverage:common.length/c.sessions.length},years,
  completeAgainstSuppliedCalendar:s.NDX.missing.length===0&&s.SPX.missing.length===0&&s.NDX.extra.length===0&&s.SPX.extra.length===0,calendarVerified:false,sourceIdentityVerified:false,rightsVerified:false,firstAvailableVerified:false,backtestEligible:false,publicReleaseAllowed:false,modelEligible:false,actualAlertsEnabled:false,requests:0,databaseWrites:0};
}
// Diagnostic of possible research windows against supplied sessions only.
// Never certify the calendar, source rights, historical availability or backtest eligibility.
export function auditIndexStudyReadiness(calendar,inputs,{localResearchConfirmed=false,studies}={}){
 const a=auditIndexHistory(calendar,inputs,{localResearchConfirmed}),c=validateCalendar(calendar);
 req(Array.isArray(studies)&&studies.length>=1&&studies.length<=24,'study scope count');
 const seen=new Set(),results=[];
 const missing=Object.fromEntries(['NDX','SPX'].map(t=>[t,new Set(a.series[t].missing)]));
 const extras=Object.fromEntries(['NDX','SPX'].map(t=>[t,new Set(a.series[t].extra)]));
 for(const study of studies){
  req(exact(study,['id','start','end','lookback','horizon'])&&typeof study.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(study.id)&&!seen.has(study.id)&&day(study.start)&&day(study.end)&&study.start>='2000-01-01'&&study.end>=study.start&&Number.isInteger(study.lookback)&&study.lookback>=1&&study.lookback<=2520&&Number.isInteger(study.horizon)&&study.horizon>=1&&study.horizon<=1260,'study scope');seen.add(study.id);
  const {id,start,end,lookback,horizon}=study,inside=d=>d>=start&&d<=end;
  const sessions=c.sessions.filter(inside),scopeCovered=start>=c.start&&end<=c.end,needed=lookback+horizon;
  const lanes={};
  for(const t of ['NDX','SPX','common']){
   const absent=d=>t==='common'?missing.NDX.has(d)||missing.SPX.has(d):missing[t].has(d);
   // Positive close on a date excluded by the candidate calendar is a conflict, not an extra session.
   const unexpected=[...new Set(t==='common'?[...extras.NDX,...extras.SPX]:extras[t])].filter(inside).sort();
   let run=0,longest=0,potential=0,disjoint=0,missingCount=0;const gaps=[];let gap=null;
   for(const d of sessions){
    if(absent(d)){missingCount++;run=0;if(gap===null){gap={start:d,end:d,count:1};gaps.push(gap);}else{gap.end=d;gap.count++;}}
    else{gap=null;run++;longest=Math.max(longest,run);if(run>=needed)potential++;if(run%needed===0)disjoint++;}
   }
   lanes[t]={valid:sessions.length-missingCount,missing:missingCount,missingRuns:gaps,unexpectedDates:unexpected,longestCandidateRun:longest,
    potentialOverlappingWindows:scopeCovered&&unexpected.length===0?potential:null,
    potentialDisjointWindows:scopeCovered&&unexpected.length===0?disjoint:null,
    candidateComplete:scopeCovered&&sessions.length>0&&missingCount===0&&unexpected.length===0};
  }
  results.push({id,start,end,lookback,horizon,requiredCandidateSessions:needed,scopeCovered,candidateSessionCount:sessions.length,firstCandidate:sessions[0]??null,lastCandidate:sessions.at(-1)??null,lanes,independentSampleCount:null,backtestEligible:false});
 }
 return {format:'INVESTLAB_INDEX_STUDY_READINESS_V1',calendarHash:a.calendarHash,sourceHashes:a.sourceHashes,studies:results,calendarVerified:false,sourceIdentityVerified:false,rightsVerified:false,firstAvailableVerified:false,backtestEligible:false,modelEligible:false,actualAlertsEnabled:false,publicReleaseAllowed:false,requests:0,databaseWrites:0};
}
async function readBounded(p){req((await stat(p)).size<=MAX_BYTES,'local file size');return readFile(p,'utf8');}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [calendarPath,metadataPath,ndxPath,spxPath,output,confirm,studyPath]=process.argv.slice(2);
 req(calendarPath&&metadataPath&&ndxPath&&spxPath&&output&&confirm==='--confirm-local-research','usage: audit-index-history.mjs calendar.json metadata.json ndx.csv spx.csv audit.json --confirm-local-research [study-scopes.json]');
 const c=JSON.parse(await readBounded(calendarPath)),m=JSON.parse(await readBounded(metadataPath));req(exact(m,['NDX','SPX']),'metadata file scope');
 const inputs={NDX:{metadata:m.NDX,csv:await readBounded(ndxPath)},SPX:{metadata:m.SPX,csv:await readBounded(spxPath)}};
 const r=studyPath?auditIndexStudyReadiness(c,inputs,{localResearchConfirmed:true,studies:JSON.parse(await readBounded(studyPath))}):auditIndexHistory(c,inputs,{localResearchConfirmed:true});
 await writeFile(output,JSON.stringify(r,null,2)+'\n',{flag:'wx'});
}
