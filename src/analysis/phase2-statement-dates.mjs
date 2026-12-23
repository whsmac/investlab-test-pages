// Selected statements in docs/phase2/fomc-source-samples-20261215.json.
// No remote request. The timestamp prefix is the statement's New York date.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const archive=[
 ["2018-12-19T14:00:00-05:00","2018-12-20","hike",2.25,2.5,25,"https://www.federalreserve.gov/newsevents/pressreleases/monetary20181219a.htm"],
 ["2019-01-30T14:00:00-05:00",null,"hold",2.25,2.5,0,"https://www.federalreserve.gov/newsevents/pressreleases/monetary20190130a.htm"],
 ["2019-07-31T14:00:00-04:00","2019-08-01","cut",2,2.25,-25,"https://www.federalreserve.gov/newsevents/pressreleases/monetary20190731a.htm"],
 ["2020-03-03T10:00:00-05:00","2020-03-04","cut",1,1.25,-50,"https://www.federalreserve.gov/newsevents/pressreleases/monetary20200303a.htm"],
 ["2022-12-14T14:00:00-05:00","2022-12-15","hike",4.25,4.5,50,"https://www.federalreserve.gov/newsevents/pressreleases/monetary20221214a.htm"],
 ["2023-07-26T14:00:00-04:00","2023-07-27","hike",5.25,5.5,25,"https://www.federalreserve.gov/newsevents/pressreleases/monetary20230726a.htm"],
 ["2023-09-20T14:00:00-04:00",null,"hold",5.25,5.5,0,"https://www.federalreserve.gov/newsevents/pressreleases/monetary20230920a.htm"]
];
export function statementDates({from,to,asOf,observed,baseDate=to}){
 const now=parseResearchInstant(asOf);
 if(now===null)throw Error('발표 조회시각 확인 필요');
 const yesterday=new Date(now+9*3600000-86400000).toISOString().slice(0,10);
 const through=[to,baseDate,yesterday].sort()[0];
 const events=[];
 for(const [publishedAt,effectiveDate,action,lowerPct,upperPct,changeBp,statementUrl] of archive){
  const date=publishedAt.slice(0,10);
  if(date<from||date>through||Date.parse(publishedAt)>now)continue;
  const points=observed.filter(p=>p.date===date);
  const value=points.length===1&&Number.isFinite(points[0].value)&&points[0].value>0?points[0].value:null;
  events.push({date,publishedAt,effectiveDate,action,lowerPct,upperPct,changeBp,statementUrl,value});
 }
 return events;
}

// Event visibility can change at KST midnight or at the recorded publication
// instant if the US calendar date has already become yesterday in Korea.
export function eventDisplayClock(now){
 if(!Number.isSafeInteger(now))throw Error('사건 표시 시각 오류');
 const day=86400000,kst=9*3600000;
 const midnight=Math.floor((now+kst)/day)*day-kst;
 const yesterday=new Date(midnight+kst-day).toISOString().slice(0,10);
 const next=Math.min(midnight+day,...[...archive,...releases].map(([stamp])=>Date.parse(stamp)).filter(t=>t>now));
 return {yesterday,next,asOf:new Date(now).toISOString()};
}

// Additional dated evidence. Index observations and scheduled sessions are distinct.
const releases=[
 ['2022-03-16T14:00:00-04:00','fomc',null,'https://www.federalreserve.gov/newsevents/pressreleases/monetary20220316a.htm',25],
 ['2024-08-14T08:30:00-04:00','cpi','2024-07','https://www.bls.gov/news.release/archives/cpi_08142024.htm',null],
 ['2024-09-06T08:30:00-04:00','employment','2024-08','https://www.bls.gov/news.release/archives/empsit_09062024.htm',null],
 ['2024-09-18T14:00:00-04:00','fomc',null,'https://www.federalreserve.gov/newsevents/pressreleases/monetary20240918a.htm',-50]
];
export const archivedClosures=Object.freeze([
 ['2012-10-29','ETA2012-44'],['2012-10-30','ETA2012-45'],['2018-12-05','ETA2018-98'],['2025-01-09','ETA2025-1']
].map(([date,id])=>Object.freeze({date,exchange:'NASDAQ',expected:'closed',sourceUrl:'https://www.nasdaqtrader.com/TraderNews.aspx?id='+id})));
export function additionalMarketDates({from,to,ticker,observed,asOf}){
 const now=parseResearchInstant(asOf);
 if(now===null||!['NDX','SPX'].includes(ticker))throw Error('사건 조회 대상·시각 확인 필요');
 const {yesterday}=eventDisplayClock(now);
 const visible=d=>from<=d&&d<=to&&d<=yesterday;
 const rows=observed.filter(o=>visible(o.date)&&Number.isFinite(o.value)&&o.value>0).sort((a,b)=>a.date.localeCompare(b.date));
 const events=[];
 for(const [publishedAt,kind,referencePeriod,sourceUrl,changeBp] of releases){
  const date=publishedAt.slice(0,10);
  if(!visible(date)||Date.parse(publishedAt)>now)continue;
  const same=rows.filter(o=>o.date===date);
  events.push({date,publishedAt,kind,referencePeriod,sourceUrl,changeBp,value:same.length===1?same[0].value:null});
 }
 if(ticker==='NDX')for(const {date,sourceUrl} of archivedClosures){
  if(!visible(date))continue;
  const usable=o=>!archivedClosures.some(c=>c.date===o.date);
  events.push({date,sourceUrl,kind:'closed',value:null,conflict:rows.some(o=>o.date===date),
   prior:rows.findLast(o=>o.date<date&&usable(o))?.date??null,next:rows.find(o=>o.date>date&&usable(o))?.date??null});
 }
 return events.sort((a,b)=>a.date.localeCompare(b.date));
}

// The displayed interval and the research cutoff both constrain every overlay.
export function marketDateGroups({from,to,baseDate=to,asOf,observed,ticker}){
 const end=to<baseDate?to:baseDate;
 if(from>end)return [[],[]];
 const range={from,to:end,asOf,observed};
 return [statementDates(range),['NDX','SPX'].includes(ticker)?additionalMarketDates({...range,ticker}):[]];
}
