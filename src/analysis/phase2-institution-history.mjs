// D5/D6: local supplied statements, not independently verified forecasts or empirical performance.
import {readInstitutionPacket} from './phase2-institution-outlook.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {splitEventRows} from './phase2-event-discovery.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const instant=parseResearchInstant;
const key=r=>JSON.stringify([r.groupId,r.institution,r.ticker,r.target,r.precision,r.scenario,r.unit,r.unit==='return_pct'?r.baseDate:null,r.unit==='return_pct'?r.baseValue:null]);
const numeric=r=>r.unit!=='qualitative';
export function buildInstitutionHistory(records,{asOf,ticker,unit='index_points',target='',since=null,observations=[]}={}){
 const cutoff=instant(asOf),lower=since===null?null:instant(since);
 req(cutoff!==null&&(since===null||lower!==null&&lower<=cutoff)&&['NDX','SPX'].includes(ticker)&&['index_points','return_pct','qualitative'].includes(unit)&&typeof target==='string','비교 기준 오류');
 const rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true});
 splitEventRows(observations);
 // Date-only close is not known intraday. Conservatively use only dates strictly before UTC cutoff date.
 const cutoffDay=new Date(cutoff).toISOString().slice(0,10);
 const actual=new Map(observations.filter(r=>r.date<cutoffDay&&Number.isFinite(r.close)).map(r=>[r.date,r.close]));
 const eligible=rows.filter(r=>r.ticker===ticker&&r.unit===unit&&(!target||r.target===target)&&instant(r.publishedAt)<=cutoff);
 const groups=new Map();
 for(const r of eligible){const k=key(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const histories=[];
 for(const [id,list] of groups){
  list.sort((a,b)=>instant(a.publishedAt)-instant(b.publishedAt)||a.id.localeCompare(b.id));
  const slots=[];
  for(const r of list){const t=instant(r.publishedAt);if(slots.at(-1)?.timestamp===t)slots.at(-1).records.push(r);else slots.push({timestamp:t,records:[r]});}
  // A publication range hides older records only from display, never re-labels the first supplied record.
  if(lower!==null&&!slots.some(s=>s.timestamp>=lower))continue;
  const first=slots[0],last=slots.at(-1),sample=list[0],knownBaseline=unit!=='return_pct'||sample.baseDate!==null&&actual.has(sample.baseDate)&&Math.abs(actual.get(sample.baseDate)-sample.baseValue)<=1e-8*Math.max(1,sample.baseValue);
  const entries=slots.flatMap((s,i)=>s.records.map(r=>{
   const prev=slots[i-1],delta=numeric(r)&&s.records.length===1&&prev?.records.length===1&&(unit!=='return_pct'||r.baseDate!==null)?r.value-prev.records[0].value:null;
   let outcomeStatus='target-precision-unresolved',actualValue=null,error=null;
   if(!numeric(r))outcomeStatus='qualitative';
   else if(r.precision==='day'){
    if(r.target>=cutoffDay)outcomeStatus='target-not-completed';
    else if(new Date(s.timestamp).toISOString().slice(0,10)>=r.target)outcomeStatus='not-prior-day-publication';
    else if(s.records.length!==1)outcomeStatus='ambiguous-publication';
    else if(!actual.has(r.target))outcomeStatus='target-close-missing';
    else if(!knownBaseline||unit==='return_pct'&&r.baseDate>=new Date(s.timestamp).toISOString().slice(0,10))outcomeStatus='baseline-unconfirmed';
    else {actualValue=unit==='index_points'?actual.get(r.target):100*(actual.get(r.target)/r.baseValue-1);error=r.value-actualValue;outcomeStatus='local-comparison-only';}
   }
   return {record:r,role:i===0?'first-supplied':i===slots.length-1?'latest-supplied':'revision',ambiguous:s.records.length!==1,change:delta,changeUnit:unit==='return_pct'?'percentage-points':unit==='index_points'?'points':null,outcomeStatus,actualValue,error,visible:lower===null||s.timestamp>=lower};
  }));
  histories.push({id,groupId:sample.groupId,institution:sample.institution,target:sample.target,precision:sample.precision,scenario:sample.scenario,unit,firstSuppliedId:first.records.length===1?first.records[0].id:null,latestSuppliedId:last.records.length===1?last.records[0].id:null,entries,forecastPath:null,sourceVerified:false,modelEligible:false});
 }
 histories.sort((a,b)=>instant(b.entries.at(-1).record.publishedAt)-instant(a.entries.at(-1).record.publishedAt)||a.id.localeCompare(b.id));
 return {histories,suppliedGroupCount:new Set(histories.map(h=>h.groupId)).size,verifiedGroupCount:0,sourceVerified:false,performanceVerified:false,forecastPath:null,modelEligible:false};
}
