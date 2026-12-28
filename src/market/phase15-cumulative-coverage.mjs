// Local review metadata only. Never retain tracker numeric values or promote
// isolated observations/forecast editions to an official time series.
import {reportCoordinate,comparisonCoordinate} from './phase15-report-timelines.mjs';
import {publicTableEvidence} from './phase15-contract-public-editions.mjs';

const addDate=(dates,date,value)=>{
 if(!dates.has(date))dates.set(date,value);
 else if(dates.get(date)!==value)dates.set(date,null);
};
function extent(dates){
 let first=null,last=null,count=0,conflicts=0;
 for(const [date,value] of dates){
  if(value===null){conflicts++;continue;}
  count++;if(!first||date<first)first=date;if(!last||date>last)last=date;
 }
 return {count,first,last,conflicts};
}
export function cumulativeCoverage(tracker,investlab,priorityIds){
 const groups=new Map(),priority=new Set(priorityIds),trackerContracts=new Map(),exactContracts=new Map();
 for(const [side,rows] of [['tracker',tracker],['investlab',investlab]]){
  for(const f of rows){
   if(!f)continue;
   const contract=f.id==='dram'||f.id==='ssd_nand';
   if(!contract&&!priority.has(f.id))continue;
   const c=reportCoordinate(f);if(!c)continue;
   const coord=comparisonCoordinate(f);
   if(contract){
    if(side==='tracker'){
     const key=f.id+'@'+f.target;
     trackerContracts.set(key,(trackerContracts.get(key)||0)+1);
     if(coord){const value=JSON.stringify(f.values);if(!exactContracts.has(coord))exactContracts.set(coord,value);else if(exactContracts.get(coord)!==value)exactContracts.set(coord,null);}
    }
    continue;
   }
   if(!coord)continue; // direction/one-sided/invalid numeric coordinates excluded
   let group=groups.get(c.seriesKey);
   if(!group){group={id:f.id,label:f.label,source:f.source,unit:f.unit,kind:f.kind,target:f.target,axis:c.axis,dateKind:c.axis==='report-edition'?f.dateKind:null,tracker:new Map(),investlab:new Map()};groups.set(c.seriesKey,group);}
   addDate(group[side],c.date,JSON.stringify(f.values));
  }
 }
 const summaries=priorityIds.map(id=>({id,trackerMulti:0,investlabMulti:0,bothMulti:0,commonDateCoordinates:0,trackerConflicts:0,investlabConflicts:0,groups:[]}));
 const lookup=new Map(summaries.map(s=>[s.id,s]));
 for(const g of groups.values()){
  const {tracker:a,investlab:b,...meta}=g,t=extent(a),i=extent(b);
  let common=0;for(const [date,value] of a)if(value!==null&&b.has(date)&&b.get(date)!==null)common++;
  const s=lookup.get(g.id);
  s.trackerMulti+=Number(t.count>=2);s.investlabMulti+=Number(i.count>=2);s.bothMulti+=Number(t.count>=2&&i.count>=2);
  s.commonDateCoordinates+=common;s.trackerConflicts+=t.conflicts;s.investlabConflicts+=i.conflicts;
  s.groups.push({...meta,tracker:t,investlab:i,commonDateCoordinates:common});
 }
 for(const s of summaries)s.groups.sort((a,b)=>b.commonDateCoordinates-a.commonDateCoordinates||Math.max(b.tracker.count,b.investlab.count)-Math.max(a.tracker.count,a.investlab.count)||a.label.localeCompare(b.label));
 // Compare the exact selected public-table coordinate only, not a newer edition,
 // a different category or a reported direction. No source fact/range survives.
 const contracts=publicTableEvidence(investlab).coordinates.map(e=>{
  const key=e.series+'@'+e.quarter,trackerRows=trackerContracts.get(key)||0;
  const coordinate=e.fact?comparisonCoordinate(e.fact):null;
  let status;
  if(!coordinate)status='reference-unavailable';
  else if(!trackerRows)status='tracker-missing';
  else if(!exactContracts.has(coordinate))status='basis-difference';
  else if(exactContracts.get(coordinate)===null)status='conflict';
  else status=exactContracts.get(coordinate)===JSON.stringify(e.fact.values)?'same-value':'different-value';
  return {key,label:e.label,quarter:e.quarter,sourceDate:e.sourceDate,kind:e.kind,printed:e.printed,trackerRows,status};
 });
 return {priority:summaries,contracts,trackerMultiIds:summaries.filter(s=>s.trackerMulti>0).length,investlabMultiIds:summaries.filter(s=>s.investlabMulti>0).length,bothMultiIds:summaries.filter(s=>s.bothMulti>0).length,formalResult:null};
}
