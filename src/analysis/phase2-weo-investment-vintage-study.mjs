// IMF WEO selected US annual historical cells, Tables A1 and A3.
// Display precision: integer tenths of percent, not underlying unrounded data.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const vintages=[
 {date:'2023-10-10',path:'2023/october',gdpPage:1,componentPage:3,years:{2022:[21,-5,-2]}},
 {date:'2024-04-16',path:'2024/april',gdpPage:1,componentPage:3,years:{2022:[19,9,-9],2023:[25,20,27]}},
 {date:'2025-04-22',path:'2025/april',gdpPage:1,componentPage:3,years:{2023:[29,32,29],2024:[28,43,25]}},
 {date:'2026-10-13',path:'2026/october',gdpPage:2,componentPage:4,years:{2024:[30,40,42],2025:[23,35,13]}}
];
const afterDay=v=>Date.parse(v.date+'T06:00:00Z')+86400000;
function row(v,year){
 const [gdp,capital,publicConsumption]=v.years[year];
 const url='https://www.imf.org/-/media/files/publications/weo/'+v.path+'/english/tablea.pdf#page=';
 return {year,date:v.date,gdp,capital,publicConsumption,gdpUrl:url+v.gdpPage,componentUrl:url+v.componentPage};
}
export function reviewInvestmentVintageStudy(asOf){
 const t=parseResearchInstant(asOf);if(t===null)throw Error('연구 기준시각 확인');
 const cases=[];
 for(let i=0;i<3;i++){
  const a=vintages[i],b=vintages[i+1],year=2022+i;
  if(t<afterDay(a))continue;
  const base=row(a,year),available=t>=afterDay(b);
  const revised=available?row(b,year):null,next=available?row(b,year+1):null;
  const crossVintageChangeTenths=available?next.gdp-base.gdp:null;
  const sameVintageChangeTenths=available?next.gdp-revised.gdp:null;
  const capitalSignChanged=available?Math.sign(base.capital)!==Math.sign(revised.capital):null;
  const growthDirectionChanged=available?Math.sign(crossVintageChangeTenths)!==Math.sign(sameVintageChangeTenths):null;
  const counterEvidenceStatus=!available?'pending':capitalSignChanged||growthDirectionChanged?'revision-sensitive':
   base.capital>0&&revised.capital>0&&base.publicConsumption>0&&revised.publicConsumption>0&&crossVintageChangeTenths<0&&sameVintageChangeTenths<0?'positive-spending-growth-slowdown':'descriptive-only';
  cases.push({year,base,revised,next,crossVintageChangeTenths,sameVintageChangeTenths,capitalSignChanged,growthDirectionChanged,counterEvidenceStatus});
 }
 return {country:'US',period:'calendar-year',cases,completedCases:cases.filter(c=>c.next!==null).length,
  firstAvailableVerified:false,independentCohort:false,causalVerified:false,energyRateSeparated:false,modelEligible:false};
}
