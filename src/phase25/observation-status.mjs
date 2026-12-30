import {quarterOrdinal} from '../market/phase15-z1-margin-policy.mjs';
import {bokMonthOrdinal} from '../market/phase15-bok-memory-policy.mjs';
import {IRATES_CDX_KEYS,IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER} from '../market/phase15-irates-cdx-policy.mjs';
import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {OFFICIAL_GAP_KEYS} from '../market/phase15-official-gap-keys.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Only instants with an explicit zone identify a UTC availability day.
export function timestampDay(at){
 if(typeof at!=='string'||!validDay(at.slice(0,10))||
    !/^.{10}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(at))return null;
 const ms=Date.parse(at);
 return Number.isFinite(ms)?new Date(ms).toISOString().slice(0,10):null;
}

// Retrospective comparisons can show an unknown release (undefined), but
// must reject malformed dates (null). Use the last stated publication
// boundary, never a receipt timestamp or the earliest of two editions.
export function publicationDay(row){
 const dates=[row?.sourcePublishedOn,row?.releaseDate].filter(d=>d!=null);
 if(row?.publishedAt!=null)dates.push(timestampDay(row.publishedAt));
 if(!dates.every(validDay))return null;
 return dates.sort().at(-1);
}

// Phase 1.5 keeps BLS footnotes on the observation, unlike the ECOS flag.
export function preliminary(row){
 return !!row.provisional||Array.isArray(row.footnotes)&&row.footnotes.some(f=>f?.code==='P');
}
export function pendingReason(row){
 if(row.state==='revision')return '정정 대조 필요';
 if(row.state==='single')return '단일 원천 확인 대기';
 if(preliminary(row))return '잠정값';
 if(row.forecast)return '전망값';
 return null;
}

// Only confirmed Board editions, never a scheduled Thursday or a receipt time.
// A Wednesday balance and the average for that week are different series.
const h41Series={
 fed_assets:'RESPPMA_N.WW',fed_treasuries:'RESPPALGUO_N.WW',
 bank_reserves:'RESH4R_N.WW',tga:'RESPPLLDT_N.WW'
};
const h41Editions=[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS].filter(r=>
 Object.hasOwn(h41Series,r.id)&&r.series==='H41/H41/'+h41Series[r.id]&&r.variant==='primary'&&
 validDay(r.last)&&validDay(r.publishedOn)&&r.last<r.publishedOn&&
 r.url==='https://www.federalreserve.gov/releases/h41/'+r.publishedOn.replaceAll('-','')+'/');
export function boardEdition(id,source,period){
 if(source!=='Federal Reserve Board'||!Object.hasOwn(h41Series,id))return null;
 const rows=h41Editions.filter(r=>r.id===id&&r.last===period);
 if(!rows.length||rows.some(r=>r.publishedOn!==rows[0].publishedOn))return null;
 return {date:rows[0].publishedOn,url:rows[0].url};
}

export function consecutiveEdition(id,cadence,a,b){
 if(a.basis!==b.basis||a.unit!==b.unit)return false;
 if(Object.hasOwn(IRATES_CDX_KEYS,id)){
  const model=IRATES_CDX_KEYS[id].model;
  if(![a,b].every(r=>r.source===IRATES_CDX_PROVIDER&&r.sourceUrl===IRATES_CDX_SOURCE&&
     Number.isSafeInteger(r.printCount)&&r.printCount>=5))return false;
  return validDay(a.expiration)&&a.expiration===b.expiration&&b.expiration>b.date&&
   a.quoteModel===model&&b.quoteModel===model;
 }
 if(cadence==='분기')return quarterOrdinal(b.date)-quarterOrdinal(a.date)===1;
 if(cadence==='월간')return bokMonthOrdinal(b.date.slice(0,7))-bokMonthOrdinal(a.date.slice(0,7))===1;
 if(cadence==='주간')return Date.parse(b.date)-Date.parse(a.date)===7*86400000;
 return true;
}
