// Official Board release calendar, not value/publication evidence.
// Calendar reviewed 2026-12-27: Dec 24 closure moved H.4.1 to Dec 28.
// Source months are explicit; never infer a release from weekday alone.
export const H41_CALENDAR_SOURCE='https://www.federalreserve.gov/newsevents/2026-december.htm';
export const H41_JAN_CALENDAR_SOURCE='https://www.federalreserve.gov/newsevents/2027-january.htm';
export const H41_CALENDAR_MONTHS=Object.freeze({'2026-12':H41_CALENDAR_SOURCE,'2027-01':H41_JAN_CALENDAR_SOURCE});
export const H41_RELEASES=Object.freeze(['2026-12-03','2026-12-10','2026-12-17','2026-12-28','2026-12-31','2027-01-07','2027-01-14','2027-01-21','2027-01-28'].map(date=>Object.freeze({date,at:date+'T21:30:00Z',sourceUrl:H41_CALENDAR_MONTHS[date.slice(0,7)]})));
export const H41_RESCHEDULE=Object.freeze({original:'2026-12-24',actualScheduled:'2026-12-28',scheduledAt:'2026-12-28T21:30:00Z',sourceUrl:H41_CALENDAR_SOURCE});
export function h41DueReleases(now,lastSeen){
 const time=+new Date(now);
 // A known earlier scheduled release can remain pending across days, but an
 // unreviewed calendar month cannot create a synthetic new release.
 return H41_RELEASES.filter(x=>Date.parse(x.at)<=time&&(!lastSeen||x.date>lastSeen));
}
export function h41Due(now,lastSeen){return h41DueReleases(now,lastSeen)[0]||null;}
export function h41KnownScheduleAllows(date,collectedAt){
 const source=H41_CALENDAR_MONTHS[date?.slice(0,7)];
 if(!source)return true; // caller still requires actual official dated source confirmation
 const r=H41_RELEASES.find(x=>x.date===date);
 return !!r&&Date.parse(collectedAt)>=Date.parse(r.at);
}
export function h41MissingDec23Detail(today){
 if(+new Date(today)<Date.parse(H41_RESCHEDULE.scheduledAt))return ' · 12/23 관측 미공표(연준 휴일 일정: 12/29 06:30 KST 예정)';
 return ' · 12/23 관측 보관 확인 필요(12/28 ET 예정판)';
}
