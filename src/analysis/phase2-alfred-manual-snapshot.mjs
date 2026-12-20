// Offline manual ALFRED full-observation matrix. No API key, fetch, archive extraction or timeline promotion.
// Current FRED/ALFRED terms restrict software/AI development; observed archive inputs remain blocked, synthetic fixtures only.
import {ALFRED_CANDIDATES} from './phase2-alfred-vintage-import.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const txt=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500&&!/[\t\r\n]/.test(x);
export const ALFRED_MANUAL_FORMAT='INVESTLAB_ALFRED_MANUAL_MATRIX_V1';
export function importAlfredManualMatrix(packet,{consent=false}={}){
 req(consent===true&&exact(packet,['format','metadata','dataText','readmeText'])&&packet.format===ALFRED_MANUAL_FORMAT,'local consent or format');
 const m=packet.metadata;
 req(exact(m,['indicatorId','seriesId','outputFormat','units','acquiredDate','datasetClass','observationHeader','columns','definitionRef'])&&Object.hasOwn(ALFRED_CANDIDATES,m.indicatorId)&&ALFRED_CANDIDATES[m.indicatorId]===m.seriesId&&m.outputFormat==='all-observations-by-vintage-date'&&m.units==='levels'&&day(m.acquiredDate)&&m.datasetClass==='synthetic'&&txt(m.observationHeader)&&txt(m.definitionRef),'manual metadata');
 req(Array.isArray(m.columns)&&m.columns.length>=1&&m.columns.length<=255&&m.columns.every((x,i)=>exact(x,['header','vintageDate'])&&txt(x.header)&&day(x.vintageDate)&&x.vintageDate<=m.acquiredDate&&(i===0||m.columns[i-1].vintageDate<x.vintageDate))&&new Set([m.observationHeader,...m.columns.map(x=>x.header)]).size===m.columns.length+1,'unique chronological column mapping');
 req(typeof packet.dataText==='string'&&packet.dataText.length>0&&packet.dataText.length<=4_000_000&&typeof packet.readmeText==='string'&&packet.readmeText.trim().length>0&&packet.readmeText.length<=500_000,'bounded data and README required');
 // README retained verbatim; header mapping is declared, not independently extracted from source.
 const lines=packet.dataText.replace(/^\uFEFF/,'').replace(/(?:\r?\n)+$/,'').split(/\r?\n/);
 const expected=[m.observationHeader,...m.columns.map(x=>x.header)];
 req(lines.shift()===expected.join('\t')&&lines.length>=1&&lines.length*m.columns.length<=250000,'header or matrix size');
 let prev='',missing=0,blank=0,pre2000=0;
 const rows=[];
 for(const line of lines){
  const [date,...cells]=line.split('\t');
  req(day(date)&&date>prev&&date<=m.acquiredDate&&cells.length===m.columns.length,'date order or row width');prev=date;
  const values=cells.map((raw,i)=>{
   req(raw.length<=100&&(raw===''||raw==='.'||/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)&&Number.isFinite(Number(raw))),'invalid value');
   const vintageDate=m.columns[i].vintageDate;
   req(date<=vintageDate||raw===''||raw==='.' ,'future observation value in snapshot');
   return {vintageDate,rawValue:raw,value:raw===''||raw==='.'?null:Number(raw),status:raw===''?'blank-unavailable':raw==='.'?'explicit-missing':'date-level-candidate'};
  });
  if(date<'2000-01-01'){pre2000++;continue;}
  for(const x of values){if(x.status==='blank-unavailable')blank++;if(x.status==='explicit-missing')missing++;}
  rows.push({observationDate:date,values});
 }
 return {format:'INVESTLAB_ALFRED_MANUAL_ARCHIVE_V1',metadata:structuredClone(m),readmeText:packet.readmeText,dataText:packet.dataText,rows,observationCount:rows.length,pre2000Excluded:pre2000,blankCount:blank,explicitMissingCount:missing,sourceIdentityVerified:false,readmeMappingVerified:false,definitionEquivalenceVerified:false,rightsVerified:false,firstAvailableVerified:false,actualTimelineEligible:false,modelEligible:false,actualAlertsEnabled:false};
}
export function selectManualAlfredSnapshot(archive,vintageDate){
 req(archive?.format==='INVESTLAB_ALFRED_MANUAL_ARCHIVE_V1'&&day(vintageDate),'archive/date');
 const col=archive.metadata.columns.findIndex(x=>x.vintageDate===vintageDate);
 if(col<0)return {vintageDate,status:'snapshot-not-supplied',observations:[],actualTimelineEligible:false,modelEligible:false,firstAvailableVerified:false};
 const observations=archive.rows.filter(x=>x.observationDate<=vintageDate).map(r=>({observationDate:r.observationDate,...r.values[col],publishedAt:null,availableAt:null,firstAvailableVerified:false}));
 return {vintageDate,status:'date-level-only',observations,actualTimelineEligible:false,modelEligible:false,firstAvailableVerified:false};
}
