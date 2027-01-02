import {ARCHIVE_KEYS} from '../market/phase15-private-archive-keys.mjs';
import {treasuryCompatible,treasurySource} from './treasury-editions.mjs';
import {h41BasisReference} from '../market/phase15-h41-basis-reference.mjs';
import {releases} from './release-calendar.mjs';
import {sameBasisFrom} from './m2-revisions.mjs';
import {quarterOrdinal} from '../market/phase15-z1-margin-policy.mjs';
import {bokMonthOrdinal,BOK_MEMORY_PROVIDER,BOK_MEMORY_SOURCE} from '../market/phase15-bok-memory-policy.mjs';
import {IRATES_CDX_KEYS,IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER} from '../market/phase15-irates-cdx-policy.mjs';
import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {OFFICIAL_GAP_KEYS} from '../market/phase15-official-gap-keys.mjs';
import {validDay} from '../market/phase15-model.mjs';

// A completed monthly observation is not a first-of-month quote.
// Even the final session does not establish publication before its close.
export function unclosedMonth(date,asOf){
 return typeof date==='string'&&date.length===7&&validDay(date+'-01')&&
  validDay(asOf)&&date>=asOf.slice(0,7);
}

// Only instants with an explicit zone identify a UTC availability day.
export function timestampDay(at){
 if(typeof at!=='string'||!validDay(at.slice(0,10))||
    !/^.{10}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(at))return null;
 const ms=Date.parse(at);
 return Number.isFinite(ms)?new Date(ms).toISOString().slice(0,10):null;
}

// The archive records the retrieval day in Korea. Keep the UTC day for
// reconciliation, and use the instant (not either day label) at NY close.
export function collectionDayKst(at){
 if(!timestampDay(at))return null;
 return new Date(Date.parse(at)+9*3600000).toISOString().slice(0,10);
}

// XNYS equities calendar, exchange_calendars 4.13.4, checked 2026-12-31.
// https://pypi.org/project/exchange-calendars/4.13.4/
// Calendar-derived schedule, not measured trade times. Refresh before 2030.
// Only the existing index series determines whether a session actually exists.
const earlyCloses=new Set([
 '2021-11-26','2022-11-25','2023-07-03','2023-11-24',
 '2024-07-03','2024-11-29','2024-12-24',
 '2025-07-03','2025-11-28','2025-12-24',
 '2026-11-27','2026-12-24','2027-11-26','2028-07-03','2028-11-24',
 '2029-07-03','2029-11-23','2029-12-24'
]);
const nyClock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',
 hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3});
export function closeBoundaryDay(at){
 const utc=timestampDay(at);
 if(!utc)return null;
 const instant=new Date(at);
 // Before 17 UTC even the earliest US equity close has not passed.
 // This also handles New York evenings falling on the next UTC date.
 if(instant.getUTCHours()<17)return utc;
 const cutoff=earlyCloses.has(utc)?'13:00:00.000':'16:00:00.000';
 const time=nyClock.format(instant);
 // Date truncates fractional seconds beyond milliseconds.
 const submillisecond=time===cutoff&&/\.\d{3}0*[1-9]/.test(at);
 if(time<cutoff||(time===cutoff&&!submillisecond))return utc;
 return new Date(Date.parse(utc)+86400000).toISOString().slice(0,10);
}

// A date-only after-close flag survives even without an exact timestamp.
// Use the release day where available; do not shift a later availability twice.
export function afterCloseDay(row){
 if(row.afterClose!==true)return;
 return publicationDay(row)??row.trading_date??row.date;
}

export function knownByClose(row,day){
 if(row.afterClose===true){
  const release=afterCloseDay(row);
  if(!validDay(release)||release>=day)return false;
 }
 return [row.publishedAt,row.verifiedAvailableAt].every(at=>{
  if(at==null)return true;
  const earliest=closeBoundaryDay(at);
  return !!earliest&&earliest<=day;
 });
}

function releaseDays(row){
 return [row?.sourcePublishedOn,row?.releaseDate,row?.publishedOn,row?.published].filter(d=>d!=null);
}

export function closeReleaseDatesMatch(row,day,available){
 // Check each spelling independently. Taking only the latest date could
 // hide a pre-observation edition behind a later correction.
 const within=d=>validDay(d)&&d>=day&&d<=available;
 return releaseDays(row).every(within)&&
  [row.publishedAt,row.verifiedAvailableAt].every(at=>at==null||within(timestampDay(at)));
}

