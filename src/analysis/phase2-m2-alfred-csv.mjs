// ALFRED user-held "Observations by Real-Time Period" CSV adapter.
// Date-level archive inspection only: no acquisition, no inferred publication timestamp.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500;
const req=(v,m)=>{if(!v)throw new TypeError(m);};
const validValue=v=>v==='.'||/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v));
export const M2_ARCHIVE_HEADER='period_start_date,M2SL,realtime_start_date,realtime_end_date';
// Caller attestation is not an independent license check. Actual archives without confirmed
// use rights must remain metadata-only. No archive contents written or transmitted here.
export function importM2RealTimeCsv(csv,metadata){
 const m=metadata??{};
 req(['synthetic','observed'].includes(m.datasetClass)&&m.seriesId==='M2SL'&&m.sourceId==='ALFRED:M2SL'&&m.unit==='USD-billions'&&m.frequency==='monthly'&&m.seasonalAdjustment==='seasonally-adjusted'&&day(m.fileCreatedDate)&&text(m.evidenceRef),'M2 archive metadata');
 req(m.datasetClass==='synthetic'?m.rightsStatus==='synthetic-only':m.existingUpload===true&&m.rightsStatus==='a01-offline-point-in-time-confirmed'&&text(m.rightsEvidenceRef)&&m.sourceIdentityVerified===true,'M2 archive rights/scope');
 req(Array.isArray(m.declaredVintageDates)&&m.declaredVintageDates.length>0&&m.declaredVintageDates.length<=15000&&m.declaredVintageDates.every((d,i)=>day(d)&&d<=m.fileCreatedDate&&(!i||d>m.declaredVintageDates[i-1])),'strict archived vintage-date manifest');
 const declared=m.declaredVintageDates.filter(x=>x>='2000-01-01');
 req(declared.length>0,'no in-scope vintage dates');
 req(typeof csv==='string'&&csv.length<=8000000,'bounded local CSV');
 const lines=csv.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 req(lines.shift()===M2_ARCHIVE_HEADER&&lines.length>0&&lines.length<=250000,'exact M2 CSV header/row count');
 const rows=[];let excludedBefore2000=0,outsideDeclaredRange=0;
 for(const l of lines){
  const parts=l.split(',');req(parts.length===4,'CSV field count');
  const [observationDate,rawValue,vintageFrom,vintageThrough]=parts;
  req(day(observationDate)&&observationDate.slice(8)==='01'&&day(vintageFrom)&&day(vintageThrough)&&observationDate<=vintageFrom&&vintageFrom<=vintageThrough&&vintageFrom<=m.fileCreatedDate&&validValue(rawValue),'M2 date/value/interval');
  if(observationDate<'2000-01-01'){excludedBefore2000++;continue;}
  if(vintageThrough<declared[0]||vintageFrom>declared.at(-1)){outsideDeclaredRange++;continue;}
  rows.push({observationDate,value:rawValue==='.'?null:Number(rawValue),vintageFrom,vintageThrough,
    vintageId:'M2SL:'+observationDate+':'+vintageFrom+':'+vintageThrough,publishedAt:null,verifiedAvailableAt:null,firstAvailableVerified:false});
 }
 rows.sort((a,b)=>a.observationDate.localeCompare(b.observationDate)||a.vintageFrom.localeCompare(b.vintageFrom));
 for(let i=1;i<rows.length;i++)if(rows[i-1].observationDate===rows[i].observationDate)req(rows[i].vintageFrom>rows[i-1].vintageThrough,'overlapping or duplicate real-time intervals');
 return {format:'INVESTLAB_M2_ALFRED_CSV_DATE_ARCHIVE_V1',seriesId:m.seriesId,sourceId:m.sourceId,unit:m.unit,frequency:m.frequency,
  datasetClass:m.datasetClass,fileCreatedDate:m.fileCreatedDate,evidenceRef:m.evidenceRef,declaredVintageDates:declared,rows,excludedBefore2000,outsideDeclaredRange,
  dateLevelOnly:true,sourceRightsIndependentlyVerified:false,firstAvailableVerified:false,actualTimelineEligible:false,modelEligible:false};
}
// Only declared archive snapshot dates, never a reconstructed intraday release and never
// silent extrapolation beyond the archive. Gaps/missing values are explicit.
export function selectM2ArchiveDate(archive,date){
 req(archive?.format==='INVESTLAB_M2_ALFRED_CSV_DATE_ARCHIVE_V1'&&Array.isArray(archive.rows)&&Array.isArray(archive.declaredVintageDates)&&archive.declaredVintageDates.includes(date),'declared archive vintage date required');
 const groups=new Map();
 for(const r of archive.rows){
  if(r.observationDate>date)continue;
  if(!groups.has(r.observationDate))groups.set(r.observationDate,[]);
  if(r.vintageFrom<=date&&date<=r.vintageThrough)groups.get(r.observationDate).push(r);
 }
 const observations=[...groups.entries()].map(([observationDate,rr])=>{
  if(rr.length!==1)return {observationDate,value:null,status:rr.length?'ambiguous':'not-covered',vintageId:null};
  const r=rr[0];return {observationDate,value:r.value,status:r.value===null?'explicit-missing':'date-level-candidate',vintageId:r.vintageId};
 });
 return {date,observations,dateLevelOnly:true,publishedAt:null,verifiedAvailableAt:null,firstAvailableVerified:false,actualTimelineEligible:false,modelEligible:false};
}
