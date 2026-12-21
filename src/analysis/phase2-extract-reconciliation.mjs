// Read-only comparison of a pinned table transcription with validated private source snapshots.
// No source selection, value mutation, data upload, prediction or historical availability conclusion.
import {summarizePrivateSourceSnapshots} from './phase2-private-source-snapshot.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
export const EXTRACT_RECONCILIATION=Object.freeze({
 asOf:'2026-12-21',checkpointSha256:'7e27c14a6134e8e03651a391182eee947bdb49d7c170142ea5793d9339aac265',
 snapshotSeries:Object.freeze({I07:Object.freeze({compared:9,matched:9,conflicts:0}),I08:Object.freeze({compared:9,matched:9,conflicts:0}),I09:Object.freeze({compared:74,matched:68,conflicts:6}),I18:Object.freeze({compared:35,matched:35,conflicts:0})}),
 conflictDates:Object.freeze(['2025-01-06','2025-01-23','2026-01-21','2026-01-28','2026-02-04','2026-02-06']),
 status:'unresolved-transcription-vs-source-snapshot',sourceSelected:false,modelEligible:false
});
const FIELDS={I07:['TREASURY_NOMINAL','2 yr'],I08:['TREASURY_NOMINAL','10 yr'],I09:['TREASURY_REAL','10 yr'],I18:['LNS14000000','rawvalue']};
function decimal(v){
 if(v===null)return null;
 req(typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v),'non-decimal source value');
 const [whole,fraction='']=v.split('.'),negative=whole.startsWith('-'),digits=whole.replace(/^-?/,'').replace(/^0+(?=\d)/,''),tail=fraction.replace(/0+$/,'');
 return (negative&&(digits!=='0'||tail)?'-':'')+digits+(tail?'.'+tail:'');
}
export function reconcilePinnedExtract(packet,documents,{ownerId}={}){
 req(packet?.classification==='pinned-official-table-extract-local'&&packet.sha256===EXTRACT_RECONCILIATION.checkpointSha256&&packet.modelEligible===false&&packet.firstAvailableVerified===false,'pinned extract required');
 summarizePrivateSourceSnapshots(documents,{ownerId});
 const lookup=new Map();
 for(const {payload:p} of documents){
  for(const [id,[series,field]] of Object.entries(FIELDS)){
   if(p.seriesId!==series)continue;
   const at=p.rowFields.findIndex(x=>x.toLowerCase()===field);if(at<1)continue;
   for(const r of p.rows){const key=id+'|'+r[0],values=lookup.get(key)??new Set();values.add(decimal(r[at]));lookup.set(key,values);}
  }
 }
 const summaries={},blocked=[];
 for(const id of Object.keys(FIELDS)){
  const rows=packet.series?.[id];req(Array.isArray(rows),'missing extract series');
  const s={compared:0,matched:0,conflicts:0,absent:0,ambiguous:0},seen=new Set();
  for(const row of rows){
   req(typeof row.date==='string'&&!seen.has(row.date),'extract observation key');seen.add(row.date);
   const key=id+'|'+row.date,values=lookup.get(key);
   if(!values){s.absent++;blocked.push({id,date:row.date,reason:'source-observation-absent'});continue;}
   if(values.size!==1){s.ambiguous++;blocked.push({id,date:row.date,reason:'source-vintage-ambiguous'});continue;}
   s.compared++;
   if(values.has(decimal(row.value)))s.matched++;
   else{s.conflicts++;blocked.push({id,date:row.date,reason:'transcription-source-conflict'});}
  }
  summaries[id]=s;
 }
 return {summaries,blocked,sourceSelected:false,rawValuesIncluded:false,actualEmpiricalWindows:0,modelEligible:false,firstAvailableVerified:false};
}
export function extractConflictDates(id,from,to){
 req(typeof from==='string'&&typeof to==='string'&&from<=to,'date bounds');
 return id==='I09'?EXTRACT_RECONCILIATION.conflictDates.filter(d=>d>=from&&d<=to):[];
}
