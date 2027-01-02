import {flowPairs,priorFlowDirection} from './phase25-flow-pairs.mjs';
import {nqDirections} from './phase25-nq-history.mjs';
import {finraRows} from './phase25-finra-history.mjs';
// Private, retrospective only. No quote arrays or simulated issues in app storage.
import {readFileSync} from 'node:fs';
import {hostedIndexReference,PUBLIC_BTC_ROWS,PUBLIC_BTC_SOURCE} from '../src/market/phase15-index-public-history.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {trackerAges,minimumComparisons,scoreDirections,weightedMedian} from '../src/phase25/tracker-model.mjs';
import {forecast,agreement,minimumCases} from '../src/analysis/phase25-market-forecast.mjs';

export function prepend(past,recent,key){
 const boundary=recent[0].date;
 const old=new Map(past.map(v=>[v.date,v.value]));
 const shared=recent.filter(v=>old.has(v.date));
 if(!shared.length||shared[0].date!==boundary||shared.some(v=>Math.abs(old.get(v.date)-v.value)>.00001))
  throw Error(key+' 연결일 보고값 확인');
 const joined=past.filter(r=>r.date<boundary).concat(recent);
 if(joined.some((r,i)=>!validDay(r.date)||!Number.isFinite(r.value)||i&&r.date<=joined[i-1].date))throw Error(key+' 날짜·단위 확인');
 return joined;
}

export function pairReader(rows,source){
 const pairs=new Map();
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i];
  if(b.breakBefore||a.estimated||b.estimated||a.value<=0||b.value<=0||
     Date.parse(b.date)-Date.parse(a.date)>5*86400000)continue;
  pairs.set(b.date,{previousDate:a.date,date:b.date,source,estimated:false,fields:[b.value],signs:[Math.sign(b.value-a.value)]});
 }
 return d=>pairs.get(d);
}

export function indexPairs(rows,source,reference){
 const checks=new Map(reference.map(v=>[v.date,v.value]));
 const checked=rows.map((r,i)=>{
  if(r.value<=0||i&&r.date<=rows[i-1].date)throw Error(source+' 종가 순서 확인');
  return {...r,conflict:checks.has(r.date)&&checks.get(r.date)!==r.value};
 });
 if(!checks.has(checked.at(-1)?.date)||checked.at(-1).conflict)throw Error(source+' 최근 종가 대조 필요');
 return pairReader(checked.map((r,i)=>({...r,breakBefore:r.conflict||checked[i-1]?.conflict})),source);
}

// SOFR is published on the following business day. Use the preceding
// effective date only when the next rates session is present, never its value.
export function laggedRatePairs(rows,source){
 const read=pairReader(rows,source);
 const prior=new Map(rows.slice(1).map((r,i)=>[r.date,rows[i].date]));
 return day=>{
  const date=prior.get(day);
  return date&&Date.parse(day)-Date.parse(date)<=5*86400000?read(date):undefined;
 };
}

