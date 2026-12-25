// Selected factual cells only: Fed SEP table 1 / Figure 4.A; IMF WEO table A2.
// Both use US real GDP change from the previous year's Q4 to target year's Q4.
// No annual-average growth, bulk source copying, current modeling or first-availability claim.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const sep=(date)=>'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl'+date.replaceAll('-','')+'.htm';
const weo=(year,edition,page)=>'https://www.imf.org/-/media/files/publications/weo/'+year+'/'+edition+'/english/tablea.pdf#page='+page;
const afterDay=d=>Date.parse(d+'T06:00:00Z')+86400000;
// All numeric cells use tenths of a percentage point. Dates are publication labels.
const forecasts=[
 {source:'SEP',date:'2023-12-13',url:sep('2023-12-13'),targets:{2024:14,2025:18}},
 {source:'WEO',date:'2023-10-10',url:weo(2023,'october',2),targets:{2024:14}},
 {source:'SEP',date:'2024-03-20',url:sep('2024-03-20'),targets:{2024:21,2025:20}},
 {source:'WEO',date:'2024-04-16',url:weo(2024,'april',2),targets:{2024:21,2025:18}},
 {source:'SEP',date:'2024-06-12',url:sep('2024-06-12'),targets:{2024:21,2025:20}},
 {source:'SEP',date:'2024-09-18',url:sep('2024-09-18'),targets:{2024:20,2025:20}},
 {source:'WEO',date:'2024-10-22',url:weo(2024,'october',2),targets:{2024:25,2025:19}},
 {source:'SEP',date:'2025-03-19',url:sep('2025-03-19'),targets:{2025:17}},
 {source:'WEO',date:'2025-04-22',url:weo(2025,'april',2),targets:{2025:15}},
 {source:'SEP',date:'2025-09-17',url:sep('2025-09-17'),targets:{2025:16}},
 {source:'WEO',date:'2025-10-14',url:weo(2025,'october',3),targets:{2025:19}}
];
const outcomes=[
 {source:'WEO',date:'2025-04-22',url:weo(2025,'april',2),targets:{2024:25}},
 {source:'WEO',date:'2025-10-14',url:weo(2025,'october',3),targets:{2024:24}},
 {source:'SEP',date:'2025-12-10',url:sep('2025-12-10'),targets:{2024:24}},
 {source:'SEP',date:'2026-09-16',url:sep('2026-09-16'),targets:{2024:24,2025:20}},
 {source:'WEO',date:'2026-10-13',url:weo(2026,'october',3),targets:{2025:20}}
];
// Explicit selected edition pairs; no claim that these are complete release calendars.
// Pair cutoff is the later publication's conservative display boundary.
const pairs=[
 ['2023-12-13','2023-10-10'],['2024-03-20','2024-04-16'],
 ['2024-09-18','2024-10-22'],['2025-03-19','2025-04-22'],
 ['2025-09-17','2025-10-14']
];
function visibleRows(rows,year,t){
 return rows.filter(r=>afterDay(r.date)<=t&&Object.hasOwn(r.targets,year))
  .map(r=>({source:r.source,date:r.date,url:r.url,value:r.targets[year]}))
  .sort((a,b)=>a.date.localeCompare(b.date));
}
export function historicalInstitutionGdp(asOf){
 const now=parseResearchInstant(asOf);if(now===null)throw Error('연구 기준시각 확인');
 const targets=[2024,2025].map(year=>{
  const measured=visibleRows(outcomes,year,now);
  // Common benchmark: most recent selected Fed Figure 4.A actual, not a forecast;
  // preserve all previous outcome vintages and separately show IMF historical values.
  const benchmark=measured.filter(x=>x.source==='SEP').at(-1)??null;
  const imf=measured.filter(x=>x.source==='WEO').at(-1)??null;
  const f=visibleRows(forecasts,year,now).filter(r=>r.date<year+'-12-31').map(r=>({...r,errorTenths:benchmark===null?null:r.value-benchmark.value}));
  const matched=pairs.flatMap(([s,w])=>{
   const fed=f.find(x=>x.source==='SEP'&&x.date===s),imf=f.find(x=>x.source==='WEO'&&x.date===w);
   if(!fed||!imf)return [];
   const cutoff=Math.max(afterDay(s),afterDay(w));
   return [{cutoff:new Date(cutoff).toISOString(),fed,imf,publicationGapDays:Math.abs(Date.parse(s)-Date.parse(w))/86400000}];
  });
  return {year,benchmark,imfHistorical:imf,agreeAtDisplayPrecision:benchmark&&imf?benchmark.value===imf.value:null,
   outcomeVintages:measured,forecasts:f,matched};
 });
 return {metric:'US-real-GDP-Q4-over-Q4',period:'Q4-over-prior-Q4',targets,
  evaluatedTargets:targets.filter(t=>t.benchmark&&t.matched.length).length,
  matchedSnapshots:targets.reduce((n,t)=>n+t.matched.length,0),
  firstAvailableVerified:false,completeReleaseCalendar:false,independentCohort:false,
  investlabComparison:false,modelEligible:false};
}
