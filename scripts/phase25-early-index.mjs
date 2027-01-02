import {readFileSync} from 'node:fs';
import {validDay} from '../src/market/phase15-model.mjs';

// Require two reported closes, rejecting a disagreement even if two copies
// outvote a third. Never compare across a missing equity session.
export function earlyIndex(sessions,editions,boundary,source,original,scale=100){
 const pairs=new Map();
 let used=0,previous,prior;
 for(const date of sessions){
  if(date>boundary.date)break;
  if(!validDay(date)||date<=prior)throw Error('지수 거래일 순서 확인');
  const values=editions.map(m=>m.get(date)).filter(x=>x!==undefined);
  if(values.some(v=>!Number.isFinite(v)||v<=0))throw Error('지수 종가 확인');
  const ticks=values.map(v=>Math.round(v*scale));
  const close=ticks.length>=2&&new Set(ticks).size===1?ticks[0]:undefined;
  if(date===boundary.date&&close!==Math.round(boundary.value*scale))throw Error('지수 연결일 대조 필요');
  if(close!==undefined){
   used++;
   if(previous!==undefined&&Date.parse(date)-Date.parse(prior)<=5*86400000)
    pairs.set(date,{previousDate:prior,date,source,estimated:false,fields:[close/scale],signs:[Math.sign(close-previous)]});
  }
  prior=date;
  previous=close;
 }
 if(prior!==boundary.date)throw Error('연결일 누락');
 return {used,pairs:pairs.size,read:day=>day>boundary.date?original(day):pairs.get(day)};
}

export function extendIndices(dir,sessions,readers){
 const stats={};
 for(const [id,source] of [['nasdaq','IXIC'],['dow','DJI'],['us10y','TNX']]){
  const rate=id==='us10y';
  const [date,raw]=readFileSync(dir+'/'+id+(rate?'-early.csv':'-daily-236.csv'),'utf8').split(/\r?\n/,1)[0].split(',');
  const editions=(rate?['c','d','e']:[1,2,3]).map(i=>{
   const data=new Map();
   for(const line of readFileSync(dir+(rate?'/tnx288/':'/index287/'+id)+i+'.csv','utf8').trim().split(/\r?\n/)){
    const [day,price,...extra]=line.split(',');
    if(!validDay(day)||extra.length||data.has(day)||!(+price>0))throw Error('종가 판본 확인 '+day);
    data.set(day,+price);
   }
   return data;
  });
  const {read,...summary}=earlyIndex(sessions,editions,{date,value:+raw},source,readers.get(id),rate?1000:100);
  if(rate&&editions.some(m=>m.size!==summary.used||[...m.keys()].some(d=>!editions[0].has(d))))throw Error('TNX 세 판본 공통 일자·정밀도 확인');
  readers.set(id,read);
  stats[id]={...summary,from:sessions[0],through:date};
 }
 const oil=oilArchive(dir),last=oil.at(-1);
 const [date,raw]=readFileSync(dir+'/wti-early.csv','utf8').split(/\r?\n/,1)[0].split(',');
 if(date!==last.date||Math.round(+raw*100)!==Math.round(last.value*100))throw Error('WTI 연결일 확인');
 const quotes=new Map(oil.map(r=>[r.date,r.value]));
 // oilArchive already reconciled the editions. Use adjacent equity sessions only.
 const previous=readers.get('wti'),pairs=new Map();
 for(let i=1;i<sessions.length&&sessions[i]<=date;i++){
  const a=sessions[i-1],b=sessions[i];
  if(!quotes.has(a)||!quotes.has(b)||Date.parse(b)-Date.parse(a)>5*86400000)continue;
  pairs.set(b,{previousDate:a,date:b,source:'CL=F',estimated:false,fields:[quotes.get(b)],signs:[Math.sign(quotes.get(b)-quotes.get(a))]});
 }
 readers.set('wti',day=>day>date?previous(day):pairs.get(day));
 stats.wti={from:oil[0].date,through:date,used:oil.length,pairs:pairs.size};
 return stats;
}

// Require both unadjusted CL=F closes. Adjusted closes only corroborate them.
export function oilArchive(dir){
 const editions=['b','c','a'].map(k=>readFileSync(dir+'/wti289/'+k+'.csv','utf8').trim().split(/\r?\n/).map(line=>line.split(',')));
 if(!editions[0].length||editions.some(rows=>rows.length!==editions[0].length))throw Error('WTI 판본 길이 확인');
 return editions[0].map(([date,raw],i)=>{
  if(!validDay(date)||date<=editions[0][i-1]?.[0]||editions.some(rows=>{
   const [day,value,...extra]=rows[i];
   return day!==date||extra.length||!Number.isFinite(+value)||+value<=0||Math.round(value*100)!==Math.round(raw*100);
  }))throw Error('WTI 거래일·종가 확인 '+date);
  return {date,value:+raw};
 });
}