export function historicalReaders(dir,items,earlier){
 function read(file){
  return readFileSync(dir+'/'+file+'.csv','utf8').trim().split(/\r?\n/).map(line=>{
   const [date,v,...rest]=line.split(',');
   if(rest.length||!validDay(date)||!v?.trim()||!Number.isFinite(+v))throw Error(file+' 관측값 확인');
   return {date,value:+v};
  });
 }
 const readers=new Map();
 const debt=monthlyPairs(finraRows(dir),'FINRA Margin Statistics');
 readers.set('margin_debt',day=>{
  const pair=debt(day);
  if(pair)return {...pair,published:undefined}; // lag assumption, not a FINRA release date
 });
 readers.set('us2y',pairReader(read('us2y-joined-237'),'FRED DGS2'));
 readers.set('sofr',laggedRatePairs(read('sofr-joined-237'),'NY Fed SOFR via FRED'));
 for(const [key,source] of Object.entries({us10y:'TNX',wti:'CL=F',usdkrw:'Federal Reserve H.10 DEXKOUS',hy_spread:'ICE BofA OAS via FRED'})){
  const recent=key==='hy_spread'?read('hy-joined-reported'):items.get(key).rows.filter(v=>key!=='usdkrw'||v.source===source);
  const old=read(key+'-before');
  const joined=prepend(prepend(read(key+'-early'),old,key),recent,key);
  readers.set(key,pairReader(joined,source));
 }
 for(const [symbol,key] of [['NDX','nasdaq100'],['SPX','sp500']]){
  const past=[...earlier[symbol]].map(([date,value])=>({date,value}));
  readers.set(key,pairReader(prepend(past,items.get(key).rows,key),symbol));
 }
 // VIX can be quoted on exchange holidays. Never bridge a missing equity session.
 const sessions=[...new Set([...earlier.NDX.keys(),...items.get('nasdaq100').rows.map(r=>r.date)])].sort();
 const mirror=name=>readFileSync(dir+'/btc-'+name+'-mirror.csv','utf8');
 const {quotes}=flowPairs(mirror('farside'),mirror('bitbo'),sessions.at(-1));
 readers.set('btc_etf',priorFlowDirection(quotes,sessions));
 const nq=name=>readFileSync(dir+'/nq-247/'+name+'.csv','utf8');
 readers.set('nasdaq100_futures',nqDirections(nq('market-data'),nq('free-ai'),sessions,nq('openbb')));
 const previous=new Map(sessions.map((day,i)=>[day,sessions[i-1]]));
 const vix=read('vix-daily-reported').filter(r=>previous.has(r.date));
 readers.set('vix',pairReader(vix.map((r,i)=>({...r,breakBefore:previous.get(r.date)!==vix[i-1]?.date})),'Cboe VIX'));
 for(const [id,name] of Object.entries({sox:'SOX',nasdaq:'IXIC',dow:'DJI'})){
  const recent=read(id+'-daily-236');
  const rows=id==='sox'?prepend(read('sox-1990'),recent,id):recent;
  readers.set(id,indexPairs(rows,name,hostedIndexReference(id,'3y').points));
 }
 for(const id of ['pce_headline','pce_core','m2','ppi_headline','ppi_core']){
  const rows=readFileSync(dir+'/'+id+(id.startsWith('ppi_')?'-245.csv':'-244.csv'),'utf8').trimEnd().split(/\r?\n/).map(line=>line.split(','));
  readers.set(id,monthlyPairs(rows,{ppi_headline:'BLS WPUFD4',ppi_core:'BLS WPUFD49104 대안',m2:'H.6 M2SL',pce_headline:'BEA PCEPI',pce_core:'BEA PCEPILFE'}[id]));
 }
 for(const id of ['cpi_headline','cpi_core']){
  const rows=readFileSync(dir+'/'+id+'-243.csv','utf8').trimEnd().split(/\r?\n/).map(line=>line.split(','));
  readers.set(id,inflationPairs(rows,'BLS / FRED '+(id==='cpi_core'?'CPILFENS':'CPIAUCNS')));
 }
 readers.set('fed_target_range',policyPairs(readFileSync(dir+'/policy-242.csv','utf8').trim().split(/\r?\n/).map(line=>line.split(','))));
 readers.set('fear_greed',sentimentPairs(read('sentiment-241')));
 readers.set('btc',utcClosePairs(read('PriceUSD-240'),PUBLIC_BTC_ROWS));
 for(const id of ['fed_assets','bank_reserves','tga','fed_treasuries']){
  const rows=readFileSync(dir+'/'+id+'-weekly.csv','utf8').trim().split(/\r?\n/).map(line=>{
   const [date,published,v,...rest]=line.split(',');
   if(!v?.trim()||rest.length)throw Error(id+' 주간 보관값 확인');
   return {date,published,value:+v};
  });
  readers.set(id,weeklyPairs(rows));
 }
 return readers;
}

export function replayConsensus(history,h,readers,explain=false){
 const {actual,cases}=forecast(history,'consensus',new Map(),true,h);
 const base=history.at(-1);
 if(cases.some(c=>c.outcomeEnd>=actual[0].date||c.futurePathPct.length!==h))throw Error('비교기간 중복');
 const {groups,used,weights,caseMasks}=scoreDirections(new Map(),cases,base.date,true,readers);
 const ready=cases.length>=minimumCases[h]&&groups>=2&&used.length>=2;
 const outcomes=cases.map(c=>c.futurePathPct.at(-1));
 const predicted=ready?base.close*(1+weightedMedian(outcomes,weights)*agreement(outcomes,weights)/100):null;
 const held=[];
 if(explain)for(const [id,read] of readers){
  if(used.some(r=>r.id===id))continue;
  const pair=read(base.date);
  const comparable=pair?cases.filter(c=>{
   const prior=read(c.end);
   return prior&&prior.source===pair.source&&prior.estimated===pair.estimated;
  }).length:0;
  held.push({id,comparable,source:pair?.source,estimated:pair?.estimated,published:pair?.published,previousDate:pair?.previousDate,date:pair?.date,
   reason:!pair?(id.startsWith('cpi_')&&base.date==='2026-12-29'?'2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가':'기준일 관측 쌍 없음'):'비교 이력 부족'});
 }
 const downWeight=ready?weights.reduce((sum,w,i)=>sum+(outcomes[i]<0?w:0),0)/weights.reduce((a,b)=>a+b,0):null;
 return {predicted,downWeight,...(explain?{held,caseMasks,windows:cases.map(c=>[c.start,c.end,c.outcomeEnd])}:{}),cases:cases.length,minimum:minimumComparisons(cases.length),groups,
  inputs:used.map(({id,comparable,date,previousDate,published,source,estimated})=>({id,comparable,date,previousDate,published,source,estimated}))};
}

