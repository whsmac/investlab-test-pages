// Offline read-only audit: use only an existing Phase 1 published JSON file.
// No download, database or source values in output. Usage: node scripts/audit-phase15-etf-existing-prices.mjs PATH YYYY-MM-DD [PORTFOLIO_PATH]
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {parseMarketTrendsReport} from '../src/market/market-trends-model.mjs';
import {PERIODS} from '../src/market/phase15-registry.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {secFilingView} from '../src/market/phase15-sec-annual.mjs';
import {compareSecComposition} from '../src/market/phase15-sec-composition-compare.mjs';
import {referenceSecPrices} from '../src/market/phase15-sec-price-reference.mjs';
import {validatePublishedPortfolioReport,projectExistingPortfolioPrices} from '../src/market/load-published-portfolio-history.mjs';
export function auditExistingEtfPrices(payload,asOf,portfolioPayload=null){
 if(!validDay(asOf)||!validDay(payload?.generated_on)||payload.generated_on>asOf)throw Error('원본 게시 생성일/조회일 검증 실패');
 const today=new Date(asOf+'T12:00:00Z'),trends=parseMarketTrendsReport(payload,{today});
 const portfolioPrices=portfolioPayload?projectExistingPortfolioPrices(validatePublishedPortfolioReport(portfolioPayload),{today}):null;
 const groups={};
 for(const id of ['SPY','DIA','QQQ','SOXX']){
  const filing=secFilingView(id,{now:today}),periods={},filingDatePeriods={};
  for(const {id:period} of PERIODS){
   const v=referenceSecPrices(filing,trends,period,{now:today,portfolioPrices});
   periods[period]={mapped:v.mappedCount||0,priceCount:v.priceCount||0,priceDate:v.priceDate??null,baseline:v.baseline??null,weight:v.knownWeight??0,priceDirections:v.priceDirections??null,filingValuationCount:v.filingValuationCount??0,filingQuoteCount:v.filingQuoteCount??0,filingQuoteWithinCent:v.filingQuoteWithinCent??0,filingPriorQuoteCount:v.filingPriorQuoteCount??0,filingPriorQuoteWithinCent:v.filingPriorQuoteWithinCent??0,priceSources:(v.priceSources||[]).map(s=>({url:s.url,count:s.count}))};
   const h=referenceSecPrices(filing,trends,period,{now:today,priceAtFilingDate:true,portfolioPrices});
   filingDatePeriods[period]={priceCount:h.priceCount||0,priceDate:h.priceDate??null,baseline:h.baseline??null,priceDirections:h.priceDirections??null,filingValuationCount:h.filingValuationCount??0,filingQuoteCount:h.filingQuoteCount??0,filingQuoteWithinCent:h.filingQuoteWithinCent??0,priceSources:(h.priceSources||[]).map(s=>({url:s.url,count:s.count,generatedOn:s.generatedOn}))};
  }
  const previousFilings=(filing.previousFilings||[]).map(previous=>{
   const periods={};
   for(const {id:period} of PERIODS){
    const h=referenceSecPrices(previous,trends,period,{now:today,priceAtFilingDate:true,portfolioPrices});
    periods[period]={mapped:h.mappedCount??0,priceCount:h.priceCount??0,priceDate:h.priceDate??null,baseline:h.baseline??null,priceDirections:h.priceDirections??null,filingValuationCount:h.filingValuationCount??0,filingQuoteCount:h.filingQuoteCount??0,filingQuoteWithinCent:h.filingQuoteWithinCent??0,priceSources:(h.priceSources||[]).map(s=>({url:s.url,count:s.count,generatedOn:s.generatedOn}))};
   }
   const c=compareSecComposition(filing,previous);
   const composition=['공시 구성 비교','부분 공시 구성 비교'].includes(c.status)?{status:c.status,matched:c.matched.length,exactIdCount:c.exactIdCount,verifiedAliasCount:c.verifiedAliasCount,verifiedShareClassCount:c.verifiedShareClassCount??0,previousOnly:c.status==='부분 공시 구성 비교'?null:c.previousOnly.length,currentOnly:c.status==='부분 공시 구성 비교'?null:c.currentOnly.length,previousUnresolved:c.previousUnresolved??0,currentUnresolved:c.currentUnresolved??0,pointInTimeEligible:false}: {status:c.status,pointInTimeEligible:false};
   return {date:previous.date,version:previous.version,positions:previous.tiles.length,periods,composition};
  });
  groups[id]={date:filing.date??null,version:filing.version??null,positions:filing.tiles.length,periods,filingDatePeriods,previousFilings};
 }
 return {purpose:'existing-published-price-reference-only',generatedOn:trends.generatedOn,asOf,observations:payload.row_count,tickers:trends.series.size,stale:[...trends.stale].sort(),groups,acceptance:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [path,asOf,portfolioPath]=process.argv.slice(2);
 if(!path||!asOf)throw Error('Usage: node scripts/audit-phase15-etf-existing-prices.mjs PATH YYYY-MM-DD [PORTFOLIO_PATH]');
 const payload=JSON.parse(await readFile(path,'utf8'));
 console.log(JSON.stringify(auditExistingEtfPrices(payload,asOf,portfolioPath?JSON.parse(await readFile(portfolioPath,'utf8')):null),null,2));
}
