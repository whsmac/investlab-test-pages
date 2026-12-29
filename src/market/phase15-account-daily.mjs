// Account-only observations. Stable series identities are independent of export dates.
const spec=(id,series,unit,file,through,symbol)=>Object.freeze({id,series,unit,file,through,symbol});
export const DAILY=Object.freeze({
 comp:spec('nasdaq','FRED · NASDAQCOM 종가','pt','NASDAQCOM.csv','2026-12-24','NASDAQCOM'),
 sox:spec('sox','FRED · NASDAQSOX 종가','pt','NASDAQSOX.csv','2026-12-24','NASDAQSOX'),
 djia:spec('dow','FRED · DJIA 종가','pt','DJIA.csv','2026-12-28','DJIA'),
 hy:spec('hy_spread','FRED · ICE BofA US HY OAS','%','BAMLH0A0HYM2.csv','2026-12-24','BAMLH0A0HYM2'),
 vix:spec('vix','Cboe VIX 종가','pt','VIX_History.csv','2026-12-08',''),
 btc:spec('btc_etf','CoinBoss · 미국 현물 BTC ETF 순유입 (대안)','USD 백만','CoinBoss_BTC_ETF_daily_20261228.json','2026-12-24',''),
 nq:spec('nasdaq100_futures','Chief-rich · Yahoo NQ=F 연속선물 종가 (정산·롤 미확인)','pt','Yahoo_NQ_daily_20261224.csv','2026-12-24',''),
 sentiment:spec('cnn_fear_greed','FearGreedFlow · 장 마감 후 관측 (2차)','점','FearGreedFlow_daily_20261229_postclose.csv','2026-12-28',''),
 trader:spec('nasdaq','Nasdaq Trader · Composite 종가','pt','NasdaqTrader_daily2026_20261228.txt','2026-12-22',''),
 giwcomp:spec('nasdaq','Nasdaq GIW · COMP EOD','pt','Nasdaq_GIW_COMP_EOD_20231215_20261228.xlsx','2026-12-28',''),
 giwsox:spec('sox','Nasdaq GIW · SOX EOD','pt','Nasdaq_GIW_SOX_EOD_20231215_20261228.xlsx','2026-12-28',''),
});
export const isoDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const endpoint=Object.freeze({
 vix:'https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv',
 vixfred:'https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS',
 btc:'https://www.coinboss.com/api/etf/flows?asset=BTC',
 nq:'https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv',
 sentiment:'https://feargreedflow.com/api/fear-greed/csv'
});
export function dailyUrl(feed,end){
 if(!isoDay(end))throw Error('기준일 확인');
 if(Object.hasOwn(endpoint,feed))return endpoint[feed];
 if(feed==='trader')return 'https://www.nasdaqtrader.com/dynamic/dailyfiles/daily'+end.slice(0,4)+'.txt';
 if(feed==='giwcomp'||feed==='giwsox')return 'https://indexes.nasdaqomx.com/Index/ExportHistory/'+feed.slice(3).toUpperCase()+'?startDate=2026-11-30T00:00:00.000&endDate='+end+'T00:00:00.000&timeOfDay=EOD';
 if(!DAILY[feed]?.symbol)throw Error('미등록 원천');
 return 'https://fred.stlouisfed.org/graph/fredgraph.csv?id='+DAILY[feed].symbol+'&cosd=2026-11-01&coed='+end;
}
export function closeDay(at){
 const d=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(at).map(x=>[x.type,x.value]));
 const date=d.year+'-'+d.month+'-'+d.day;
 return Number(d.hour)>=16?date:new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
}
export const validPrice=(k,v)=>Number.isFinite(v)&&(k==='btc'||(k==='hy'?v>=0:k==='sentiment'?v>=0&&v<=100:v>0));
export const identityOf=({feed,asOf,value,state})=>JSON.stringify([feed,asOf,value,state]);
export function validRecord(key,p){
 if(typeof key!=='string'||!p||p.format!=='P15_DAILY_2'||!Object.hasOwn(DAILY,p.feed))return false;
 const f=DAILY[p.feed],at=Date.parse(p.retrievedAt);
 if(!Number.isFinite(at)||new Date(at).toISOString()!==p.retrievedAt||!isoDay(p.asOf)||!isoDay(p.end)||p.asOf>p.end||p.end>closeDay(at)||p.asOf<f.through)return false;
 const prefix='p15obs_'+p.feed+'_'+p.asOf.replaceAll('-','')+'_';
 if(!key.startsWith(prefix)||!/^[a-f0-9]{24}$/.test(key.slice(prefix.length)))return false;
 if(p.url!==dailyUrl(p.feed,p.end)||p.published!==null||!validPrice(p.feed,p.value)||p.id!==f.id||p.unit!==f.unit||p.file!==f.file||p.series!==f.series||p.kind!=='관측'||p.scope!=='private-descriptive-only')return false;
 if((p.asOf===f.through)!==(p.state==='revision'))return false;
 if(p.feed!=='hy'&&[0,6].includes(new Date(p.asOf).getUTCDay()))return false;
 if(!['observation','revision','matched','single'].includes(p.state))return false;
 if(p.feed==='vix'){
  if(!['matched','single'].includes(p.state))return false;
  if(p.state==='matched'){
   const time=Date.parse(p.comparedAt);
   if(p.compareUrl!==endpoint.vixfred||p.compareValue!==p.value||!/^[0-9a-f]{64}$/.test(p.compareReceipt)||
     !Number.isFinite(time)||new Date(time).toISOString()!==p.comparedAt||p.end>closeDay(time))return false;
  }
 }else if(['matched','single'].includes(p.state))return false;
 if(p.state!=='matched'&&['compareReceipt','compareUrl','compareValue','comparedAt'].some(k=>Object.hasOwn(p,k)))return false;
 return /^[0-9a-f]{64}$/.test(p.receipt);
}
