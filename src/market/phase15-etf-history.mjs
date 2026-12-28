// Read-only ETF archive projection. No holdings acquisition, price fetching or storage.
// Input comes from a future rights-approved existing single canonical route, not the end-user.
import {ETF_IDS,etfHeatmap} from './phase15-analytics.mjs';
import {PERIODS} from './phase15-registry.mjs';
import {calendarStart,validDay} from './phase15-model.mjs';
const utc=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const text=s=>typeof s==='string'&&s.trim().length>0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const clone=x=>structuredClone(x);
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function validate(row,routes,knownAt){
 if(!(routes instanceof Map)||!ETF_IDS.includes(row?.etf)||!routes.get(row.etf)||row.route!==routes.get(row.etf)||!utc(knownAt)||!utc(row.collectedAt)||Date.parse(row.collectedAt)>Date.parse(knownAt)||!validDay(row.date)||row.date>row.collectedAt.slice(0,10)||!text(row.version)||!text(row.method)||row.estimated!==false||!['non-equity','unknown'].includes(row.residualKind))throw Error('ETF 원천 경로·구성 판본/기준일 확인 실패');
 // Same composition validator as today's heatmap, including offline-only exclusion.
 const check=etfHeatmap(row.etf,row,new Map(),'1d',{approved:true,asOf:row.date});
 if(!check.tiles.length)throw Error('ETF 구성비 확인 실패');
 return clone(row);
}
export function appendHoldingsEdition(log,row,{routes,knownAt}={}){
 const next=validate(row,routes,knownAt),prior=log.find(r=>r.etf===next.etf&&r.date===next.date&&r.version===next.version);
 if(prior){if(!same(prior,next))throw Error('ETF 동일 판본 충돌');return log.slice();}
 return [...log,next];
}
const hold=detail=>({status:'보류',detail,tiles:[],breadth:null,history:[]});
// This function never projects today's constituent list onto prior dates.
export function etfArchiveView(etf,log,priceSeries,period,{routes=new Map(),knownAt,priceAsOf=null,stale=new Set()}={}){
 if(!ETF_IDS.includes(etf)||!(routes instanceof Map)||!routes.get(etf)||!utc(knownAt)||!(priceSeries instanceof Map)||!Array.isArray(log)||!PERIODS.some(p=>p.id===period))return hold('검증된 구성종목·실제 비중 및 이용조건 확인 대기');
 const matching=log.filter(r=>r?.etf===etf);
 if(matching.some(r=>!utc(r.collectedAt)))return hold('구성판본 가용시각 확인 실패');
 let validated=[];
 try{for(const row of matching.filter(r=>Date.parse(r.collectedAt)<=Date.parse(knownAt)))validated=appendHoldingsEdition(validated,row,{routes,knownAt});}catch{return hold('구성판본·원천 확인 실패');}
 const latestByDate=new Map();
 for(const row of validated){
  const prior=latestByDate.get(row.date),delta=prior?Date.parse(row.collectedAt)-Date.parse(prior.collectedAt):1;
  if(prior&&delta===0&&!same(row,prior))return hold('ETF 동일 가용시각 판본 충돌');
  if(delta>0)latestByDate.set(row.date,row);
 }
 const dates=[...latestByDate.keys()].sort(),end=dates.at(-1);
 if(!end)return hold('보존된 구성자료 없음');
 const start=calendarStart(end,period),latest=latestByDate.get(end);
 // A current approved snapshot may explicitly pair different dates. Never use
 // that pair in the historical breadth calculation below. No inferred date.
 const priceDate=priceAsOf??end;
 if(!validDay(priceDate)||priceDate>knownAt.slice(0,10))return hold('가격 관측일 확인 실패');
 // No O(sessions × full price history) copies: one current view, then indexed pairs.
 const priceIndex=new Map();
 const seriesFor=ticker=>{
  if(priceIndex.has(ticker))return priceIndex.get(ticker);
  const rows=priceSeries.get(ticker)||[];
  const value=Array.isArray(rows)&&rows.every((r,i)=>validDay(r.date)&&Number.isFinite(r.close)&&r.close>0&&(!i||r.date>rows[i-1].date))?{rows,indices:new Map(rows.map((r,i)=>[r.date,i]))}:null;
  priceIndex.set(ticker,value);return value;
 };
 const truncated=new Map();
 for(const ticker of [etf,...latest.members.map(m=>m.ticker)]){
  const index=seriesFor(ticker);if(index)truncated.set(ticker,index.rows.filter(r=>r.date<=priceDate));
 }
 const pairs=(row,date)=>{
  const result=new Map();
  for(const ticker of [etf,...row.members.map(m=>m.ticker)]){
   const index=seriesFor(ticker),i=index?.indices.get(date);
   if(Number.isInteger(i)&&i>0)result.set(ticker,index.rows.slice(i-1,i+1));
  }
  return result;
 };
 const current=etfHeatmap(etf,latest,truncated,period,{approved:true,asOf:end,priceAsOf:priceDate,snapshot:true,stale});
 if(!current.tiles.length)return hold(current.detail);
 const history=dates.filter(d=>d>=start).map(date=>{
  const row=latestByDate.get(date),daily=etfHeatmap(etf,row,pairs(row,date),'1d',{approved:true,asOf:date});
  const b=daily.breadth,complete=!!(row.complete===true&&b?.total&&b.known===b.total&&(daily.unallocated<=1e-8||row.residualKind==='non-equity'));
  return {date,baseline:daily.baseline||null,source:row.source,sourceUrl:row.sourceUrl,version:row.version,collectedAt:row.collectedAt,
   known:b?.known??0,total:row.complete===false?row.totalMembers:(b?.total??row.members.length),up:b?.up??0,down:b?.down??0,flat:b?.flat??0,ratio:complete?b.up/b.total*100:null,
   status:complete?'일치 관측':row.complete===false?'상위 구성 일부만 보존':b?.known?'부분 가격/잔여 구성':'비교 가격 없음'};
 });
 return {...current,history,start,end,historyDefinition:'각 관측일 당시 보관 구성종목의 동일 직전 종가 대비 상승 종목 비율; 미확인 종목·잔여 주식이 있으면 비율 보류',collectionAt:latest.collectedAt};
}

