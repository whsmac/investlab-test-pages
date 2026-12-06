// Browser-local join of an already authorized portfolio and public research.
import {TICKERS,validateResearchSummary} from './research-dashboard.mjs';
import {validateReturnResearch} from './return-research-schema.mjs';
const validDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export function buildPortfolioResearch({allocation,holdings,summary,today,asOf=null}){
 const blank={rows:[],coverage:null,cashWeight:null,observedThrough:null,notificationsEnabled:false};
 if(asOf)return {...blank,status:'HISTORICAL'};
 if(!Array.isArray(holdings)||!holdings.length)return {...blank,status:'EMPTY'};
 if(!summary)return {...blank,status:'UNAVAILABLE'};
 validateResearchSummary(summary);if(!validDay(today))throw Error('invalid date');
 const age=(Date.parse(today)-Date.parse(summary.observedThrough))/86400000;
 const stale=age<0||age>7;
 const weights=new Map(allocation?.complete===true?allocation.rows.filter(x=>x.kind==='security').map(x=>[x.ticker,x.percentage]):[]);
 const cash=allocation?.complete===true&&allocation.total>0?(allocation.rows.find(x=>x.kind==='cash')?.percentage??0):null;
 let returns=null;
 try{if(summary.returnResearch)returns=validateReturnResearch(summary.returnResearch,summary.observedThrough);}catch{}
 const rows=holdings.map(h=>{
  const ticker=h.symbol,s=TICKERS.includes(ticker)?summary.series[ticker]:null;
  const aligned=s?.observedThrough===summary.observedThrough;
  const usable=!stale&&aligned;
  const v2=usable?s.v2:null,v3=usable?s.v3:null,distribution=usable?returns?.series[ticker]?.horizons?.['20']??null:null;
  return {ticker,weight:weights.get(ticker)??null,v2,v3,median:distribution?.median??null,p10:distribution?.p10??null,p90:distribution?.p90??null,status:!s?'UNSUPPORTED':stale?'STALE':!aligned?'UNALIGNED':v2===null&&v3===null?'INSUFFICIENT':'RESEARCH_ONLY'};
 }).sort((a,b)=>(b.weight??-1)-(a.weight??-1)||a.ticker.localeCompare(b.ticker));
 const count=rows.filter(r=>r.status==='RESEARCH_ONLY').length;
 const coverage=allocation?.complete===true&&allocation.total>0&&rows.every(r=>Number.isFinite(r.weight))?rows.filter(r=>r.status==='RESEARCH_ONLY').reduce((s,r)=>s+r.weight,0):null;
 return {...blank,status:stale?'STALE':'RESEARCH_ONLY',rows,count,coverage,cashWeight:cash,observedThrough:summary.observedThrough};
}
