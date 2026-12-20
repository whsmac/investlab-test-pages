// Offline FRED/ALFRED output_type=1 JSON; date-level archive only.
// Current FRED/ALFRED terms restrict software/AI development; observed archive inputs remain blocked, synthetic fixtures only.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const txt=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500;
export const ALFRED_IMPORT_FORMAT='INVESTLAB_ALFRED_LOCAL_V1';
export const ALFRED_CANDIDATES=Object.freeze({I01:'M2SL',I02:'WALCL',I08:'DGS10',I18:'UNRATE',I19:'ICSA',I20:'INDPRO'});
export function importAlfredVintages(packet,{consent=false}={}){
 req(consent===true&&exact(packet,['format','metadata','pages'])&&packet.format===ALFRED_IMPORT_FORMAT,'local research consent or format');
 const m=packet.metadata;
 req(exact(m,['indicatorId','seriesId','unit','frequency','seasonalAdjustment','metadataRef','request','acquiredDate','datasetClass'])&&Object.hasOwn(ALFRED_CANDIDATES,m.indicatorId)&&ALFRED_CANDIDATES[m.indicatorId]===m.seriesId&&[m.unit,m.frequency,m.seasonalAdjustment,m.metadataRef].every(txt)&&m.datasetClass==='synthetic'&&day(m.acquiredDate),'declared series metadata');
 const q=m.request;
 req(exact(q,['observation_start','observation_end','realtime_start','realtime_end','units','output_type','file_type','order_by','sort_order'])&&['observation_start','observation_end','realtime_start','realtime_end'].every(k=>day(q[k]))&&q.observation_start>='2000-01-01'&&q.observation_start<=q.observation_end&&q.realtime_start<=q.realtime_end&&q.observation_end<=m.acquiredDate&&q.realtime_end<=m.acquiredDate&&q.units==='lin'&&q.output_type===1&&q.file_type==='json'&&q.order_by==='observation_date'&&q.sort_order==='asc','untransformed bounded real-time request required');
 req(Array.isArray(packet.pages)&&packet.pages.length>=1&&packet.pages.length<=100,'page count');
 let total=null,offset=0,rows=[];
 for(const page of packet.pages){
  req(exact(page,[...Object.keys(q),'count','offset','limit','observations'])&&Object.keys(q).every(k=>page[k]===q[k])&&Number.isInteger(page.count)&&page.count>=0&&page.count<=250000&&Number.isInteger(page.limit)&&page.limit>=1&&page.limit<=100000&&page.offset===offset&&Array.isArray(page.observations)&&page.observations.length===Math.min(page.limit,page.count-offset),'response metadata or incomplete page');
  if(total===null)total=page.count;
  req(page.count===total&&offset+page.observations.length<=total&&(page.observations.length>0||packet.pages.length===1),'page count drift or empty extra page');
  for(const o of page.observations){
   req(exact(o,['date','realtime_start','realtime_end','value'])&&day(o.date)&&day(o.realtime_start)&&day(o.realtime_end)&&o.date>=q.observation_start&&o.date<=q.observation_end&&o.date<=o.realtime_start&&o.realtime_start>=q.realtime_start&&o.realtime_end<=q.realtime_end&&o.realtime_start<=o.realtime_end,'observation or vintage interval');
   req(typeof o.value==='string'&&o.value.length<=100&&(o.value==='.'||/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(o.value)&&Number.isFinite(Number(o.value))),'invalid raw observation value');
   rows.push({observationDate:o.date,vintageFrom:o.realtime_start,vintageThrough:o.realtime_end,rawValue:o.value,value:o.value==='.'?null:Number(o.value),versionId:m.seriesId+':'+o.date+':'+o.realtime_start+':'+o.realtime_end});
  }
  offset+=page.observations.length;
 }
 req(offset===total,'incomplete pagination');
 rows.sort((a,b)=>a.observationDate.localeCompare(b.observationDate)||a.vintageFrom.localeCompare(b.vintageFrom));
 let previous=null,gaps=0,changes=0;
 for(const r of rows){
  const same=previous?.observationDate===r.observationDate;
  if(same){
   req(r.vintageFrom>previous.vintageThrough,'overlapping or duplicate vintage intervals');
   if(Date.parse(r.vintageFrom+'T00:00:00Z')-Date.parse(previous.vintageThrough+'T00:00:00Z')>86400000)gaps++;
   if(r.value!==previous.value)changes++;
  }
  r.archiveSequence=same?previous.archiveSequence+1:1;
  r.initialReleaseVerified=false;r.publishedAt=null;r.availableAt=null;r.firstAvailableVerified=false;previous=r;
 }
 return {format:'INVESTLAB_ALFRED_DATE_ARCHIVE_V1',metadata:structuredClone(m),rows,rowCount:rows.length,observationCount:new Set(rows.map(x=>x.observationDate)).size,missingCount:rows.filter(x=>x.value===null).length,intervalGapCount:gaps,valueChangeCount:changes,sourceIdentityVerified:false,definitionEquivalenceVerified:false,rightsVerified:false,firstAvailableVerified:false,actualTimelineEligible:false,modelEligible:false,actualAlertsEnabled:false};
}
export function selectAlfredDateSnapshot(archive,date){
 req(archive?.format==='INVESTLAB_ALFRED_DATE_ARCHIVE_V1'&&Array.isArray(archive.rows)&&day(date)&&date>=archive.metadata.request.realtime_start&&date<=archive.metadata.request.realtime_end,'date snapshot scope');
 const groups=new Map();
 for(const r of archive.rows){if(r.observationDate>date)continue;const g=groups.get(r.observationDate)??[];if(r.vintageFrom<=date&&date<=r.vintageThrough)g.push(r);groups.set(r.observationDate,g);}
 const observations=[...groups].map(([observationDate,g])=>g.length===1?{observationDate,status:g[0].value===null?'explicit-missing':'date-level-candidate',value:g[0].value,versionId:g[0].versionId}:{observationDate,status:g.length?'ambiguous':'not-covered',value:null,versionId:null});
 return {date,observations,dateLevelOnly:true,firstAvailableVerified:false,modelEligible:false,actualTimelineEligible:false};
}
