import {BOARD_M2_RECEIPTS} from '../market/phase15-m2-receipts.mjs';
import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {boardEdition} from './observation-status.mjs';
import {extendedCalendar} from './release-calendar.mjs';

// The same Board release covers four balances. Enrich the briefing only,
// never add model sessions or duplicate the index movement for each series.
export const reportingCalendar=extendedCalendar.map(entry=>{
 const [ids,period,date,source,url,afterClose]=entry;
 if(!afterClose||!ids.includes('fed_assets'))return entry;
 const extra=['bank_reserves','tga'].filter(id=>{
  const receipt=boardEdition(id,source,period);
  return !ids.includes(id)&&receipt?.date===date&&receipt.url===url;
 });
 return [[...ids,...extra],period,date,source,url,afterClose];
});

// Only metadata from the reviewed 1.5 manifest, never an uploaded draft,
// private observation, inferred weekday, or scheduled publication.
const definitions=[
 {ids:['fed_assets','fed_treasuries'],series:['H41/H41/RESPPMA_N.WW','H41/H41/RESPPALGUO_N.WW'],
  variant:'primary',source:'Federal Reserve Board',afterClose:true,
  url:day=>'https://www.federalreserve.gov/releases/h41/'+day.replaceAll('-','')+'/'},
 {ids:['pce_headline','pce_core'],series:['DPCERG','DPCCRG'],variant:'SA',
  source:'U.S. Bureau of Economic Analysis',afterClose:false,
  url:()=>'https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx'}
];
export function receiptCalendar(asOf,receipts=RECURRING_RECEIPTS){
 const calendar=extendedCalendar.slice();
 if(!validDay(asOf))return calendar;
 for(const def of definitions){
  const byDay=new Map();
  for(const r of receipts){
   const i=def.ids.indexOf(r.id),date=r.publishedOn;
   if(i<0||r.recurring!==true||!validDay(date)||date>asOf||r.releaseId!==date||
      r.series!==def.series[i]||r.variant!==def.variant||r.url!==def.url(date)||
      !Number.isInteger(r.count)||r.count<1||r.missing!==0||
      !Number.isFinite(Date.parse(r.collectedAt))||r.collectedAt.slice(0,10)>asOf||
      r.collectedAt.slice(0,10)<date||!validDay(r.retrievedOn)||r.retrievedOn>asOf||
      !(def.afterClose?validDay(r.last)&&r.last<date:
       /^20\d\d-(0[1-9]|1[0-2])$/.test(r.last)&&r.last<date.slice(0,7)))continue;
   if(!byDay.has(date))byDay.set(date,[]);
   byDay.get(date).push(r);
  }
  for(const [date,list] of byDay){
   if(list.length!==2||new Set(list.map(r=>r.id)).size!==2||list[0].last!==list[1].last)continue;
   const period=list[0].last;
   if(calendar.some(([ids,p,d])=>ids.includes(def.ids[0])&&(p===period||d===date)))continue;
   calendar.push([def.ids,period,date,def.source,def.url(date),def.afterClose]);
  }
 }
 return calendar;
}

// Public 1.5 H.6 receipt metadata only. Never project the 37 owner
// editions, infer an observation month or treat a scheduled date as issued.
export function h6Calendar(asOf){
 const calendar=receiptCalendar(asOf);
 if(!validDay(asOf))return calendar;
 for(const {releaseDate:date} of BOARD_M2_RECEIPTS){
  if(!validDay(date)||date>asOf||calendar.some(([ids,,day])=>day===date&&ids.includes('m2')))continue;
  calendar.push([['m2'],null,date,'Federal Reserve Board H.6','https://www.federalreserve.gov/releases/h6/'+date.replaceAll('-','')+'/']);
 }
 return calendar;
}
