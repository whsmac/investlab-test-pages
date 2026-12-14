// Offline review of registered core series. No I/O, no automatic repair, no model authorization.
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
import {selectObservationVintages} from './phase2-vintage-selection.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const text=v=>typeof v==='string'&&v.trim()===v&&v.length>0;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const req=(ok,msg)=>{if(!ok)throw new TypeError(msg);};
export function reviewCoreSeriesQuality(records,contract,asOf){
 const cutoff=parseResearchInstant(asOf);
 req(Array.isArray(records)&&cutoff!==null,'invalid input');
 const {seriesId,sourceId,unit,expectedDates,maxAbsoluteChange=null,scope,datasetClass,localReviewRights,calendarEvidenceRef}=contract??{};
 req(scope==='shared-research'&&['synthetic','observed'].includes(datasetClass),'private or unknown scope prohibited');
 req(datasetClass==='synthetic'||localReviewRights===true,'local review rights required');
 req(CORE_INDICATORS.some(x=>x.id===seriesId)&&text(sourceId)&&text(unit),'series definition required');
 req(Array.isArray(expectedDates)&&expectedDates.length>0&&expectedDates.every((d,i)=>day(d)&&Date.parse(d+'T00:00:00Z')<=cutoff&&(!i||d>expectedDates[i-1])),'explicit ordered expected dates required');
 req(maxAbsoluteChange===null||(Number.isFinite(maxAbsoluteChange)&&maxAbsoluteChange>0),'invalid anomaly threshold');
 req(calendarEvidenceRef===undefined||text(calendarEvidenceRef),'invalid calendar reference');
 const expected=new Set(expectedDates), rejected={}, blocked=new Set(), seen=new Set(), input=[];
 const reject=k=>{rejected[k]=(rejected[k]??0)+1;};
 for(const row of records){
  if(row?.seriesId!==seriesId||row?.sourceId!==sourceId){reject('wrong-series-or-source');continue;}
  if(!day(row.observationDate)){reject('invalid-date');continue;}
  if(!expected.has(row.observationDate)){reject('outside-expected-dates');continue;}
  seen.add(row.observationDate);
  if(row.unit!==unit){reject('unit-mismatch');blocked.add(row.observationDate);continue;}
  input.push(row);
 }
 const selection=selectObservationVintages(input,asOf);
 const groups=new Map(selection.reviewGroups.map(g=>[g.observationDate,g]));
 const values=new Map(selection.selected.map(r=>[r.observationDate,r.value]));
 const counts={}, periods=[];let previous=null;
 for(const date of expectedDates){
  const group=groups.get(date);
  let status=blocked.has(date)?'unit-mismatch':group?.status??(seen.has(date)?'unverified-or-not-yet-available':'missing-row');
  const flags=[];
  if(group?.duplicateCount)flags.push('duplicate');
  if(status==='numeric'){
   const value=values.get(date);
   // Only adjacent expected dates, same source and unit; never bridge a gap.
   if(previous!==null&&maxAbsoluteChange!==null&&Math.abs(value-previous)>maxAbsoluteChange)flags.push('abrupt-change-review');
   previous=value;
  }else previous=null;
  counts[status]=(counts[status]??0)+1;
  periods.push({date,status,flags});
 }
 const numeric=counts.numeric??0;
 const flaggedPeriods=periods.filter(p=>p.flags.length>0).length;
 return {seriesId,sourceId,unit,asOf,datasetClass,calendarEvidenceRef:calendarEvidenceRef??null,
  calendarIndependentlyVerified:false,expectedCount:expectedDates.length,numericCount:numeric,
  missingOrUnusableCount:expectedDates.length-numeric,coverageRatio:numeric/expectedDates.length,
  flaggedPeriods,counts,rejected,vintageExcluded:selection.excluded,periods,
  reviewRequired:numeric!==expectedDates.length||flaggedPeriods>0||Object.keys(rejected).length>0||Object.keys(selection.excluded).some(k=>k!=='superseded-or-duplicate'),
  automaticRepair:false,actualDataVerified:false,modelEligible:false,publicationAuthorized:false};
}
