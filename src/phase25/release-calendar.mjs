import {H41_RELEASES} from '../market/phase15-h41-calendar.mjs';
// Calendar checks in the 1.5 development record, 2026-12-28/29. These
// identify releases, not the vintage of a stored or subsequently revised row.
export const releases=[
 [['cpi_headline','cpi_core'],'2026-11','2026-12-10','U.S. Bureau of Labor Statistics','https://www.bls.gov/news.release/cpi.htm'],
 [['ppi_headline','ppi_core'],'2026-11','2026-12-15','U.S. Bureau of Labor Statistics','https://www.bls.gov/news.release/ppi.htm'],
 [['pce_headline','pce_core'],'2026-11','2026-12-23','U.S. Bureau of Economic Analysis','https://bea.gov/news/2026/personal-income-and-outlays-november-2026'],
 [['sofr'],'2026-12-24','2026-12-28','Federal Reserve Bank of New York','https://www.newyorkfed.org/markets/reference-rates/sofr/'],
 [['fed_target_range'],'2026-12-10','2026-12-09','Federal Reserve Board','https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'],
 [['fed_assets','fed_treasuries'],'2026-12-23','2026-12-28','Federal Reserve Board','https://www.federalreserve.gov/releases/h41/20261228/',true],
 [['m2'],'2026-11','2026-12-22','Federal Reserve Board H.6','https://www.federalreserve.gov/releases/h6/20261222/']
];

// A single daily return can coincide with several releases. Count the
// trading session once. H.4.1 was published at 16:30 ET, after the close.
// 1.5 official gap receipts for fed_assets and fed_treasuries share the
// same publication. Only the public calendar is used, never account values.
export const extendedCalendar=[...releases,
 [['fed_assets','fed_treasuries'],'2026-12-16','2026-12-17','Federal Reserve Board','https://www.federalreserve.gov/releases/h41/20261217/',true]
];
export function releaseSessions(rows,window=20,calendar=releases){
 const days=new Map();
 for(const [ids,period,date,source,url,afterClose] of calendar){
  const at=rows.findIndex(r=>r.date===date);
  if(at<0)continue;
  const i=at+Number(!!afterClose);
  if(i<1||i>=rows.length||i<rows.length-window)continue;
  const prior=rows[i-1],current=rows[i];
  const gap=Date.parse(current.date)-Date.parse(prior.date);
  if(!(gap>0&&gap<=4*86400000)||![prior.close,current.close].every(v=>Number.isFinite(v)&&v>0))continue;
  const day=days.get(current.date)??{date:current.date,previous:prior.date,
   change:100*(current.close/prior.close-1),events:[]};
  day.events.push({ids:[...ids],period,date,source,url,afterClose:!!afterClose});
  days.set(current.date,day);
 }
 return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

export function eventAdjustment(rows,path){
 const sessions=releaseSessions(rows);
 if(sessions.length<3||!path.length)return null;
 const factors=path.map(v=>v===0?1:1-.25*sessions.filter(s=>s.change*v<0).length/sessions.length);
 return {sessions,factors};
}

// The dates reviewed in 1.5 are not confirmations of publication.
const schedule=[
 ...H41_RELEASES.map(r=>({date:r.date,name:'연준 H.4.1 · 장 마감 후',source:'Federal Reserve Board',url:r.sourceUrl})),
 {date:'2027-01-13',name:'CPI',source:'BLS',url:'https://www.bls.gov/news.release/cpi.htm'},
 {date:'2027-01-14',name:'PPI',source:'BLS',url:'https://www.bls.gov/news.release/ppi.htm'},
 {date:'2027-01-28',name:'PCE',source:'BEA',url:'https://www.bea.gov/news/schedule'}
].sort((a,b)=>a.date.localeCompare(b.date));
export function upcoming(day){
 return schedule.filter(r=>r.date>day&&Date.parse(r.date)-Date.parse(day)<=31*86400000);
}
