// Local daily macro adapter for the existing short-environment matcher.
// No network, raw-data publication or database writes.
import {createHash} from 'node:crypto';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {validateCalendar} from './audit-index-history.mjs';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const MAX_BYTES=4_000_000;
const sha=raw=>createHash('sha256').update(raw).digest('hex');
export function parseDailyMacro(raw,series){
 req(['DGS10','VIXCLS'].includes(series)&&typeof raw==='string'&&Buffer.byteLength(raw)<=MAX_BYTES,'daily macro scope');
 const lines=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 req(lines.shift()==='observation_date,'+series&&lines.length>0&&lines.length<=30000,'daily macro header');
 const map=new Map();let prev='';
 for(const l of lines){
  const fields=l.split(',');req(fields.length===2,'daily macro row');
  const [d,v]=fields;req(day(d)&&d>prev,'date order or duplicate');
  const missing=v===''||v==='.',n=Number(v);
  req(missing||/^[+-]?\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(n)&&(series==='VIXCLS'?n>0&&n<=200:n>=-5&&n<=30),'daily macro value');
  map.set(d,missing?null:n);prev=d;
 }
 return map;
}
// U.S. Treasury direct Daily Treasury Par Yield Curve Rates CSV.
export function parseTreasuryYield(raw){
 req(typeof raw==='string'&&Buffer.byteLength(raw)<=MAX_BYTES,'Treasury CSV scope');
 const lines=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 // Treasury date/rate CSV contains plain numeric fields, optionally quoted.
 const fields=line=>line.split(',').map(s=>{s=s.trim();if(/^"[^"]*"$/.test(s))return s.slice(1,-1);req(!s.includes('"'),'Treasury CSV quote');return s;});
 const header=fields(lines.shift()??'');
 req(header[0]==='Date'&&header.filter(s=>s==='10 Yr').length===1&&new Set(header).size===header.length&&lines.length>0&&lines.length<=30000,'Treasury CSV header');
 const column=header.indexOf('10 Yr'),map=new Map();
 for(const line of lines){
  const a=fields(line);req(a.length===header.length,'Treasury CSV row');
  const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(a[0]);req(m,'Treasury date');
  const d=m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');
  req(day(d)&&!map.has(d),'Treasury date or duplicate');
  const v=a[column],missing=['','N/A','.'].includes(v),n=Number(v);
  req(missing||/^[+-]?\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(n)&&n>=-5&&n<=30,'Treasury 10-year yield');
  map.set(d,missing?null:n);
 }
 return new Map([...map].sort(([a],[b])=>a.localeCompare(b)));
}
export function prepareDailyEnvironment(yieldRaw,vixRaw,calendar,asOf,{localResearchConfirmed=false,yieldSource='fred'}={}){
 req(localResearchConfirmed===true,'local use rights declaration required');
 const c=validateCalendar(calendar),end=c.sessions.indexOf(asOf);req(end>=0,'cutoff must be a candidate session');
 req(['fred','treasury'].includes(yieldSource),'explicit yield source');
 const y=yieldSource==='treasury'?parseTreasuryYield(yieldRaw):parseDailyMacro(yieldRaw,'DGS10'),v=parseDailyMacro(vixRaw,'VIXCLS');
 const yieldEvidenceHash=sha(yieldRaw),vixEvidenceHash=sha(vixRaw);
 // The existing matcher applies prior exact-session availability; no interpolation.
 return c.sessions.slice(0,end+1).flatMap(date=>{
  const yieldPct=y.get(date),vix=v.get(date);
  return Number.isFinite(yieldPct)&&Number.isFinite(vix)?[{date,vix,yieldPct,vixEvidenceHash,yieldEvidenceHash}]:[];
 });
}
async function bounded(path){req((await stat(path)).size<=MAX_BYTES,'file size');return readFile(path,'utf8');}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [yieldPath,vixPath,calendar,asOf,output,consent,sourceFlag]=process.argv.slice(2);
 req(yieldPath&&vixPath&&calendar&&asOf&&output&&consent==='--confirm-local-research'&&[undefined,'--treasury-yield'].includes(sourceFlag),'usage: prepare-local-daily-environment.mjs DGS10.csv VIXCLS.csv calendar.json asOf output.json --confirm-local-research [--treasury-yield]');
 const data=prepareDailyEnvironment(await bounded(yieldPath),await bounded(vixPath),JSON.parse(await bounded(calendar)),asOf,{localResearchConfirmed:true,yieldSource:sourceFlag==='--treasury-yield'?'treasury':'fred'});
 await writeFile(output,JSON.stringify(data),{flag:'wx',mode:0o600});
 console.log('Local daily environment rows: '+data.length+'; rights and publication time unverified. No upload.');
}
