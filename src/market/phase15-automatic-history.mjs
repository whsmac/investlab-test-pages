// Source descriptors are fixed here. A comparison file can never supply an InvestLab value.
import {phaseOneEvidence} from './phase15-model.mjs';
import {DAILY} from './phase15-account-daily.mjs';
import {isRestoredDaily} from './phase15-account-history.mjs';
import {yahooBase} from './phase15-yahoo-vix.mjs';
const spec=(id,label,source,unit,kind,url)=>Object.freeze({id,label,source,unit,kind,url,target:null,sourceDate:null,dateKind:'발표일 미확인'});
const yahoo=(id,ticker,label,unit,kind='reported-close')=>spec(id,label,'Yahoo Finance '+ticker,unit,kind,
 'https://finance.yahoo.com/quote/'+encodeURIComponent(ticker)+'/history/');
export const publishedSpecs=Object.freeze({
 sp500:yahoo('sp500','^GSPC','S&P 500 · 지수 종가','지수 포인트'),
 nasdaq100:yahoo('nasdaq100','^NDX','Nasdaq-100 · 지수 종가','지수 포인트'),
 us10y:yahoo('us10y','^TNX','미국 10년물 · ^TNX','%','reported-yield'),
 wti:yahoo('wti','CL=F','WTI · 연속선물 Close','USD/배럴'),
 h10:spec('usdkrw','DEXKOUS · 뉴욕 정오','Federal Reserve H.10 DEXKOUS','KRW/USD','reported-rate','https://www.federalreserve.gov/releases/h10/'),
 krw:yahoo('usdkrw','KRW=X','원/달러 · Yahoo 보조','KRW/USD','reported-rate'),
 yvix:yahoo('vix','^VIX','VIX · ^VIX 일별 종가','포인트'),
 vix:spec('vix','VIX · Cboe 일별 종가','Cboe VIX','포인트','reported-close','https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv')
});
const feedKeys=Object.freeze({
 comp:'fred-nasdaq',sox:'fred-sox',djia:'fred-dow-b194',hy:'fred-hy_spread-b194',
 trader:'nasdaq-trader',giwcomp:'giw-nasdaq-b195',giwsox:'giw-sox-b195',
 nq:'nq-b160',sentiment:'cnn-b188',btc:'btc-b147'
});
const sameBasis={
 'fred-dow':'djia','fred-hy_spread':'hy','cnn-b152':'sentiment',
 'giw-nasdaq-b171':'giwcomp','giw-sox-b171':'giwsox',
 ...Object.fromEntries(Object.entries(feedKeys).map(([feed,key])=>[key,feed]))
};
export function automaticHistory(state,releases,localSpecs,day,knownAt=Date.parse(day+'T23:59:59.999Z')){
 const groups=new Map(),quarantine=new Map();
 function point(feed,proof,date,value,held=false){
  const key=proof+'-'+feed;
  const spec=publishedSpecs[feed]||localSpecs[feedKeys[feed]];
  if(!spec||date>day||!Number.isFinite(value))return;
  if(!groups.has(key))groups.set(key,{key,proof,spec,feed,points:new Map()});
  const points=groups.get(key).points;
  if(held||points.has(date)&&points.get(date).value!==value){
   if(!quarantine.has(feed))quarantine.set(feed,new Set());
   quarantine.get(feed).add(date);
  }
  points.set(date,{date,value,source:spec.source,sourceUrl:spec.url});
 }
 for(const {id,rows} of phaseOneEvidence(state))for(const {date,value,source} of rows){
  const feed=id!=='usdkrw'?id:source===publishedSpecs.h10.source?'h10':source===publishedSpecs.krw.source?'krw':null;
  if(feed)point(feed,'phase-one',date,value);
 }
 if(day>='2026-12-29'&&knownAt>=Date.parse('2026-12-29'))for(const [date,value] of yahooBase)point('yvix','published-yahoo',date,value);
 for(const r of releases){
  if(!isRestoredDaily(r)||r.id!==DAILY[r.feed].id||!(Date.parse(r.retrievedAt)<=knownAt))continue;
  point(r.feed,'account-day',r.asOf,r.value,r.state==='revision');
 }
 const chunks=[];
 for(const {key,proof,spec,feed,points} of groups.values()){
  const edition=proof==='phase-one'?'1단계':proof==='published-yahoo'?'B208 공개 보고':'계정 후속 관측';
  const rows=[...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
  // The Nasdaq Trader download is year-specific.
  if(feed==='trader'){
   for(const year of new Set(rows.map(r=>r.date.slice(0,4)))){
    chunks.push({key:key+'-'+year,proof,feed,spec:{...spec,edition,url:spec.url.replace('2026.txt',year+'.txt')},rows:rows.filter(r=>r.date.startsWith(year))});
   }
  }else chunks.push({key,proof,feed,spec:{...spec,edition},rows});
 }
 return {chunks,heldFor:(key,feed)=>quarantine.get(feed||sameBasis[key])};
}
