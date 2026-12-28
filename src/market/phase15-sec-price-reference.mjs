// Exact NPORT security identifiers and filing-specific annual-report equity rows.
// No general name matching; no new Yahoo collection. Reuse the validated Phase 1 market trends reader.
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
 ['149123101','CAT','1363526/000136352626000158'],
 ['166764100','CVX','1064046/000094040026049227'],
 ['824348106','SHW','1645194/000094040026046509'],
 ['22160K105','COST','1848758/000089418926030677'],
 ['G54950103','LIN','2025933/000119312526374153'],
 ['30303M102','META','51931/000119312526475033'],
].map(([cusip,ticker,path])=>Object.freeze({securityId:'CUSIP:'+cusip,ticker,sourceUrl:sec+path+'/primary_doc.xml'})));
// SPY schedule is common-stock holdings, without CUSIPs. Each link is anchored
// to the exact as-filed row (line, name, shares and USD value), and the issuer's
// own registered equity class. Do not assign a CUSIP or join by company name.
export const SPY_ANNUAL_TICKER_LINKS=Object.freeze([
 [79,'Alphabet, Inc. Class A',72597257,24979264189,'GOOGL','class-a-common','1652044/000130817926000344/goog014907-ars.pdf#page=5'],
 [82,'Amazon.com, Inc. (a)',121442295,30257347799,'AMZN','common','1018724/000101872426000004/amzn-20251231.htm'],
 [88,'American Tower Corp. REIT',5779695,946078275,'AMT','common','1053507/000105350726000035/amt-20251231.htm'],
 [99,'Apple, Inc.',180560995,60130422555,'AAPL','common','320193/000032019326000026/aapl-20260926.htm'],
 [118,'Bank of America Corp.',80434339,4378041072,'BAC','common','70858/000007085826000548/R1.htm'],
 [148,'Broadcom, Inc.',58863159,20672152809,'AVGO','common','1730168/000119312526295589/d84378d8k.htm'],
 [162,'Caterpillar, Inc.',5685609,4609834921,'CAT','common','18230/000001823026000008/cat-20251231.htm'],
 [175,'Chevron Corp.',24445175,4991949187,'CVX','common','93410/000009341026000078/cvx-20251231.htm'],
 [220,'Costco Wholesale Corp.',5484928,4993149356,'COST','common','909832/000090983226000093/cost-20260830.htm'],
 [248,'Duke Energy Corp.',9649640,1100155456,'DUK','common','1326160/000132616026000037/duk-20260804.htm'],
 [258,'Eli Lilly & Co.',9899468,11454476433,'LLY','common','59478/000005947826000013/lly-20251231.htm'],
 [278,'ExxonMobil Holdings Corp.',50865068,8278289817,'XOM','common','2115436/000119312526373026/R1.htm','2026-07-01','2115436/000211543626000020/xom-20260930.htm'],
 [321,'General Electric Co.',12832468,4007451432,'GE','common','40545/000004054526000049/ge-20260630.htm'],
 [389,'Johnson & Johnson',29810722,7892090542,'JNJ','common','200406/000020040626000016/jnj-20251228.htm'],
 [391,'JPMorgan Chase & Co.',32883505,10878849959,'JPM','common','19617/000162828026008131/jpm-20251231.htm'],
 [410,'Linde PLC',5699698,2705361656,'LIN','ordinary','1707925/000162828026011430/lin-20251231.htm'],
 [432,'Meta Platforms, Inc. Class A',27282678,19784852432,'META','class-a-common','1326801/000162828026025534/meta-12312025x10kars.htm'],
 [438,'Microsoft Corp.',91869088,47119655235,'MSFT','common','789019/000119312526323660/msft-20260630.htm'],
 [469,'NextEra Energy, Inc.',25838109,1956978376,'NEE','common','753308/000075330826000081/nee-20260930.htm'],
 [479,'NVIDIA Corp.',299406184,68378384302,'NVDA','common','1045810/000104581026000060/nvda-20260628.htm'],
 [512,'Prologis, Inc. REIT',11757702,1526620028,'PLD','common','1045609/000119312526051453/pld-20251231.htm'],
 [560,'Sherwin-Williams Co.',2818521,911143284,'SHW','common','89800/000119312526405960/d147868d8k.htm'],
 [588,'Tesla, Inc. (a)',34864565,12370296308,'TSLA','common','1318605/000162828026003952/tsla-20251231.htm'],
 [645,'Walmart, Inc.',55138367,5729979099,'WMT','common','104169/000010416926000055/wmt-20260131.htm'],
].map(([line,name,shares,value,ticker,shareClass,path,notBefore,transitionPath])=>Object.freeze({line,name,shares,value,ticker,shareClass,sourceUrl:sec+path,notBefore:notBefore??null,transitionSourceUrl:transitionPath?sec+transitionPath:null})));
// Explicit DIA N-30D row anchors with B115 issuer share-class evidence, no CUSIP inference.
export const DIA_ANNUAL_TICKER_LINKS=Object.freeze([
 [64,'Alphabet, Inc. Class A',1441007816,'GOOGL'],[65,'Amazon.com, Inc. (a)',1237658050,'AMZN'],
 [68,'Apple, Inc.',1774637377,'AAPL'],[70,'Caterpillar, Inc.',3206788227,'CAT'],
 [71,'Chevron Corp.',1212786453,'CVX'],[78,'Johnson & Johnson',1406815807,'JNJ'],
 [79,'JPMorgan Chase & Co.',1735553439,'JPM'],[82,'Microsoft Corp.',2687522832,'MSFT'],
 [84,'NVIDIA Corp.',1053773011,'NVDA'],[87,'Sherwin-Williams Co.',1712741601,'SHW'],
 [91,'Walmart, Inc.',636002271,'WMT'],
].map(([line,name,value,ticker])=>{const issuer=SPY_ANNUAL_TICKER_LINKS.find(x=>x.ticker===ticker&&x.name===name);if(!issuer)throw Error('DIA issuer link');return Object.freeze({...issuer,line,name,value,shares:5149399});}));
const diaLinks=new Map(DIA_ANNUAL_TICKER_LINKS.map(x=>[x.line,x]));
const diaScope=v=>v.compositionScope==='sec-filing'&&v.weightBasis==='calculated-nav'&&v.version==='0001193125-26-505820'&&v.date==='2026-10-31'&&v.sourceUrl===sec+'1041130/000119312526505820/d81546dn30d.htm';
const annualLinks=new Map(SPY_ANNUAL_TICKER_LINKS.map(x=>[x.line,x]));
const annualScope=v=>v.compositionScope==='sec-filing'&&v.weightBasis==='calculated-nav'&&v.version==='0001193125-26-480231'&&v.date==='2026-09-30'&&v.sourceUrl===sec+'884394/000119312526480231/d149828dn30d.htm';
const annualMatch=(v,r)=>{
 if(r.securityId!==null||r.category!=='equity')return null;
 const x=annualScope(v)?annualLinks.get(r.line):diaScope(v)?diaLinks.get(r.line):null;
 return x&&x.name===r.name&&x.shares===r.shares&&x.value===r.value?x:null;
};
const links=new Map(SEC_SECURITY_PRICE_LINKS.map(x=>[x.securityId,x]));
const PRICE_URL='https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json';
export function referenceSecPrices(view,trends,period,{now=new Date()}={}){
 if(view?.status!=='SEC 공시 구성 조회'||!Array.isArray(view.tiles))return view;
 const tiles=view.tiles.map(r=>{
  const idMatch=view.compositionScope==='sec-filing'&&view.weightBasis!=='calculated-nav'&&r.category==='equity'?links.get(r.securityId):null,match=idMatch||annualMatch(view,r);
  return {...r,ticker:match?.ticker??null,mappingSourceUrl:match?.sourceUrl??null,mappingKind:idMatch?'cusip':match?'issuer-share-class':null,shareClass:match?.shareClass??null,notBefore:match?.notBefore??null,transitionSourceUrl:match?.transitionSourceUrl??null,change:null};
 });
 const mapped=tiles.filter(r=>r.ticker),result={...view,tiles,mappedCount:mapped.length,priceCount:0,knownWeight:0,priceDate:null,baseline:null,priceSourceUrl:null,priceGeneratedOn:null,priceBasis:null,priceReferenceOnly:true};
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())||trends?.source!=='Yahoo Finance'||!(trends.series instanceof Map)||!(trends.stale instanceof Set))return result;
 const today=now.toISOString().slice(0,10);
 const inputs=mapped.map(r=>({ticker:r.ticker,notBefore:r.notBefore,rows:trends.series.get(r.ticker)})).filter(({ticker,rows})=>!trends.stale.has(ticker)&&Array.isArray(rows)&&rows.length>=2&&rows.every((r,i)=>validDay(r.date)&&r.date<=today&&Number.isFinite(r.close)&&r.close>0&&(!i||r.date>rows[i-1].date)));
 if(!inputs.length)return result;
 // One common actually observed latest price day. Do not fill absent dates or derive ETF performance.
 const common=inputs.slice(1).map(x=>new Set(x.rows.map(r=>r.date)));
 const current=inputs[0].rows.findLast(r=>r.date>=view.date&&common.every(s=>s.has(r.date)))?.date;
 if(!current||(Date.parse(today)-Date.parse(current))/86400000>7)return result;
 const changes=inputs.map(x=>({ticker:x.ticker,notBefore:x.notBefore,v:periodView({kind:'price',cadence:'일간'},x.rows.filter(r=>r.date<=current).map(r=>({date:r.date,value:r.close})),period)})).filter(x=>x.v.change&&x.v.latest?.date===current&&(!x.notBefore||x.v.baseline>=x.notBefore));
 if(!changes.length||changes.some(x=>x.v.baseline!==changes[0].v.baseline)||!validDay(changes[0].v.baseline))return result;
 const byTicker=new Map(changes.map(x=>[x.ticker,x.v.change.value]));
 for(const tile of tiles)if(byTicker.has(tile.ticker))tile.change=byTicker.get(tile.ticker);
 const observed=tiles.filter(r=>Number.isFinite(r.change));
 return {...result,priceCount:observed.length,knownWeight:observed.reduce((s,r)=>s+r.weight,0),priceDate:current,baseline:changes[0].v.baseline,priceSourceUrl:PRICE_URL,priceGeneratedOn:validDay(trends.generatedOn)&&trends.generatedOn>=current&&trends.generatedOn<=today?trends.generatedOn:null,priceBasis:'unadjusted_close'};
}
