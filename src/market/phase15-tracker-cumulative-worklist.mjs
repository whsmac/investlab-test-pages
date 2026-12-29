// 47-row metadata worklist; never a new collection or official parity result.
// Tracker input is unverified by itself. Report editions are not observation days.
import {dailyReviewWorklist} from './phase15-daily-review.mjs';
import {reportCoordinate,comparisonCoordinate} from './phase15-report-timelines.mjs';
import {validDay} from './phase15-model.mjs';
import {publishedSpecs} from './phase15-automatic-history.mjs';
import {LOCAL_HISTORY_SPECS} from './phase15-local-history-compare.mjs';
const native=Object.values({...LOCAL_HISTORY_SPECS,...publishedSpecs});
const nativeFields=['id','label','source','unit','kind','target','sourceDate','dateKind','url'];
const extent=set=>{let first=null,last=null;for(const d of set){if(first===null||d<first)first=d;if(last===null||d>last)last=d;}return {days:set.size,first,last};};
const localCounts=()=>({same:0,different:0,conflict:0,invalid:0,basisGap:0,localOnly:0,withheld:0});
const localBlank=()=>({localReportGroups:0,localReportComparedGroups:0,localReportExceptionGroups:0,localReportCounts:localCounts()});
// DRAM and NAND contract table IDs are sections, never aliases of spot indicators.
const sections=['dram','ssd_nand'];
const blank=()=>({inputRows:0,datedRows:0,unclassifiedRows:0,observation:new Set(),edition:new Set()});
export function trackerCumulativeWorklist(rows,{checkedOn,reportComparison=null,historyComparison=null,localReportComparison=null}={}){
 if(!Array.isArray(rows)||rows.length>100000||!validDay(checkedOn))throw Error('invalid-tracker-cumulative-worklist');
 const work=dailyReviewWorklist(),map=new Map(work.map(w=>[w.id,{...blank(),reportMatches:0,reportDifferences:0,reportConflicts:0,reportBasisGaps:0,historyGroups:0,historyComparedGroups:0,historyExceptionGroups:0,historyHeldGroups:0,...localBlank()}]));
 let otherRows=0;
 for(const row of rows){
  const r=map.get(row?.id);if(!r){otherRows++;continue;}r.inputRows++;
  if((row.asOf!==null&&(!validDay(row.asOf)||row.asOf>checkedOn))||(row.sourceDate!==null&&(!validDay(row.sourceDate)||row.sourceDate>checkedOn))){r.unclassifiedRows++;continue;}
  const c=reportCoordinate(row);
  // Rates/yields are allowed in the existing native-history lane, not in the
  // report-coordinate numeric lane. Require that lane's exact source descriptor.
  const nativeDate=!c&&validDay(row.asOf)&&native.some(s=>nativeFields.every(k=>row[k]===s[k]))&&Array.isArray(row.values)&&row.values.length===1&&Number.isFinite(row.values[0]);
  if(!comparisonCoordinate(row)&&!nativeDate){r.unclassifiedRows++;continue;}
  r.datedRows++;(nativeDate||c.axis==='observation-reference'?r.observation:r.edition).add(nativeDate?row.asOf:c.date);
 }
 for(const x of reportComparison?.results??[]){const r=map.get(x.id);if(!r)continue;if(x.status==='same-value')r.reportMatches++;else if(x.status==='different-value')r.reportDifferences++;else if(x.status==='same-date-conflict')r.reportConflicts++;}
 for(const x of reportComparison?.basisGaps??[]){const r=map.get(x.id);if(r)r.reportBasisGaps++;}
 for(const g of historyComparison?.groups??[]){const r=map.get(g.id);if(r){r.historyGroups++;if(g.numericCompared)r.historyComparedGroups++;if(g.numericEligible===false)r.historyHeldGroups++;if(g.counts&&(g.counts.different||g.counts.conflict||g.counts.invalid||g.counts.basisGap||g.sourceHeld))r.historyExceptionGroups++;}}
 const sectionMap=new Map(sections.map(id=>[id,{id,...localBlank()}]));
 for(const group of localReportComparison?.groups??[]){
  const perId=new Map();
  const tally=(id,status,count=1)=>{
   if(!(map.has(id)||sectionMap.has(id))||!Object.hasOwn(localCounts(),status))return;
   const a=perId.get(id)??localCounts();a[status]+=count;perId.set(id,a);
  };
  if(Array.isArray(group.coordinates)){
   for(const c of group.coordinates)tally(c.indicatorId,c.status);
  }else if(group.reason&&group.eligibleRows===0&&Number.isSafeInteger(group.sourceRows)&&group.sourceRows>=0){
   tally(group.indicatorId,'withheld',group.sourceRows);
  }
  for(const [id,counts] of perId){
   const r=map.get(id)??sectionMap.get(id);r.localReportGroups++;
   if(counts.same+counts.different>0)r.localReportComparedGroups++;
   if(counts.different+counts.conflict+counts.invalid+counts.basisGap+counts.withheld>0)r.localReportExceptionGroups++;
   for(const k of Object.keys(counts))r.localReportCounts[k]+=counts[k];
  }
 }
 const items=work.map(w=>{
  const {observation,edition,...r}=map.get(w.id);
  return {id:w.id,label:w.label,mode:w.mode,route:w.route,...r,observation:extent(observation),edition:extent(edition),
   next:r.inputRows===0?'tracker-input-missing':r.datedRows===0?'basis-review':r.reportDifferences||r.reportConflicts||r.reportBasisGaps||r.historyExceptionGroups||r.historyHeldGroups||r.localReportExceptionGroups||r.unclassifiedRows?'review-exceptions':'compare-existing-first'};
 });
 return {checkedOn,total:items.length,inputRows:rows.length,otherRows,withInput:items.filter(r=>r.inputRows>0).length,withDated:items.filter(r=>r.datedRows>0).length,items,sections:[...sectionMap.values()],stored:false,formalResult:null,collectionExecuted:false};
}
