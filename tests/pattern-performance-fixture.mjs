import {makePatternArchive,freezePatternSnapshot,appendPatternEpisodeHistory} from '../src/analysis/phase2-pattern-tracking.mjs';
export const day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
export function sampleArchive({start=0,n=3,median=2,actual=3,steps=5,ticker='NDX',saved=5}={}){
 const config={ticker,priceBasis:'index_close',window:3,horizon:5,caseCount:3,method:'price',maProfile:'requested',lookback:40,threshold:10,distanceLimit:8,source:'Yahoo Finance unofficial chart endpoint'};
 const matches=Array.from({length:n},(_,i)=>({rank:i+1,start:day(-40+i*10),end:day(-38+i*10),outcomeEnd:day(-33+i*10),
  distancePct:2,forwardReturnPct:median,worstFromStartPct:Math.min(0,median),maxDrawdownPct:Math.min(0,median),historyPathPct:[0,0,0],futurePathPct:Array(5).fill(median)}));
 const future=Array.from({length:6},(_,i)=>({median:i?median:0,p10:i?median:0,p90:i?median:0}));
 const b=freezePatternSnapshot({status:n<3?'INSUFFICIENT_MATCHES':'RESEARCH_ONLY',queryStart:day(start-2),queryEnd:day(start),window:3,horizon:5,displayCount:3,method:'price',priceBasis:'index_close',maxDistancePct:8,crashThresholdPct:10,queryPathPct:[0,0,0],periods:[],volumeUsed:false,weights:{price:1,gap:0,slope:0,order:0,volume:0},matches,statistics:n>=3?{medianPathPct:Array(5).fill(median)}:null,future},config);
 const prices=Array.from({length:3+steps},(_,i)=>({date:day(start+i-2),close:i<3?100:100+actual}));
 const history=n<3||!steps?[]:appendPatternEpisodeHistory(b,[],prices,{ticker,source:config.source,priceBasis:config.priceBasis,asOf:day(start+saved)});
 return makePatternArchive(b,[],[],history);
}
