// Exact NPORT security identifiers and filing-specific annual-report equity rows.
// No general name matching; no new Yahoo collection. Reuse the validated Phase 1 market trends reader.
import {periodView,validDay} from './phase15-model.mjs';
import {WATCH_YAHOO_REVIEW_URL} from './phase15-watchlist-published-yahoo.mjs';
import {NPORT_SHARE_FACTS} from './phase15-sec-nport-shares.mjs';
import {SEC_NPORT_FILINGS} from './phase15-sec-nport-data.mjs';
import {PORTFOLIO_PRICE_URL,portfolioRowsFor,sameSplitWindow,matchingPortfolioOverlap} from './load-published-portfolio-history.mjs';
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
 ['69608A108','PLTR','1018593/000094040026048261'],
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
 [492,'Palantir Technologies, Inc. Class A (a)',28465562,5324483372,'PLTR','class-a-common','1321655/000132165526000048/R1.htm'],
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
// Only exact, already-verified original C.2 share-count rows. No names,
// inferred quantities, other CUSIPs, filings, currency or derivatives.
const exactNportEdition=view=>view.source==='SEC EDGAR Form NPORT-P'&&view.compositionScope==='sec-filing'&&view.weightBasis!=='calculated-nav'&&view.pointInTimeEligible===false&&SEC_NPORT_FILINGS.find(f=>f.date===view.date&&f.accession===view.version&&f.sourceUrl===view.sourceUrl&&f.acceptedAt===view.acceptedAt);
const nportShareFact=(edition,r)=>{
 if(!edition||r.category!=='equity')return null;
 const original=edition.rows.find(x=>x.line===r.line&&x.securityId===r.securityId&&x.category==='equity'&&x.value===r.value&&x.weight===r.weight&&x.name===r.name);
 return original?NPORT_SHARE_FACTS.find(x=>x.accession===edition.accession&&x.line===r.line&&x.securityId===r.securityId&&x.value===r.value)??null:null;
};
const PRICE_URL='https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json';
// DIA N-30D Note 3: fair value is measured on the report date even when
// NYSE is closed. Last sale/official close and fair-value alternatives
// are defined in the report; this does NOT identify a different measurement day.
const DIA_PRIOR_QUOTE_DATE='2026-10-30';
// Previously verified period endpoints only; not a generic substitute for the current day.
export const STORED_FILING_COMPARISONS=Object.freeze({
 '2026-12-29':Object.freeze({'1d':'2026-12-28','1w':'2026-12-22','1m':'2026-11-27','6m':'2026-06-29'}),
 '2026-12-31':Object.freeze({'1d':'2026-12-30','1w':'2026-12-24','1m':'2026-11-30','6m':'2026-06-30','1y':'2025-12-31','3y':'2023-12-29'})
});
export function referenceSecPrices(view,trends,period,{now=new Date(),portfolioPrices=null,watchPrices=null,priceAtFilingDate=false,storedComparison=null}={}){
 // Historical reference is descriptive hindsight, never a PIT backtest or daily breadth.
 const historical=priceAtFilingDate===true;
 if(view?.status!=='SEC 공시 구성 조회'||!Array.isArray(view.tiles))return view;
 const nportEdition=exactNportEdition(view);
 const tiles=view.tiles.map(r=>{
  const idMatch=view.compositionScope==='sec-filing'&&view.weightBasis!=='calculated-nav'&&r.category==='equity'?links.get(r.securityId):null,match=idMatch||annualMatch(view,r);
  const share=nportShareFact(nportEdition,r);
  const valuation=view.source==='SEC EDGAR Form NPORT-P'?{shares:share?.shares??null,filingValuationPerShare:share?r.value/share.shares:null}:{};
  return {...r,...valuation,ticker:match?.ticker??null,mappingSourceUrl:match?.sourceUrl??null,mappingKind:idMatch?'cusip':match?'issuer-share-class':null,shareClass:match?.shareClass??null,notBefore:match?.notBefore??null,transitionSourceUrl:match?.transitionSourceUrl??null,change:null,priceSourceUrl:null,priceGeneratedOn:null,baselineClose:null,priceClose:null,filingQuote:null,filingPriorQuote:null};
 });
 const mapped=tiles.filter(r=>r.ticker),result={...view,tiles,mappedCount:mapped.length,priceCount:0,knownWeight:0,priceDirections:{up:0,down:0,flat:0,missing:tiles.length},filingValuationCount:tiles.filter(t=>Number.isFinite(t.filingValuationPerShare)&&t.category==='equity').length,filingQuoteCount:0,filingQuoteWithinCent:0,filingPriorQuoteCount:0,filingPriorQuoteWithinCent:0,priceDate:null,baseline:null,priceSourceUrl:null,priceSources:[],priceGeneratedOn:null,priceBasis:null,priceReferenceOnly:true,priceMode:historical?'filing-date':'latest-common'};
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))return result;
 const today=now.toISOString().slice(0,10);
 // Explicit, already verified archival endpoint pair; never substitute for the
 // live comparison day or infer an earlier period boundary from sparse data.
 const savedBaseline=STORED_FILING_COMPARISONS[storedComparison?.date]?.[period];
 const stored=storedComparison!==null&&!historical&&storedComparison.baseline===savedBaseline&&validDay(savedBaseline)&&storedComparison.date<=today;
 if(storedComparison!==null&&!stored)return result;

 // Exact known filing edition, not a PIT backtest. Annual SPY has an
 // exact acceptance record and observed date; DIA has neither matching daily
 // observation nor verified acceptance clock, so it remains unavailable.
 const spyEdition=view.source==='SEC EDGAR Form N-30D'&&annualScope(view)&&view.acceptedAt==='2026-11-27T20:59:48Z';
 if(historical&&(!(nportEdition||spyEdition)||view.pointInTimeEligible!==false||!validDay(view.date)||view.date>today||Date.parse(view.acceptedAt)>now.getTime()||!validDay(trends?.generatedOn)||trends.generatedOn<view.date||trends.generatedOn>today))return result;
 const validPriceRows=rows=>Array.isArray(rows)&&rows.length>=1&&rows.every((r,i)=>validDay(r.date)&&r.date<=today&&Number.isFinite(r.close)&&r.close>0&&(!i||r.date>rows[i-1].date));
 const good=rows=>validPriceRows(rows)&&rows.length>=2;
 const primaryOk=trends?.source==='Yahoo Finance'&&trends.series instanceof Map&&trends.stale instanceof Set;
 // Independent arithmetic cross-check, not a source substitution or a price-series point.
 // Exact reporting date only; DIA separately labels its earlier date.
 if(primaryOk&&((!historical&&(annualScope(view)||diaScope(view)))||nportEdition&&Date.parse(view.acceptedAt)<=now.getTime())&&validDay(trends.generatedOn)&&trends.generatedOn>=view.date&&trends.generatedOn<=today){
  for(const tile of mapped){
   if(!(annualMatch(view,tile)||nportShareFact(nportEdition,tile))||!Number.isSafeInteger(tile.shares)||tile.shares<=0||!Number.isFinite(tile.value)||tile.value<=0||tile.notBefore&&view.date<tile.notBefore)continue;
   const rows=trends.series.get(tile.ticker);
   // A missing primary ticker is eligible for the separately validated,
   // exact-date PLTR portfolio quote only on the verified SPY/QQQ edition.
   // Never use it to conceal a malformed or conflicting primary series.
   const supplementary=(spyEdition||nportEdition&&nportEdition.etf==='QQQ')&&tile.ticker==='PLTR'&&!trends.series.has(tile.ticker)?portfolioRowsFor(portfolioPrices,tile.ticker):null;
   const fromPortfolio=validPriceRows(supplementary);
   if(!validPriceRows(rows)&&!fromPortfolio)continue;
   const quote=(fromPortfolio?supplementary:rows).find(r=>r.date===view.date&&(!fromPortfolio||r.splitFactor===1));
   const valuation=tile.value/tile.shares;
   if(quote){
    const difference=valuation-quote.close;
    tile.filingQuote={date:quote.date,close:quote.close,valuation,difference,withinCent:Math.abs(difference)<=0.01,sourceUrl:fromPortfolio?PORTFOLIO_PRICE_URL:PRICE_URL,generatedOn:fromPortfolio?null:trends.generatedOn};
   }else if(diaScope(view)){
    // Only this independently observed original date, no generic fallback,
    // no date substitution, no same-date check or return-count increment.
    const earlier=rows.find(r=>r.date===DIA_PRIOR_QUOTE_DATE);
    if(earlier){
     const difference=valuation-earlier.close;
     tile.filingPriorQuote={reportDate:view.date,date:earlier.date,close:earlier.close,valuation,difference,withinCent:Math.abs(difference)<=0.01,sourceUrl:PRICE_URL,generatedOn:trends.generatedOn};
    }
   }
  }
  result.filingQuoteCount=tiles.filter(t=>t.filingQuote!==null).length;
  result.filingQuoteWithinCent=tiles.filter(t=>t.filingQuote?.withinCent).length;
  result.filingPriorQuoteCount=tiles.filter(t=>t.filingPriorQuote!==null).length;
  result.filingPriorQuoteWithinCent=tiles.filter(t=>t.filingPriorQuote?.withinCent).length;
 }
 const primary=mapped.map(r=>({ticker:r.ticker,notBefore:r.notBefore,rows:primaryOk?trends.series.get(r.ticker):null})).filter(({ticker,rows})=>primaryOk&&(historical||stored||!trends.stale.has(ticker))&&good(rows));
 const extra=mapped.filter(r=>['PLTR','TSLA'].includes(r.ticker)).map(r=>({ticker:r.ticker,notBefore:r.notBefore,rows:portfolioRowsFor(portfolioPrices,r.ticker)})).filter(x=>{
  if(!good(x.rows))return false;
  const p=primaryOk?trends.series.get(x.ticker):null;
  return ((!primaryOk||!trends.series.has(x.ticker))||good(p)&&matchingPortfolioOverlap(p,x.rows));
 });
 const commonLatest=inputs=>{
  if(!inputs.length)return null;
  const common=inputs.slice(1).map(x=>new Set(x.rows.map(r=>r.date)));
  return inputs[0].rows.findLast(r=>r.date>=view.date&&common.every(s=>s.has(r.date)))?.date??null;
 };
 // Preserve primary common price day. Supplementary prices may not shift it.
 const current=historical?view.date:stored?storedComparison.date:commonLatest(primary.length?primary:extra);
 if(!current||(!historical&&!stored&&(Date.parse(today)-Date.parse(current))/86400000>7))return result;
 if(historical&&!primary.some(x=>x.rows.some(r=>r.date===current)))return result;
 const calculated=(x,url)=>({ticker:x.ticker,notBefore:x.notBefore,rows:x.rows,url,v:periodView({kind:'price',cadence:'일간'},x.rows.filter(r=>r.date<=current).map(r=>({date:r.date,value:r.close})),period)});
 const comparable=x=>x.v.change&&x.v.latest?.date===current&&(!x.notBefore||x.v.baseline>=x.notBefore)&&validDay(x.v.baseline)&&(!stored||x.v.baseline===savedBaseline);
 const primaryChanges=primary.map(x=>calculated(x,PRICE_URL)).filter(comparable);
 if(historical&&!primaryChanges.length)return result; // Supplement never establishes the historical date or baseline.
 if(primaryChanges.some(x=>x.v.baseline!==primaryChanges[0].v.baseline))return result;
 const used=new Set(primaryChanges.map(x=>x.ticker));
 let extraChanges=extra.filter(x=>!used.has(x.ticker)&&x.rows.some(r=>r.date===current)).map(x=>calculated(x,PORTFOLIO_PRICE_URL)).filter(x=>comparable(x)&&sameSplitWindow(x.rows,x.v.baseline,current));
 if(primaryChanges.length)extraChanges=extraChanges.filter(x=>x.v.baseline===primaryChanges[0].v.baseline);
 else if(extraChanges.some(x=>x.v.baseline!==extraChanges[0].v.baseline))return result;
 // The already published company history is a complete alternative, never a
 // stitched extension. Require exact overlap with the primary price feed.
 const verifiedWatch=!historical&&primaryOk&&watchPrices?.source==='Yahoo Finance'&&watchPrices.sourceUrl===WATCH_YAHOO_REVIEW_URL&&watchPrices.series instanceof Map&&watchPrices.stale instanceof Set&&watchPrices.publicationByTicker instanceof Map;
 const expected=primaryChanges[0]?.v.baseline??extraChanges[0]?.v.baseline??STORED_FILING_COMPARISONS[current]?.[period];
 const watchChanges=verifiedWatch&&validDay(expected)?mapped.filter(r=>['AMZN','GOOGL','META','MSFT','TSLA'].includes(r.ticker)&&!used.has(r.ticker)&&!extraChanges.some(x=>x.ticker===r.ticker)).map(r=>{
  const rows=watchPrices.series.get(r.ticker),p=trends.series.get(r.ticker),published=watchPrices.publicationByTicker.get(r.ticker),pubDay=typeof published==='string'?published.slice(0,10):null;
  if(!good(rows)||!good(p)||trends.stale.has(r.ticker)||watchPrices.stale.has(r.ticker)||!validDay(pubDay)||pubDay<current||pubDay>today||!Number.isFinite(Date.parse(published)))return null;
  const overlap=new Map(rows.map(x=>[x.date,x.close]));
  if(!p.some(x=>x.date===current&&overlap.has(current))||p.some(x=>overlap.has(x.date)&&Math.abs(x.close-overlap.get(x.date))>=.005))return null;
  return {...calculated({ticker:r.ticker,notBefore:r.notBefore,rows},WATCH_YAHOO_REVIEW_URL),generatedOn:pubDay};
 }).filter(x=>x&&comparable(x)&&x.v.baseline===expected):[];
 const changes=[...primaryChanges,...extraChanges,...watchChanges];
 if(!changes.length){const verifiedEndpoint=stored?savedBaseline:!historical&&primary.length&&STORED_FILING_COMPARISONS[current]?.[period];return validDay(verifiedEndpoint)?{...result,priceDate:current,baseline:verifiedEndpoint,priceBasis:'unadjusted_close',...(stored?{storedComparison:true}:{})}:result;}
 const primaryGeneratedOn=validDay(trends?.generatedOn)&&trends.generatedOn>=current&&trends.generatedOn<=today?trends.generatedOn:null;
 const byTicker=new Map(changes.map(x=>[x.ticker,x]));
 for(const tile of tiles){const x=byTicker.get(tile.ticker);if(x){tile.change=x.v.change.value;tile.baselineClose=x.rows.find(r=>r.date===x.v.baseline).close;tile.priceClose=x.v.latest.value;tile.priceSourceUrl=x.url;tile.priceGeneratedOn=x.url===PRICE_URL?primaryGeneratedOn:x.generatedOn??null;}}
 const observed=tiles.filter(r=>Number.isFinite(r.change));
 const priceSources=[PRICE_URL,PORTFOLIO_PRICE_URL,WATCH_YAHOO_REVIEW_URL].map(url=>({url,count:observed.filter(r=>r.priceSourceUrl===url).length,generatedOn:url===PRICE_URL?primaryGeneratedOn:null,label:url===WATCH_YAHOO_REVIEW_URL?'1단계 공개 기업 이력 Yahoo 종가 (분할 반영·배당 제외)':url===PRICE_URL?'1단계 시장동향 Yahoo 종가 (분할 반영·배당 제외)':'1단계 공개 포트폴리오 Yahoo 종가 (비교구간 분할계수 1·배당 제외)'})).filter(x=>x.count);
 return {...result,...(stored?{storedComparison:true}:{}),priceCount:observed.length,priceDirections:{up:observed.filter(r=>r.change>0).length,down:observed.filter(r=>r.change<0).length,flat:observed.filter(r=>r.change===0).length,missing:tiles.length-observed.length},knownWeight:observed.reduce((s,r)=>s+r.weight,0),priceDate:current,baseline:changes[0].v.baseline,priceSourceUrl:priceSources.length===1?priceSources[0].url:null,priceSources,priceGeneratedOn:priceSources.length===1?priceSources[0].generatedOn:null,priceBasis:'unadjusted_close'};
}
