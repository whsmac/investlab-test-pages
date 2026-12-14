// Offline inspection of previously collected research history JSON only; no collection or publication.
import {createHash} from 'node:crypto';
import {readFile,stat,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const req=(v,m)=>{if(!v)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const MAX_BYTES=4_000_000,MAX_ROWS=12000,ms=86400000;
export function auditRecoveredIndexHistory(raw){
 req(typeof raw==='string'&&Buffer.byteLength(raw)<=MAX_BYTES,'history size');
 const p=JSON.parse(raw);
 req(p?.format==='INVESTLAB_PATTERN_RESEARCH_V1'&&p.source==='Yahoo Finance unofficial chart endpoint'&&p.calendar==='XNYS exchange_calendars 4.11.1 (US session proxy)'&&p.database_writes===0&&day(p.requestedFrom)&&day(p.asOf)&&p.requestedFrom<=p.asOf,'research history provenance');
 const maps={},series={};
 for(const [ticker,symbol] of [['NDX','^NDX'],['SPX','^GSPC']]){
  const s=p.series?.[ticker];
  req(s?.status==='ok'&&s.ticker===ticker&&s.source_symbol===symbol&&s.priceBasis==='index_close'&&Array.isArray(s.rows)&&s.rows.length>=1&&s.rows.length<=MAX_ROWS&&s.count===s.rows.length,'index identity or row count');
  const map=new Map(),annual={};let prev=null,missing=0,maxGap=0;
  for(const r of s.rows){
   req(exact(r,['date','close'])&&day(r.date)&&r.date>=p.requestedFrom&&r.date<=p.asOf&&(!prev||r.date>prev)&&![0,6].includes(new Date(r.date).getUTCDay())&&(r.close===null||Number.isFinite(r.close)&&r.close>0),'date order, weekend or invalid close');
   if(prev)maxGap=Math.max(maxGap,(Date.parse(r.date)-Date.parse(prev))/ms);
   map.set(r.date,r.close);const y=r.date.slice(0,4);annual[y]=(annual[y]??0)+1;if(r.close===null)missing++;prev=r.date;
  }
  req(s.first===s.rows[0].date&&s.last===s.rows.at(-1).date,'declared endpoints');
  maps[ticker]=map;series[ticker]={sourceSymbol:symbol,priceBasis:s.priceBasis,first:s.first,last:s.last,count:s.count,numeric:s.count-missing,missing,duplicateDates:0,weekendDates:0,maxCalendarGapDays:maxGap,annual};
 }
 const n=maps.NDX,s=maps.SPX,shared=[...n.keys()].filter(d=>s.has(d)),numeric=shared.filter(d=>n.get(d)!==null&&s.get(d)!==null);
 return {format:'INVESTLAB_RECOVERED_INDEX_AUDIT_V1',historySha256:createHash('sha256').update(raw).digest('hex'),source:p.source,calendar:p.calendar,requestedFrom:p.requestedFrom,asOf:p.asOf,series,commonDates:shared.length,commonNumericDates:numeric.length,dateSymmetricDifference:n.size+s.size-2*shared.length,sourceIdentityVerified:false,calendarVerified:false,rightsVerified:false,firstAvailableVerified:false,backtestEligible:false,modelEligible:false,publicReleaseAllowed:false,actualAlertsEnabled:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,output]=process.argv.slice(2);req(input&&output&&(await stat(input)).size<=MAX_BYTES,'usage: audit-recovered-index-history.mjs history.json audit.json');
 const raw=await readFile(input,'utf8');await writeFile(output,JSON.stringify(auditRecoveredIndexHistory(raw),null,2)+'\n',{flag:'wx'});
}