// H.4.1 is released after the equity close. A conflicting or absent week
// breaks the pair. Never carry a signal past its next weekly release window.
export function weeklyPairs(rows){
 const pairs=new Map();
 for(const [i,{date,published,value}] of rows.entries()){
  const lag=(Date.parse(published)-Date.parse(date))/86400000;
  if(!validDay(date)||!validDay(published)||new Date(date).getUTCDay()!==3||
     !(lag>=1&&lag<=8)||!Number.isFinite(value)||value<0||
     i&&(rows[i-1].date>=date||rows[i-1].published>=published))throw Error('H.4.1 관측·발표 순서 확인');
  if(!i)continue;
  const prev=rows[i-1];
  if(Date.parse(date)-Date.parse(prev.date)!==7*86400000)continue;
  const next=rows[i+1];
  const end=next&&Date.parse(next.date)-Date.parse(date)===7*86400000?
   Math.min(Date.parse(date)+14*86400000,Date.parse(next.published)):Date.parse(date)+7*86400000;
  for(let t=Date.parse(published)+86400000;t<=end;t+=86400000){
   pairs.set(new Date(t).toISOString().slice(0,10),{date,previousDate:prev.date,published,
    source:'Federal Reserve Board H.4.1',estimated:false,fields:[value],signs:[Math.sign(value-prev.value)]});
  }
 }
 return day=>pairs.get(day);
}

// At the US close, only completed UTC dates are eligible. Preserve weekends.
// Conflicting original editions invalidate both changes touching that quote.
export function utcClosePairs(archive,retained){
 const quotes=new Map(),blocked=new Set();
 let shared=0;
 for(const series of [archive,retained]){
  let last='';
  for(const {date,value} of series){
   if(!validDay(date)||date<=last||!Number.isFinite(value)||value<=0)throw Error('PriceUSD 일별 보고값 확인');
   last=date;
   if(quotes.has(date)){
    shared++;
    if(quotes.get(date)!==value)blocked.add(date);
   }
   quotes.set(date,value);
  }
 }
 if(!shared||shared===blocked.size)throw Error('PriceUSD 공통 관측값 확인');
 return priorDailyPairs(quotes,blocked,PUBLIC_BTC_SOURCE);
}

export function sentimentPairs(rows){
 const quotes=new Map();
 for(const {date,value} of rows){
  if(!validDay(date)||quotes.has(date)||!Number.isInteger(value)||value<0||value>100)throw Error('Alternative.me 보고값 확인');
  quotes.set(date,value);
 }
 return priorDailyPairs(quotes,new Set(),'Alternative.me');
}

function priorDailyPairs(quotes,blocked,source){
 const offset=(day,n)=>new Date(Date.parse(day)-n*86400000).toISOString().slice(0,10);
 return day=>{
  const date=offset(day,1),previousDate=offset(day,2);
  if(!quotes.has(date)||!quotes.has(previousDate)||blocked.has(date)||blocked.has(previousDate))return;
  const value=quotes.get(date);
  return {date,previousDate,source,estimated:false,fields:[value],
   signs:[Math.sign(value-quotes.get(previousDate))]};
 };
}

// B201 verified both bounds through Dec 28. Never use the announcement
// before effectiveness, or treat a missing decision as a zero change.
export function policyPairs(rows){
 const changes=[];
 const age=trackerAges['비정기']*86400000;
 for(const [date,low,high,...extra] of rows){
  const last=changes.at(-1);
  if(!validDay(date)||!low?.trim()||!high?.trim()||extra.length||+low<0||+high-Number(low)!==.25||
     last&&(last.date>=date||last.fields[0]===+low))throw Error('목표범위 효력일·상하한 확인');
  changes.push({date,fields:[+low,+high]});
 }
 return day=>{
  if(day>'2026-12-29')return;
  const i=changes.findLastIndex(r=>r.date<day);
  if(i<1)return;
  const {date,fields}=changes[i],previous=changes[i-1];
  if(Date.parse(day)-Date.parse(date)>age||Date.parse(date)-Date.parse(previous.date)>age)return;
  return {date,previousDate:previous.date,fields,estimated:false,source:'Federal Reserve Board / FRED DFEDTARL · DFEDTARU',
   signs:fields.map((v,j)=>Math.sign(v-previous.fields[j]))};
 };
}

