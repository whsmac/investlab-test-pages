// Convert authorized local provider files into the existing wave screen's JSON input.
// No network, model eligibility, publication, or database operations.
import {validateCalendar} from './audit-index-history.mjs';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const maxBytes=4_000_000;
export function parseProviderIndex(raw,ticker){
 req(typeof raw==='string'&&Buffer.byteLength(raw)<=maxBytes&&['NDX','SPX'].includes(ticker),'source scope');
 let lines=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 if(ticker==='SPX'&&lines[0].startsWith('{\\rtf1')){
  // Only the observed plain-text macOS RTF export layout, not a general RTF reader.
  const i=lines.findIndex(l=>/^\\f0\\fs\d+ \\cf0 (?:D?ATE),SPX\\$/.test(l));
  req(i>=0&&i<30,'unsupported RTF header');
  lines=['DATE,SPX',...lines.slice(i+1).map((l,j,a)=>{
   req(j===a.length-1?l.endsWith('}'):l.endsWith('\\'),'unsupported RTF row');
   return l.slice(0,-1);
  })];
 }
 const header=lines.shift();
 req(ticker==='NDX'?header==='observation_date,NASDAQ100':header==='DATE,SPX','provider header');
 req(lines.length>0&&lines.length<=30000,'row limit');
 const map=new Map();let previous='';
 for(const l of lines){
  const fields=l.split(',');req(fields.length===2,'provider row');
  let [d,v]=fields;
  if(ticker==='SPX'){const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);req(m,'SPX date');d=m[3]+'-'+m[1]+'-'+m[2];}
  req(day(d)&&d>previous,'date order or duplicate');
  const missing=v===''||v==='.';
  req(missing||/^\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>0&&Number(v)<=1e12,'close');
  map.set(d,missing?null:Number(v));previous=d;
 }
 return map;
}
export function prepareWaveInput(raw,ticker,calendar,asOf,{localResearchConfirmed=false}={}){
 req(localResearchConfirmed===true,'local use rights declaration required');
 const c=validateCalendar(calendar),end=c.sessions.indexOf(asOf);
 req(end>=0,'completed cutoff must be an expected session');
 const map=parseProviderIndex(raw,ticker);
 const rows=c.sessions.slice(0,end+1).map(date=>({date,close:map.get(date)??null}));
 req(rows.some(r=>r.close!==null),'no observed closes in calendar range');
 req(rows.at(-1).close!==null,'cutoff close missing; select last completed observed session');
 return {format:'INVESTLAB_LOCAL_WAVE_INPUT_V1',ticker,asOf,calendarSessions:[...c.sessions],rows};
}
async function bounded(path){req((await stat(path)).size<=maxBytes,'file size');return readFile(path,'utf8');}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [ticker,source,calendar,asOf,output,consent]=process.argv.slice(2);
 req(ticker&&source&&calendar&&asOf&&output&&consent==='--confirm-local-research','usage: prepare-local-wave-input.mjs NDX|SPX source calendar.json asOf output.json --confirm-local-research');
 const p=prepareWaveInput(await bounded(source),ticker,JSON.parse(await bounded(calendar)),asOf,{localResearchConfirmed:true});
 await writeFile(output,JSON.stringify(p),{flag:'wx',mode:0o600});
 console.log('Local wave input written; source/calendar/rights not independently verified. No upload.');
}
