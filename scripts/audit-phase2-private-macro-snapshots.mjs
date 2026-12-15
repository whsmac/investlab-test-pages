// Private, offline snapshot integrity audit. No source transport or observation output.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const req=(ok,m)=>{if(!ok)throw Error(m)};
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const day=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:null};
const allowed=['FED_H6_DDP_MONTHLY','FED_H41_OFFICIAL_XML'];
export function auditPrivateMacroSnapshots(manifestText,lookup,{consent=false}={}){
 req(consent===true&&typeof lookup==='function','explicit local consent required');
 const m=JSON.parse(manifestText);
 req(Array.isArray(m.entries)&&m.entries.length===2&&new Set(m.entries.map(e=>e.source)).size===2&&m.entries.every(e=>allowed.includes(e.source)),'exact two-source archive scope');
 req(m.actual_alerts_enabled===false&&m.independent_backup_verified===false&&m.head===m.entries.at(-1).hash&&m.entries.every((e,i)=>e.seq===i+1&&hex(e.hash)&&hex(e.snapshot_sha256)&&hex(e.response_sha256)&&(i===0||e.previous===m.entries[i-1].hash)&&e.raw_retained===false&&e.first_available_verified===false),'manifest chain or boundary');
 const summaries=m.entries.map(e=>{
  const raw=lookup(e.snapshot_sha256);req(typeof raw==='string'&&hash(raw)===e.snapshot_sha256,'stored snapshot SHA-256 mismatch');
  const s=JSON.parse(raw),monthly=e.source===allowed[0],series=monthly?s.series?.FED_M2_SA_BILLIONS:s;
  req(s.source===e.source&&s.retrieved_at===e.retrieved_at&&s.response_sha256===e.response_sha256&&s.first_available_at===null&&s.backtest_eligible===false&&s.actual_alerts_enabled===false&&s.database_writes===0&&hex(s.content_hash),'snapshot metadata boundary');
  req(series&&series.frequency===(monthly?'monthly':'weekly')&&series.unit===(monthly?'USD_billions':'USD_millions')&&Array.isArray(series.rows)&&series.rows.length>0,'series identity');
  const rows=series.rows,seen=new Set();let previous=null,gaps=0;
  for(const row of rows){req(Array.isArray(row)&&row.length===2,'row shape');const [d,v]=row,t=day(d);req(t!==null&&!seen.has(d)&&(previous===null||d>previous)&&(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v)),'date/order/value');req(monthly?d.slice(8)==='01':new Date(t).getUTCDay()===3,'frequency');if(previous!==null){const delta=monthly?(Number(d.slice(0,4))-Number(previous.slice(0,4)))*12+Number(d.slice(5,7))-Number(previous.slice(5,7)):(t-day(previous))/604800000;req(Number.isInteger(delta)&&delta>=1,'period step');gaps+=delta-1}previous=d;seen.add(d);}
  req(rows.length===e.coverage.count&&rows[0][0]===e.coverage.first&&rows.at(-1)[0]===e.coverage.last,'coverage mismatch');
  return {source:e.source,frequency:series.frequency,unit:series.unit,rows:rows.length,from1990:rows.filter(x=>x[0]>='1990-01-01').length,from2010:rows.filter(x=>x[0]>='2010-01-01').length,first:rows[0][0],last:rows.at(-1)[0],missingPeriods:gaps,invalid:0,duplicates:0,nonascending:0,storedSnapshotSha256Verified:true,responseHashDeclarationMatches:true,manifestCoverageMatches:true,originalResponseVerified:false,firstAvailableVerified:false,modelEligible:false};
 });
 return {summaries,manifestPointerChainVerified:true,manifestCanonicalHashesVerified:false,originalResponseVerified:false,rightsVerified:false,firstAvailableVerified:false,independentBackupVerified:false,actualEmpiricalResults:null,modelEligible:false,actualAlertsEnabled:false,databaseWrites:0,sourceRequests:0};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 req(process.argv.length===4&&process.argv[2]==='--local-private-archive','usage: node script --local-private-archive PRIVATE_ARCHIVE_DIRECTORY');
 const dir=resolve(process.argv[3]),m=readFileSync(resolve(dir,'primary-manifest.json'),'utf8');
 console.log(JSON.stringify(auditPrivateMacroSnapshots(m,id=>readFileSync(resolve(dir,'snapshots',id+'.json'),'utf8'),{consent:true}),null,2));
}
