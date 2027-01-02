import {readFileSync} from 'node:fs';
import {validDay} from '../src/market/phase15-model.mjs';

// Require two reported closes, rejecting a disagreement even if two copies
// outvote a third. Never compare across a missing equity session.
export function earlyIndex(sessions,editions,boundary,source,original){
 const pairs=new Map();
 let used=0,previous,prior;
 for(const date of sessions){
  if(date>boundary.date)break;
  if(!validDay(date)||date<=prior)throw Error('지수 거래일 순서 확인');
  const values=editions.map(m=>m.get(date)).filter(x=>x!==undefined);
  if(values.some(v=>!Number.isFinite(v)||v<=0))throw Error('지수 종가 확인');
  const cents=values.map(v=>Math.round(v*100));
  const close=cents.length>=2&&new Set(cents).size===1?cents[0]:undefined;
  if(date===boundary.date&&close!==Math.round(boundary.value*100))throw Error('지수 연결일 대조 필요');
  if(close!==undefined){
   used++;
   if(previous!==undefined&&Date.parse(date)-Date.parse(prior)<=5*86400000)
    pairs.set(date,{previousDate:prior,date,source,estimated:false,fields:[close/100],signs:[Math.sign(close-previous)]});
  }
  prior=date;
  previous=close;
 }
 if(prior!==boundary.date)throw Error('연결일 누락');
 return {used,pairs:pairs.size,read:day=>day>boundary.date?original(day):pairs.get(day)};
}

export function extendIndices(dir,sessions,readers){
 const stats={};
 for(const [id,source] of [['nasdaq','IXIC'],['dow','DJI']]){
  const [date,raw]=readFileSync(dir+'/'+id+'-daily-236.csv','utf8').split(/\r?\n/,1)[0].split(',');
  const editions=[1,2,3].map(i=>{
   const data=new Map();
   for(const line of readFileSync(dir+'/index287/'+id+i+'.csv','utf8').trim().split(/\r?\n/)){
    const [day,price,...extra]=line.split(',');
    if(!validDay(day)||extra.length||data.has(day)||!(+price>0))throw Error('종가 판본 확인 '+day);
    data.set(day,+price);
   }
   return data;
  });
  const {read,...summary}=earlyIndex(sessions,editions,{date,value:+raw},source,readers.get(id));
  readers.set(id,read);
  stats[id]={...summary,from:sessions[0],through:date};
 }
 return stats;
}
