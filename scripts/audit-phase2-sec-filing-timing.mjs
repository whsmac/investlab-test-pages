import {readFileSync} from 'node:fs';
import {auditOfficialReview} from './audit-phase2-sec-bounded-official-review.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n+'-20261215.json',import.meta.url),'utf8'));
export function reviewFilingTiming(r,prior){
 auditOfficialReview(r,prior);
 const days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
 const f=r.filings.map(x=>({...x,offset:days(x.filingDate,x.acceptedDisplayed.slice(0,10)),delay:days(x.filingDate,x.periodEnd)}));
 if(f.some(x=>![0,1].includes(x.offset)||!Number.isInteger(x.delay)||x.delay<=0))throw Error('unexpected date labels');
 const count=p=>f.filter(p).length;
 return {format:'INVESTLAB_SEC_FILING_TIMING_COVERAGE_V1',classification:'recorded-official-index-labels-only',reviewDate:r.reviewDate,total:f.length,sameDayAcceptance:count(x=>x.offset===0),priorDayAcceptance:count(x=>x.offset===1),displayedAtOrAfter1600:count(x=>x.acceptedDisplayed.slice(11)>='16:00:00'),displayedAtOrAfter1730:count(x=>x.acceptedDisplayed.slice(11)>='17:30:00'),filingDelayDays:{min:Math.min(...f.map(x=>x.delay)),max:Math.max(...f.map(x=>x.delay))},byIssuer:['MSFT','GOOGL','AMZN','META','TSLA','SPCX'].map(ticker=>({ticker,indexReviewed:count(x=>x.ticker===ticker),statementCompared:count(x=>x.ticker===ticker&&x.revenueCompared),priorDayAcceptance:count(x=>x.ticker===ticker&&x.offset===1)})),statementCompared:r.totals.revenueCompared,rawFilesSaved:r.totals.originalFilesSaved,firstAvailableVerifiedCount:0,modelEligible:false,selectionAuthorized:false,actualMarketReturns:null,providerRequests:0,databaseWrites:0};
}
export const reviewExisting=()=>reviewFilingTiming(load('sec-bounded-official-review'),load('sec-candidate-agreement'));
