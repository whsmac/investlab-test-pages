// Account-only observations. Stable series identities are independent of export dates.
const spec=(id,series,unit,file,through,symbol)=>Object.freeze({id,series,unit,file,through,symbol});
export const DAILY=Object.freeze({
 comp:spec('nasdaq','FRED · NASDAQCOM 종가','pt','NASDAQCOM.csv','2026-12-24','NASDAQCOM'),
 sox:spec('sox','FRED · NASDAQSOX 종가','pt','NASDAQSOX.csv','2026-12-24','NASDAQSOX'),
 djia:spec('dow','FRED · DJIA 종가','pt','DJIA.csv','2026-12-28','DJIA'),
 hy:spec('hy_spread','FRED · ICE BofA US HY OAS','%','BAMLH0A0HYM2.csv','2026-12-24','BAMLH0A0HYM2'),
 yvix:spec('vix','Yahoo Finance · ^VIX 일별 종가 (보고)','pt','Yahoo_^VIX_1d','2026-12-28','^VIX'),
 vix:spec('vix','Cboe VIX 종가','pt','VIX_History.csv','2026-12-08',''),
 btc:spec('btc_etf','CoinBoss · 미국 현물 BTC ETF 순유입 (대안)','USD 백만','CoinBoss_BTC_ETF_daily_20261228.json','2026-12-24',''),
 nq:spec('nasdaq100_futures','Chief-rich · Yahoo NQ=F 연속선물 종가 (정산·롤 미확인)','pt','Yahoo_NQ_daily_20261224.csv','2026-12-24',''),
 sentiment:spec('cnn_fear_greed','FearGreedFlow · 장 마감 후 관측 (2차)','점','FearGreedFlow_daily_20261229_postclose.csv','2026-12-24',''),
 trader:spec('nasdaq','Nasdaq Trader · Composite 종가','pt','NasdaqTrader_daily2026_20261228.txt','2026-12-22',''),
 giwcomp:spec('nasdaq','Nasdaq GIW · COMP EOD','pt','Nasdaq_GIW_COMP_EOD_20231215_20261228.xlsx','2026-12-28',''),
 giwsox:spec('sox','Nasdaq GIW · SOX EOD','pt','Nasdaq_GIW_SOX_EOD_20231215_20261228.xlsx','2026-12-28',''),
});
// B188 keeps Dec 28 in the file for revision checks, but the usable series ends Dec 24.
export const collectionBoundary=feed=>feed==='sentiment'?'2026-12-28':DAILY[feed]?.through;
export const boundaryReceipts=Object.freeze({
 yvix:"310a3e7dc43c3c6436df5c17efab2d08acf10343fd24e569e2428bf3a2b059a8",
 "comp": "e59d6edf9b05ff18fe9963fa0b819b7d1d6386cea15860a9f6492a398c4e92a9",
 "sox": "5e360145f2e08ae182bf448214c779f380827734fed0f1a5617112498818b80e",
 "djia": "13e900dba0f177f07ebe68aaf94a12582d1796680c785d8a46226eb641b97ea8",
 "hy": "126f0223be0f04d43aac1b8552dce52f0284f0464b74e0fa67eb3f8244257479",
 "btc": "9846927a0d9691e25dd7ccb5718eed0b956945407ce15c47830c7917d7e81b59",
 "nq": "14ac75c26f7b620d5c18513118bbb4102b62d067685be8a981ea9646d9f18e79",
 "sentiment": "6598f5df546217f7b897037994b3a98de2e937a21d4f9d34856471d62a1bd3b2",
 "trader": "d99bd1c50ce82351f61c4299f91e367690d56120e7c70fd5965d6c15ec5738a5"
});
export const isoDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
// Common equity dates can flag a missing quote but cannot supply its level.
export function commonSessions(spx,ndx,end,after=DAILY.yvix.through){
 const dates=new Set(ndx.map(r=>r.date));
 return new Set(spx.map(r=>r.date).filter(d=>dates.has(d)&&isoDay(d)&&d>after&&d<=end&&
  ![0,6].includes(new Date(d).getUTCDay())));
}
const endpoint=Object.freeze({
 vix:'https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv',
 vixfred:'https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS',
 btc:'https://www.coinboss.com/api/etf/flows?asset=BTC',
 nq:'https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv',
 sentiment:'https://feargreedflow.com/api/fear-greed/csv'
});
export const fredIndex=feed=>['comp','sox','djia'].includes(feed);
export function dailyUrl(feed,end,start){
 if(!isoDay(end))throw Error('기준일 확인');
 if(feed==='yvix'){
  if(start===undefined)start=DAILY.yvix.through;
  if(!isoDay(start)||start<DAILY.yvix.through||start>end)throw Error('invalid-window');
  return 'https://query1.finance.yahoo.com/v8/finance/chart/%5EVIX?period1='+Date.parse(start)/1000+
   '&period2='+(Date.parse(end)/1000+86400)+'&interval=1d&includePrePost=false';
 }
 // B209 already holds the paired file through Dec 8. Keep prior receipt URLs readable.
 if(feed==='vixfred'&&end>DAILY.yvix.through)return endpoint.vixfred+'&cosd='+DAILY.vix.through+'&coed='+end;
 if(Object.hasOwn(endpoint,feed))return endpoint[feed];
 if(feed==='trader')return 'https://www.nasdaqtrader.com/dynamic/dailyfiles/daily'+end.slice(0,4)+'.txt';
 if(feed==='giwcomp'||feed==='giwsox')return 'https://indexes.nasdaqomx.com/Index/ExportHistory/'+feed.slice(3).toUpperCase()+'?startDate=2026-11-30T00:00:00.000&endDate='+end+'T00:00:00.000&timeOfDay=EOD';
 if(!DAILY[feed]?.symbol)throw Error('미등록 원천');
 if(start!==undefined&&(!fredIndex(feed)||!isoDay(start)||start<DAILY[feed].through||start>end))throw Error('invalid-index-window');
 return 'https://fred.stlouisfed.org/graph/fredgraph.csv?id='+DAILY[feed].symbol+'&cosd='+(start??'2026-11-01')+'&coed='+end;
}
export function closeDay(at,cutoff=16){
 const d=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(at).map(x=>[x.type,x.value]));
 const date=d.year+'-'+d.month+'-'+d.day;
 return Number(d.hour)>=cutoff?date:new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
}
export const validPrice=(k,v)=>Number.isFinite(v)&&(k==='btc'||(k==='hy'?v>=0:k==='sentiment'?v>=0&&v<=100:v>0));
export const identityOf=({feed,asOf,value,state})=>JSON.stringify([feed,asOf,value,state]);
export function validRecord(key,p){
 if(typeof key!=='string'||!p||p.format!=='P15_DAILY_2'||!Object.hasOwn(DAILY,p.feed))return false;
 const f=DAILY[p.feed],at=Date.parse(p.retrievedAt);
 if(!Number.isFinite(at)||new Date(at).toISOString()!==p.retrievedAt||!isoDay(p.asOf)||!isoDay(p.end)||p.asOf>p.end||p.end>closeDay(at)||p.asOf<collectionBoundary(p.feed))return false;
 const prefix='p15obs_'+p.feed+'_'+p.asOf.replaceAll('-','')+'_';
 if(!key.startsWith(prefix)||!/^[a-f0-9]{24}$/.test(key.slice(prefix.length)))return false;
 if(p.start!==undefined&&p.feed!=='yvix'&&(!fredIndex(p.feed)||!isoDay(p.start)||p.start<f.through||p.start>p.asOf||
    [0,6].includes(new Date(p.start).getUTCDay())))return false;
 if(p.feed==='yvix'&&(!isoDay(p.start)||p.start<DAILY.yvix.through||p.start>p.asOf||
   p.end>closeDay(at,17)||!Number.isFinite(p.value)||Number(p.value.toFixed(2))!==p.value))return false;
 if(p.url!==dailyUrl(p.feed,p.end,p.start)||p.published!==null||!validPrice(p.feed,p.value)||p.id!==f.id||p.unit!==f.unit||p.file!==f.file||p.series!==f.series||p.kind!=='관측'||p.scope!=='private-descriptive-only')return false;
 if((p.asOf===collectionBoundary(p.feed))!==(p.state==='revision'))return false;
 if(p.state==='revision'&&!Object.hasOwn(boundaryReceipts,p.feed))return false;
 if(p.feed!=='hy'&&[0,6].includes(new Date(p.asOf).getUTCDay()))return false;
 if(!['observation','revision','matched','single'].includes(p.state))return false;
 if(p.feed==='vix'){
  if(!['matched','single'].includes(p.state))return false;
  if(p.state==='matched'){
   const time=Date.parse(p.comparedAt);
   if((p.compareUrl!==endpoint.vixfred&&p.compareUrl!==dailyUrl('vixfred',p.end))||p.compareValue!==p.value||!/^[0-9a-f]{64}$/.test(p.compareReceipt)||
     !Number.isFinite(time)||new Date(time).toISOString()!==p.comparedAt||p.end>closeDay(time))return false;
  }
 }else if(['matched','single'].includes(p.state))return false;
 if(p.state!=='matched'&&['compareReceipt','compareUrl','compareValue','comparedAt'].some(k=>Object.hasOwn(p,k)))return false;
 return /^[0-9a-f]{64}$/.test(p.receipt);
}
