// Existing BLS archive-review cells only. A coherent January vintage is not
// a verified first posting or a new official annual/quarterly unemployment series.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const editions=Object.freeze({
 2024:{date:'2025-01-10',url:'https://www.bls.gov/news.release/archives/empsit_01102025.htm',
  revisions:{'01':37,'02':39,'03':39,'04':39,'05':40,'06':41,'07':42,'08':42,'09':41,'10':41,'11':42}},
 2025:{date:'2026-01-09',url:'https://www.bls.gov/news.release/archives/empsit_01092026.htm',
  revisions:{'10':null,'11':45}}
});
const afterDay=d=>Date.parse(d+'T06:00:00Z')+86400000;
const need=ok=>{if(!ok)throw Error('보관 실업률 판본 및 동일 관측기간 확인');};
const mean=rows=>{
 if(!rows.length||rows.some(r=>r.value===null))return null;
 const sum=rows.reduce((s,r)=>s+r.value,0);
 return {percent:sum/(10*rows.length),tenths:Math.round(sum/rows.length)};
};
export function reviewBlsUnemploymentVintage(year,period,headlineRows,{asOf}={}){
 const t=parseResearchInstant(asOf),edition=editions[year];
 need(t!==null&&edition&&['calendar-year','Q4'].includes(period)&&Array.isArray(headlineRows));
 const months=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).slice(period==='Q4'?9:0);
 const base={year,period,editionDate:null,editionUrl:null,rows:[],headlineMean:null,editionMean:null,
  measuredFirstAvailability:false,officialAggregate:false,independentCohort:false,modelEligible:false};
 if(afterDay(edition.date)>t)return {...base,status:'not-yet-visible'};
 const rows=months.map(m=>{
  const month=year+'-'+m;
  const matches=headlineRows.filter(r=>r.month===month);
  need(matches.length<=1);
  const h=matches[0]??null;
  need(h===null||h.releaseDate&&afterDay(h.releaseDate)<=t&&(h.value===null||Number.isInteger(h.value)));
  const revised=Object.hasOwn(edition.revisions,m);
  const current=m==='12'&&h?.releaseDate===edition.date&&h?.url===edition.url;
  // December headline comes from the identical publication, not an invented subsequent revision.
  const value=revised?edition.revisions[m]:current?h.value:null;
  const basis=revised?(value===null?'not-published':'revised-table'):current?'same-edition-headline':'unavailable';
  const headlineValue=h?.value??null;
  return {month,headlineValue,headlineDate:h?.releaseDate??null,headlineUrl:headlineValue===null?null:h.url,
   value,basis,changeTenths:headlineValue===null||value===null?null:value-headlineValue};
 });
 const headlineMean=mean(rows.map(r=>({value:r.headlineValue}))),editionMean=mean(rows);
 return {...base,editionDate:edition.date,editionUrl:edition.url,rows,headlineMean,editionMean,
  status:editionMean===null||headlineMean===null?'incomplete-period':'complete-retrospective',
  changedMonths:rows.filter(r=>r.changeTenths!==null&&r.changeTenths!==0).length};
}
export function compareBlsForecastVintage(vintage,forecastTenths){
 need(Number.isInteger(forecastTenths));
 const headlineErrorTenths=vintage.headlineMean===null?null:forecastTenths-vintage.headlineMean.tenths;
 const editionErrorTenths=vintage.editionMean===null?null:forecastTenths-vintage.editionMean.tenths;
 return {headlineErrorTenths,editionErrorTenths,
  absoluteErrorChangeTenths:headlineErrorTenths===null||editionErrorTenths===null?null:Math.abs(editionErrorTenths)-Math.abs(headlineErrorTenths)};
}
