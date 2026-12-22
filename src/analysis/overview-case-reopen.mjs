import {patternReopenHash} from './pattern-reopen-context.mjs';
import {patternSearchFrom} from './phase2-pattern-window.mjs';

// The destination performs its own search. Do not transfer ranks, values or model settings.
export function overviewPatternLink(detail,{sample=false}={}){
 if(sample||!detail||!Number.isInteger(detail.anchorIndex)||detail.anchorIndex<2||detail.anchorIndex>=240)return null;
 const {ticker,currentStart:queryStart,currentEnd:queryEnd,caseRef:c}=detail;
 const horizon=c.futurePathPct.length;
 const hash=patternReopenHash({ticker,queryStart,queryEnd,horizon,searchFrom:patternSearchFrom(queryEnd,40),start:c.start,end:c.end,outcomeEnd:c.outcomeEnd});
 return hash?'pattern-research.html'+hash:null;
}
