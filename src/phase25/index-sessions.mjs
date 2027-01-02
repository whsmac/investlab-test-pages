import {validDay} from '../market/phase15-model.mjs';
export const indexCalendar=Object.freeze({source:'XNYS · exchange_calendars 4.13.4',
 url:'https://pypi.org/project/exchange-calendars/4.13.4/',checked:'2026-12-31'});
// Weekday closures only. Short sessions count. Never generate a price or a trading date.
const closures=new Set([
 '2021-01-01','2021-01-18','2021-02-15','2021-04-02','2021-05-31','2021-07-05','2021-09-06','2021-11-25','2021-12-24',
 '2022-01-17','2022-02-21','2022-04-15','2022-05-30','2022-06-20','2022-07-04','2022-09-05','2022-11-24','2022-12-26',
 '2023-01-02','2023-01-16','2023-02-20','2023-04-07','2023-05-29','2023-06-19','2023-07-04','2023-09-04','2023-11-23','2023-12-25',
 '2024-01-01','2024-01-15','2024-02-19','2024-03-29','2024-05-27','2024-06-19','2024-07-04','2024-09-02','2024-11-28','2024-12-25',
 '2025-01-01','2025-01-09','2025-01-20','2025-02-17','2025-04-18','2025-05-26','2025-06-19','2025-07-04','2025-09-01','2025-11-27','2025-12-25',
 '2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25',
 '2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-12-24',
 '2028-01-17','2028-02-21','2028-04-14','2028-05-29','2028-06-19','2028-07-04','2028-09-04','2028-11-23','2028-12-25',
 '2029-01-01','2029-01-15','2029-02-19','2029-03-30','2029-05-28','2029-06-19','2029-07-04','2029-09-03','2029-11-22','2029-12-25',
]);

export function isKnownIndexSession(date){
 return validDay(date)&&date>='2021-01-01'&&date<='2029-12-31'&&
  new Date(date).getUTCDay()%6!==0&&!closures.has(date);
}

export function indexGap(from,to){
 const span=Date.parse(to)-Date.parse(from);
 if(span>7*86400000)return true;
 if(span<=86400000||from<'2021-01-01'||to>'2029-12-31')return false;
 for(let t=Date.parse(from)+86400000;t<Date.parse(to);t+=86400000){
  const day=new Date(t);
  if(day.getUTCDay()%6!==0&&!closures.has(day.toISOString().slice(0,10)))return true;
 }
 return false;
}

// breakBefore belongs to the incoming edge. A prior break does not
// invalidate the next intact pair. Keep the caller's existing age limit.
export function consecutiveIndexCloses(a,b,maxDays=4){
 return validDay(a?.date)&&validDay(b?.date)&&a.date<b.date&&!b.breakBefore&&
  Date.parse(b.date)-Date.parse(a.date)<=maxDays*86400000&&!indexGap(a.date,b.date)&&
  Number.isFinite(a.close)&&a.close>0&&Number.isFinite(b.close)&&b.close>0;
}

// Preserve source discontinuities through the two existing projections.
// No inference from another instrument, which can have different holidays.
export function markIndexGaps(indices){
 for(const rows of indices.values()){
  rows.forEach((row,i)=>{
   if(i&&indexGap(rows[i-1].date,row.date))row.breakBefore=true;
  });
 }
}

export function previousSessions(rows){
 return new Map(rows.slice(1).flatMap((r,i)=>r.breakBefore?[]:[[r.date,rows[i].date]]));
}

export function nextIndexSession(day){
 if(!isKnownIndexSession(day))return null;
 for(let offset=1;offset<=7;offset++){
  const date=new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10);
  if(isKnownIndexSession(date))return date;
 }
 return null;
}