// Retrospective comparisons can show an unknown release (undefined), but
// must reject malformed dates (null). Use the last stated publication
// boundary, never a receipt timestamp or the earliest of two editions.
export function publicationDay(row){
 const dates=releaseDays(row);
 if(row?.publishedAt!=null)dates.push(timestampDay(row.publishedAt));
 if(!dates.every(validDay))return null;
 return dates.sort().at(-1);
}

// Phase 1.5 keeps BLS footnotes on the observation, unlike the ECOS flag.
export function preliminary(row){
 // The 1.5 archive CSV kept 'reported' but lost the separate provisional flag.
 // Only the Nov observation in this specific ECOS release is known to be preliminary.
 const memory=row.source===BOK_MEMORY_PROVIDER&&row.sourceUrl===BOK_MEMORY_SOURCE&&
  row.date==='2026-11-01'&&publicationDay(row)==='2026-12-22';
 return memory||!!row.provisional||Array.isArray(row.footnotes)&&row.footnotes.some(f=>f?.code==='P');
}
// Some 1.5 editions carry a textual classification instead of a flag.
// Restrict this check to published closes. A sentiment classification
// or a series type is not evidence of a reported closing price.
export function nonReportedClose(row){
 return [row.kind,row.classification].some(label=>typeof label==='string'&&
  /추정|전망|잠정|미확정|예상|호가|(?:^|[^a-z])(?:estimates?|estimated|forecasts?|provisional|preliminary|indicative|approximate|unconfirmed)(?![a-z])/i.test(label));
}
export function pendingReason(row){
 if(row.state==='revision')return '정정 대조 필요';
 if(row.state==='single')return '단일 원천 확인 대기';
 if(preliminary(row))return '잠정값';
 if(row.forecast)return '전망값';
 return null;
}

// A reported series can still contain individual estimates or pending corrections.
export function reportedObservation(row,source,unit){
 return !!row&&validDay(row.date)&&row.source===source&&(source!==treasurySource||treasuryCompatible(row))&&(row.unit??unit)===unit&&
  (row.estimated===undefined||row.estimated===false)&&!pendingReason(row)&&Number.isFinite(row.value);
}

// A target range can be announced before it takes effect. Only accept
// an exact recorded decision; the effective date still gates any use.
export function announcedPolicy(id,source,row){
 if(id!=='fed_target_range'||row?.effectiveDate!==row?.date)return false;
 const announced=publicationDay(row);
 return releases.some(([ids,period,date,provider])=>ids.includes(id)&&provider===source&&
  row.date===period&&announced===date&&date<period);
}

// Only confirmed Board editions, never a scheduled Thursday or a receipt time.
// A Wednesday balance and the average for that week are different series.
const h41Series={
 fed_assets:'RESPPMA_N.WW',fed_treasuries:'RESPPALGUO_N.WW',
 bank_reserves:'RESH4R_N.WW',tga:'RESPPLLDT_N.WW'
};
export const isBoardBalance=id=>Object.hasOwn(h41Series,id);
export function matchesWeeklyAverage(id,row){
 const basis=h41BasisReference(id,row.date);
 return !!basis&&basis.average!==basis.wednesday&&row.value===basis.average;
}
const boardSeries=r=>isBoardBalance(r.id)&&r.series==='H41/H41/'+h41Series[r.id];
const boardFiles=[
 ...ARCHIVE_KEYS.filter(boardSeries).map(r=>({...r,version:r.key,url:'https://www.federalreserve.gov/releases/h41/'})),
 ...[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS].filter(r=>boardSeries(r)&&r.variant==='primary')
  .map(r=>({...r,version:r.rowsSha}))
];
// Several H.4.1 lines share a source URL. Preserve the series-specific
// version check when moving between the historical and release files.
export function boardCompatible(id,row){
 if(!isBoardBalance(id))return true;
 const series=h41Series[id];
 if(![row.series,row.seriesId].every(v=>v==null||v===series||v==='H41/H41/'+series))return false;
 if(row.sourceUrl==null&&row.version==null)return true;
 return row.source==='Federal Reserve Board'&&boardFiles.some(r=>r.id===id&&
  r.first<=row.date&&row.date<=r.last&&row.sourceUrl===r.url&&
  (row.version==null||row.version===r.version));
}
const h41Editions=boardFiles.filter(r=>
 validDay(r.last)&&validDay(r.publishedOn)&&r.last<r.publishedOn&&
 r.url==='https://www.federalreserve.gov/releases/h41/'+r.publishedOn.replaceAll('-','')+'/');
