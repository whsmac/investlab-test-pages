// Selected official SEP Table 1 cells and Figures 4.C / 5 historical outcomes.
// Integer tenths of percent, as published. Policy comparisons are differences
// from participant judgments of appropriate policy, NOT forecast-error scores.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {historicalInstitutionGdp} from './phase2-institution-gdp-history.mjs';
const url=date=>'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl'+date.replaceAll('-','')+'.htm';
const afterDay=date=>Date.parse(date+'T06:00:00Z')+86400000;
// [PCE median, central bounds, range bounds, core PCE median, appropriate rate median]
const releases=[
 {date:'2023-12-13',targets:{2024:[24,22,25,21,27,24,46],2025:[21,20,22,20,25,22,36]}},
 {date:'2024-03-20',targets:{2024:[24,23,27,22,29,26,46],2025:[22,21,22,20,25,22,39]}},
 {date:'2024-06-12',targets:{2024:[26,25,29,25,30,28,51],2025:[23,22,24,22,25,23,41]}},
 {date:'2024-09-18',targets:{2024:[23,22,24,21,27,26,44],2025:[21,21,22,21,24,22,34]}},
 {date:'2025-03-19',targets:{2025:[27,26,29,25,34,28,39]}},
 {date:'2025-09-17',targets:{2025:[30,29,30,25,32,31,36]}}
];
const outcomes=[
 {date:'2025-12-10',targets:{2024:[26,44]}},
 {date:'2026-09-16',targets:{2024:[26,44],2025:[28,36]}}
];
const within=(v,band)=>v>=band[0]&&v<=band[1];
export function historicalSepInflationPolicy(asOf){
 const t=parseResearchInstant(asOf);if(t===null)throw Error('연구 기준시각 확인');
 const gdps=historicalInstitutionGdp(asOf).targets;
 const targets=gdps.map(g=>{
  const year=g.year;
  const outcomeVintages=outcomes.filter(o=>afterDay(o.date)<=t&&Object.hasOwn(o.targets,year)).map(o=>{
   const [pce,rate]=o.targets[year];return {date:o.date,url:url(o.date),pce,rate};
  });
  const actual=outcomeVintages.at(-1)??null;
  const observations=releases.filter(o=>afterDay(o.date)<=t&&Object.hasOwn(o.targets,year)).map(o=>{
   const [pce,cl,ch,rl,rh,corePce,rate]=o.targets[year],central=[cl,ch],range=[rl,rh];
   const gdp=g.forecasts.find(f=>f.source==='SEP'&&f.date===o.date);
   if(!gdp)throw Error('동일 발표 GDP 확인 필요');
   return {date:o.date,url:url(o.date),gdp:gdp.value,gdpErrorTenths:gdp.errorTenths,pce,central,range,corePce,rate,
    pceErrorTenths:actual?pce-actual.pce:null,
    pceCentralHit:actual?within(actual.pce,central):null,pceRangeHit:actual?within(actual.pce,range):null,
    policyDifferenceTenths:actual?rate-actual.rate:null,corePceErrorTenths:null};
  });
  const initial=observations[0],latest=observations.at(-1);
  const revision=initial&&latest&&initial!==latest?{
   initialDate:initial.date,latestDate:latest.date,gdpTenths:latest.gdp-initial.gdp,
   pceTenths:latest.pce-initial.pce,rateTenths:latest.rate-initial.rate,
   pceAbsoluteErrorChangeTenths:actual?Math.abs(latest.pceErrorTenths)-Math.abs(initial.pceErrorTenths):null,
   gdpAbsoluteErrorChangeTenths:g.benchmark?Math.abs(latest.gdpErrorTenths)-Math.abs(initial.gdpErrorTenths):null
  }:null;
  return {year,actual,outcomeVintages,gdpBenchmark:g.benchmark,observations,revision};
 });
 return {targets,completedTargets:targets.filter(x=>x.actual&&x.gdpBenchmark&&x.observations.length).length,
  snapshotCount:targets.reduce((n,x)=>n+x.observations.length,0),
  pcePeriod:'Q4-over-prior-Q4',policyPeriod:'year-end-target-midpoint',
  firstAvailableVerified:false,corePceOutcomeVerified:false,policyIsForecast:false,
  independentCohort:false,investlabComparison:false,modelEligible:false};
}
