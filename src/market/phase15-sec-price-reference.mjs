// Exact security-to-ticker links from publicly filed SEC NPORT equity records.
// No name-only mapping; no new Yahoo collection. Reuse the validated Phase 1 market trends reader.
import {periodView,validDay} from './phase15-model.mjs';
const sec='https://www.sec.gov/Archives/edgar/data/';
export const SEC_SECURITY_PRICE_LINKS=Object.freeze([
 ['037833100','AAPL','1976517/000089418926023602'],
 ['594918104','MSFT','315754/000031575426000433'],
 ['67066G104','NVDA','919160/000139834426020823'],
 ['023135106','AMZN','914243/000119312526478426'],
 ['11135F101','AVGO','100334/000119312526505675'],
 ['478160104','JNJ','1771146/000119312526398954'],
 ['02079K305','GOOGL','1002537/000119312526465077'],
 ['46625H100','JPM','92500/000206657826004492'],
 ['931142103','WMT','1683471/000119312526505156'],
 ['88160R101','TSLA','1643174/000119312526440939'],
].map(([cusip,ticker,path])=>Object.freeze({securityId:'CUSIP:'+cusip,ticker,sourceUrl:sec+path+'/primary_doc.xml'})));
const links=new Map(SEC_SECURITY_PRICE_LINKS.map(x=>[x.securityId,x]));
const PRICE_URL='https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json';
export function referenceSecPrices(view,trends,period,{now=new Date()}={}){
 if(view?.status!=='SEC 공시 구성 조회'||!Array.isArray(view.tiles))return view;
 const tiles=view.tiles.map(r=>{const match=links.get(r.securityId);return {...r,ticker:match?.ticker??null,mappingSourceUrl:match?.sourceUrl??null,change:null};});
 const mapped=tiles.filter(r=>r.ticker),result={...view,tiles,mappedCount:mapped.length,priceCount:0,knownWeight:0,priceDate:null,baseline:null,priceSourceUrl:null,priceReferenceOnly:true};
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())||trends?.source!=='Yahoo Finance'||!(trends.series instanceof Map)||!(trends.stale instanceof Set))return result;
 const today=now.toISOString().slice(0,10);
 const inputs=mapped.map(r=>({ticker:r.ticker,rows:trends.series.get(r.ticker)})).filter(({ticker,rows})=>!trends.stale.has(ticker)&&Array.isArray(rows)&&rows.length>=2&&rows.every((r,i)=>validDay(r.date)&&r.date<=today&&Number.isFinite(r.close)&&r.close>0&&(!i||r.date>rows[i-1].date)));
 if(!inputs.length)return result;
 // One common actually observed latest price day. Do not fill absent dates or derive ETF performance.
 const common=inputs.slice(1).map(x=>new Set(x.rows.map(r=>r.date)));
 const current=inputs[0].rows.findLast(r=>r.date>=view.date&&common.every(s=>s.has(r.date)))?.date;
 if(!current||(Date.parse(today)-Date.parse(current))/86400000>7)return result;
 const changes=inputs.map(x=>({ticker:x.ticker,v:periodView({kind:'price',cadence:'일간'},x.rows.filter(r=>r.date<=current).map(r=>({date:r.date,value:r.close})),period)})).filter(x=>x.v.change&&x.v.latest?.date===current);
 if(!changes.length||changes.some(x=>x.v.baseline!==changes[0].v.baseline)||!validDay(changes[0].v.baseline))return result;
 const byTicker=new Map(changes.map(x=>[x.ticker,x.v.change.value]));
 for(const tile of tiles)if(byTicker.has(tile.ticker))tile.change=byTicker.get(tile.ticker);
 const observed=tiles.filter(r=>Number.isFinite(r.change));
 return {...result,priceCount:observed.length,knownWeight:observed.reduce((s,r)=>s+r.weight,0),priceDate:current,baseline:changes[0].v.baseline,priceSourceUrl:PRICE_URL};
}