export function boardEdition(id,source,period){
 if(source!=='Federal Reserve Board'||!Object.hasOwn(h41Series,id))return null;
 const rows=h41Editions.filter(r=>r.id===id&&r.last===period);
 if(!rows.length||rows.some(r=>r.publishedOn!==rows[0].publishedOn))return null;
 return {date:rows[0].publishedOn,url:rows[0].url};
}

// The merged owner history retains the latest edition of each month.
// A change across two release tables can reflect a revision instead.
export function sameMoneyEdition(id,source,a,b){
 if(id!=='m2'||source!=='Federal Reserve Board H.6')return true;
 const date=publicationDay(a);
 if(!date||date!==publicationDay(b)||a.date.slice(0,7)<sameBasisFrom||
    b.date.slice(0,7)>=date.slice(0,7))return false;
 // A later revision can mask a conflicting release date in publicationDay().
 // Keep date-only legacy rows, but check every supplied edition identifier.
 const url='https://www.federalreserve.gov/releases/h6/'+date.replaceAll('-','')+'/';
 return [a,b].every(r=>(r.sourceUrl==null||r.sourceUrl===url)&&
  releaseDays(r).every(d=>d===date));
}

function creditMetadata(id,r){
 return r.source===IRATES_CDX_PROVIDER&&r.sourceUrl===IRATES_CDX_SOURCE&&
  validDay(r.date)&&validDay(r.expiration)&&r.expiration>r.date&&
  r.quoteModel===IRATES_CDX_KEYS[id].model&&Number.isSafeInteger(r.printCount)&&r.printCount>=5;
}

// The rounded screen report can follow the archive. Never inherit its
// publication day or compare it with a trade-derived spread.
export function creditEditionSummary(item){
 if(!item?.private||item.modelEligible!==false||item.curatedReport!==true||item.unit!=='bp'||
    !Object.hasOwn(IRATES_CDX_KEYS,item.id))return null;
 const rows=item.rows.filter(r=>r.sourceUrl===IRATES_CDX_SOURCE);
 if(!rows.length||rows.some((r,i)=>!creditMetadata(item.id,r)||r.estimated!==true||
    i>0&&rows[i-1].date>=r.date))return null;
 const changes=rows.filter((r,i)=>i>0&&rows[i-1].expiration!==r.expiration).length;
 const missing=rows.filter(r=>!publicationDay(r)).length;
 return IRATES_CDX_PROVIDER+' · '+rows[0].date+' ~ '+rows.at(-1).date+' · 5년 '+
  (item.id==='cdx_ig'?'거래 스프레드 중앙값':'가격 환산 등가 스프레드')+' 추정 '+rows.length+
  '일 · 만기 전환 '+changes+'회 · 발표일 미확인 '+missing+'일 · 화면 반올림 값 제외';
}

export function consecutiveEdition(id,cadence,a,b){
 if(a.basis!==b.basis||a.unit!==b.unit)return false;
 if(isBoardBalance(id)&&(!boardCompatible(id,a)||!boardCompatible(id,b)))return false;
 if(id==='us2y'&&(!treasuryCompatible(a)||!treasuryCompatible(b)))return false;
 if(Object.hasOwn(IRATES_CDX_KEYS,id)){
  return creditMetadata(id,a)&&creditMetadata(id,b)&&a.expiration===b.expiration;
 }
 return adjacentPeriods(cadence,a,b);
}

// Age alone can admit two non-adjacent months or two weeks.
export function adjacentPeriods(cadence,a,b){
 if(cadence==='분기')return quarterOrdinal(b.date)-quarterOrdinal(a.date)===1;
 if(cadence==='월간')return bokMonthOrdinal(b.date.slice(0,7))-bokMonthOrdinal(a.date.slice(0,7))===1;
 if(cadence==='주간')return Date.parse(b.date)-Date.parse(a.date)===7*86400000;
 return true;
}
