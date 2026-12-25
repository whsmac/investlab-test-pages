// Historical official Table 1 selected cells (percent × 10); no model or new BLS transport.
// The BLS cells reproduce only the previously reviewed archive headline evidence.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
export const SEP_UNEMPLOYMENT_HISTORY=Object.freeze([
 {date:'2023-12-13',url:'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20231213.htm',targets:{2024:[41,40,42,39,45],2025:[41,40,42,38,47]}},
 {date:'2024-03-20',url:'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240320.htm',targets:{2024:[40,39,41,38,45],2025:[41,39,42,37,43]}},
 {date:'2024-06-12',url:'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240612.htm',targets:{2024:[40,40,41,38,44],2025:[42,39,42,38,43]}},
 {date:'2024-09-18',url:'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240918.htm',targets:{2024:[44,43,44,42,45],2025:[44,42,45,42,47]}}
]);
export const SEP_UNEMPLOYMENT_OUTCOME_ROWS=Object.freeze([
 {month:'2024-10',value:41,releaseDate:'2024-11-01',url:'https://www.bls.gov/news.release/archives/empsit_11012024.htm'},
 {month:'2024-11',value:42,releaseDate:'2024-12-06',url:'https://www.bls.gov/news.release/archives/empsit_12062024.htm'},
 {month:'2024-12',value:41,releaseDate:'2025-01-10',url:'https://www.bls.gov/news.release/archives/empsit_01102025.htm'},
 {month:'2025-10',value:null,releaseDate:'2026-01-09',url:'https://www.bls.gov/news.release/archives/empsit_01092026.htm'},
 {month:'2025-11',value:46,releaseDate:'2025-12-16',url:'https://www.bls.gov/news.release/archives/empsit_12162025.htm'},
 {month:'2025-12',value:44,releaseDate:'2026-01-09',url:'https://www.bls.gov/news.release/archives/empsit_01092026.htm'}
]);
// Date-only evidence -> next UTC day 06:00, safely after the source's US Eastern
// calendar day. This is a conservative display boundary, not a measured first posting.
function afterReleaseDate(date){return Date.parse(date+'T06:00:00Z')+86400000;}
const included=(v,lo,hi)=>lo<=v&&v<=hi;
export function historicalSepUnemployment(asOf){
 const cut=parseResearchInstant(asOf);if(cut===null)throw Error('연구 기준시각 확인');
 const visible=SEP_UNEMPLOYMENT_HISTORY.filter(r=>cut>=afterReleaseDate(r.date));
 const targets=[2024,2025].map(year=>{
  const months=SEP_UNEMPLOYMENT_OUTCOME_ROWS.filter(r=>r.month.startsWith(String(year))).map(r=>
   cut>=afterReleaseDate(r.releaseDate)?{...r,state:r.value===null?'not-published':'published-headline'}:{month:r.month,value:null,releaseDate:null,url:null,state:'not-yet-visible'});
  const complete=months.every(r=>r.state==='published-headline');
  const sum=complete?months.reduce((s,r)=>s+r.value,0):null;
  const actualTenths=complete?Math.round(sum/3):null;
  const forecasts=visible.map(r=>{
   const [median,centralLow,centralHigh,rangeLow,rangeHigh]=r.targets[year];
   const centralHit=complete?included(actualTenths,centralLow,centralHigh):null;
   const rangeHit=complete?included(actualTenths,rangeLow,rangeHigh):null;
   const rawCentral=complete?included(sum,centralLow*3,centralHigh*3):null;
   const rawRange=complete?included(sum,rangeLow*3,rangeHigh*3):null;
   return {date:r.date,url:r.url,median,central:[centralLow,centralHigh],range:[rangeLow,rangeHigh],
    errorTenths:complete?median-actualTenths:null,centralHit,rangeHit,precisionSensitive:complete&&(centralHit!==rawCentral||rangeHit!==rawRange)};
  });
  return {year,months,actualTenths,meanPercent:complete?sum/30:null,forecasts,
   status:complete?'retrospective-complete':months.some(r=>r.state==='not-published')?'missing-month':'pending'};
 });
 return {targets,releaseCount:visible.length,evaluatedTargets:targets.filter(t=>t.actualTenths!==null&&t.forecasts.length).length,
  participantMedians:true,firstAvailableVerified:false,independentCohort:false,investlabComparison:false,modelEligible:false};
}
