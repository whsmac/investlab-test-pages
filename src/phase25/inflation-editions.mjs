import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {inflationRates} from '../market/phase15-analytics.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {pendingReason,publicationDay} from './observation-status.mjs';

export const priorYear=date=>(Number(date.slice(0,4))-1)+date.slice(4);

// Identify the specific public comparison, not the first availability of a value.
function referenceLabel(url){
 const date=url.match(/^https:\/\/www\.bls\.gov\/news\.release\/archives\/(?:ppi|cpi)_(\d{2})(\d{2})(\d{4})\.(?:htm|pdf)(?:#.*)?$/);
 if(date){
  const day=date[3]+'-'+date[1]+'-'+date[2];
  if(validDay(day))return 'BLS '+day+' 발표판';
 }
 // The 1.5 source note identifies the March table, but its URL rolls forward.
 if(url.startsWith('https://www.bls.gov/web/ppi/fdidperch.pdf#'))return 'BLS 2026-03판 기준 (갱신형 링크)';
 return '공개 비교 자료';
}

// Owner-only comparison at the reported precision. Never return levels,
// reconstruct omitted months or treat a matching rate as a release date.
export function inflationEditions(item){
 const id=item?.id;
 if(!/^(cpi|ppi|pce)_(headline|core)$/.test(id)||item.private!==true||item.modelEligible!==false||
    item.valueBasis!=='monthly-index-level'||item.estimated!==false||!item.rows?.length)return null;
 const ref=PUBLIC_GAP_REFS[id],bea=id.startsWith('pce_');
 const source=bea?'U.S. Bureau of Economic Analysis':'U.S. Bureau of Labor Statistics';
 const months=new Map();
 for(const row of item.rows){
  if(!validDay(row.date)||!row.date.endsWith('-01')||months.has(row.date))return null;
  months.set(row.date,row);
 }
 const differences=[],evidence=[];
 let matched=0,pending=0,missing=0;
 for(const {date,value,sourceUrl} of ref.points){
  const pair=[months.get(priorYear(date)),months.get(date)];
  if(!Number.isFinite(value)||pair.some(r=>!r||r.source!==source||r.estimated||
    !Number.isFinite(r.value)||r.value<=0)){missing++;continue;}
  if(pair.some(pendingReason)){pending++;continue;}
  const rate=inflationRates(pair,{basis:item.valueBasis})?.yoy?.value;
  if(!Number.isFinite(rate)){missing++;continue;}
  if(rate.toFixed(1)===value.toFixed(1))matched++;
  else{
   const month=date.slice(0,7),dates=pair.map(publicationDay);
   differences.push(month);
   const url=sourceUrl||ref.url;
   evidence.push({month,url,label:referenceLabel(url),archiveDate:dates[0]&&dates[0]===dates[1]?dates[0]:null});
  }
 }
 return {source:ref.source,kind:ref.kind,url:ref.url,first:ref.points[0].date.slice(0,7),
  last:ref.asOf.slice(0,7),basis:bea?'계절조정':'비조정',matched,pending,missing,differences,evidence};
}