// Rates are derived from unadjusted monthly indices, never the levels.
// A publication with a missing denominator must end the previous signal.
export function inflationPairs(rows,source){
 const timeline=[];
 for(const [date,published,raw,...extra] of rows){
  const releaseMonth=new Date(date);
  releaseMonth.setUTCMonth(releaseMonth.getUTCMonth()+1);
  if(extra.length||!validDay(date)||!date.endsWith('-01')||!validDay(published)||
    releaseMonth.getTime()!==Date.parse(published.slice(0,7)+'-01')||
    timeline.at(-1)?.published>=published||raw==null||raw!==''&&(!raw.trim()||!Number.isFinite(+raw)))
   throw Error('CPI 관측월·발표일·상승률 확인');
  timeline.push({date,published,value:raw===''?null:+raw});
 }
 return day=>{
  const i=timeline.findLastIndex(r=>r.published<day);
  if(i<1)return;
  const a=timeline[i-1],b=timeline[i];
  if(a.value===null||b.value===null||a.published.slice(0,7)!==b.date.slice(0,7)||
     Date.parse(day)-Date.parse(b.date)>trackerAges['월간']*86400000)return;
  return {date:b.date,previousDate:a.date,published:b.published,source,estimated:false,
   fields:[b.value],signs:[Math.sign(b.value-a.value)]};
 };
}

// Month-end series can be issued together after a delay. A missing or
// disputed release invalidates both adjacent changes, even during a backlog.
export function monthlyPairs(rows,source){
 const timeline=[];
 for(const [date,published,raw,...extra] of rows){
  const next=new Date(Date.parse(date)+86400000);
  if(extra.length||!validDay(date)||next.getUTCDate()!==1||!validDay(published)||published<=date||
     timeline.at(-1)?.date>=date||timeline.at(-1)?.published>published||
     raw==null||raw!==''&&(!raw.trim()||!Number.isFinite(+raw)))throw Error('월말 관측·발표 순서 확인');
  timeline.push({date,published,value:raw===''?null:+raw});
 }
 return day=>{
  const i=timeline.findLastIndex(r=>r.published<day);
  if(i<1)return;
  const a=timeline[i-1],b=timeline[i];
  if(a.value===null||b.value===null||Date.parse(b.date)-Date.parse(a.date)>31*86400000||
     Date.parse(day)-Date.parse(b.date)>trackerAges['월간']*86400000)return;
  return {date:b.date,previousDate:a.date,published:b.published,source,estimated:false,
   fields:[b.value],signs:[Math.sign(b.value-a.value)]};
 };
}

// A release-to-release change, not a revised monthly series. Only used in
// the fixed-window archive diagnostic. Never fill the tail with later editions.
export function releaseMoney(csv){
 const [header,...data]=csv.trim().split(/\r?\n/);
 if(header!=='date,realtime_start,value,alignment_date')throw Error('M2SL 발표판 열 확인');
 const rows=data.map(line=>{
  const [month,published,value,aligned,...extra]=line.split(',');
  if(extra.length||!validDay(month)||!month.endsWith('-01')||!validDay(published)||published!==aligned||
    !(Number.isFinite(+value)&&+value>0))throw Error('M2SL 발표판 날짜·값 확인');
  const end=new Date(month);
  end.setUTCMonth(end.getUTCMonth()+1,0);
  return [end.toISOString().slice(0,10),published,value];
 });
 return monthlyPairs(rows,'Federal Reserve H.6 M2SL · ALFRED realtime_start 재게시');
}

// Only restore the sign when both reported editions independently agree.
// Do not use a restated level or carry a direction beyond the next Wednesday.
export function agreedAssets(original,rows){
 const extra=new Map();
 for(const [previousDate,date,published,sign] of rows){
  const end=Date.parse(date)+7*86400000;
  if(![previousDate,date,published].every(validDay)||Date.parse(date)-Date.parse(previousDate)!==7*86400000||
    new Date(date).getUTCDay()!==3||published<=date||Date.parse(published)>=end||![-1,0,1].includes(sign))
    throw Error('WALCL 보고판 대조 확인');
  for(let t=Date.parse(published)+86400000;t<=end;t+=86400000){
   const key=new Date(t).toISOString().slice(0,10);
   if(extra.has(key))throw Error('WALCL 중복 발표');
   extra.set(key,{previousDate,date,published,signs:[sign],source:'Federal Reserve Board H.4.1',estimated:false});
  }
 }
 return day=>original(day)??extra.get(day);
}
