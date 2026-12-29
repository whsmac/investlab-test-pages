import {validDay} from '../market/phase15-model.mjs';

// Use the same buffered sample as the forecast. Absolute moves measure
// exposure even when the subsequent close cannot confirm a direction.
const median=values=>{
 const sorted=[...values].sort((a,b)=>a-b);
 return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
};
const move=d=>[Math.abs(d.change),Math.abs(d.peerChange),Math.abs(d.yield.bp)];
const center=days=>[0,1,2].map(i=>median(days.map(d=>move(d)[i])));
export function releaseRisk(sample,asOf,close){
 if(!sample||!validDay(asOf)||!Number.isFinite(close)||close<=0)return null;
 const {sessions,other,buffer,omitted}=sample;
 if(omitted||![sessions,other,buffer].every(Array.isArray)||sessions.length<4||other.length<10)return null;
 const all=[...sessions,...other,...buffer];
 if(new Set(all.map(d=>d.date)).size!==all.length||all.some(d=>!validDay(d.date)||d.date>asOf))return null;
 const dates=new Set(sessions.map(d=>d.date));
 if(other.some(d=>dates.has(d.previous)||d.events?.length)||
    [...sessions,...other].some(d=>![d.change,d.peerChange,d.yield?.bp].every(Number.isFinite)))return null;
 const families=new Map(),ids=new Set();
 for(const day of sessions){
  if(!day.events?.length)return null;
  for(const e of day.events){
   if(!e.ids?.length||!validDay(e.date)||e.date>day.date||!e.source||!e.url||(!e.period&&!(e.period===null&&e.ids.length===1&&e.ids[0]==='m2')))return null;
   const key=[...e.ids].sort().join('|');
   const set=families.get(key)??new Set();
   e.ids.forEach(id=>ids.add(id));
   set.add(day.date);families.set(key,set);
  }
 }
 const control=center(other),event=center(sessions);
 // Exclude the entire session on a collision, never add it to controls.
 const excluded=[];
 for(const [key,days] of families){
  const rest=sessions.filter(d=>!days.has(d.date));
  if(rest.length<3)continue;
  excluded.push({ids:key.split('|'),dates:[...days],median:center(rest)[0]});
 }
 const gap=event[0]-control[0];
 const stable=excluded.length===families.size&&!!gap&&excluded.every(r=>Math.sign(r.median-control[0])===Math.sign(gap));
 const observations=sessions.map(d=>({date:d.date,events:d.events,absolute:move(d),
  joint:move(d).every((v,i)=>v>control[i])}));
 return {asOf,ids:[...ids],observations,controls:other.map(d=>d.date),event,control,
  joint:observations.filter(r=>r.joint).length,points:close*event[0]/100,excluded,stable};
}

export function riskText(r){
 return [
  r.asOf+' 기준 · Yahoo Finance 보고 종가로 계산 · '+r.ids.length+'개 지표 발표 대응 '+r.observations.length+'일과 비교 '+r.controls.length+'일 · 동시 발표는 하루로 계산하고 발표 직후 거래일은 비교군에서 제외합니다.',
  '하루 절대 등락률 중앙값 '+r.event[0].toFixed(3)+'% · 비교일 '+r.control[0].toFixed(3)+'% · 기준 종가 환산 '+r.points.toFixed(2)+'포인트 추정',
  '두 지수와 미국 10년물의 절대 변동이 각 비교 중앙값을 모두 넘은 날 '+r.joint+'일 · 발표 묶음별 제외 시 '+(r.stable?'차이 방향 유지':'차이 방향 미확정'),
  '지표 원값과 예상치는 사용하지 않습니다. 과거 변동 규모의 비교이며 발표 효과나 향후 손실 한도를 뜻하지 않습니다.'
 ];
}

export function riskPeriod(e){
 return (e.period?e.period+(e.ids.includes('fed_target_range')?' 효력':' 기준'):'관측기간 미확인')+
  ' · 발표 '+e.date+(e.afterClose?' (장 마감 후)':'');
}

// One-day replay, no compounding, trading or account reads. Only accept
// validated portfolioRowsFor data with consecutive, unsplit price pairs.
export function fundReplay(risk,sample,prices,ticker){
 if(!risk||!prices?.length||prices.at(-1).date!==risk.asOf||!['TQQQ','QLD'].includes(ticker))return null;
 const multiple=ticker==='TQQQ'?3:2;
 const byDate=new Map(prices.map((r,i)=>[r.date,i]));
 if(byDate.size!==prices.length)return null;
 function group(days){
  const rows=[];
  for(const d of days){
   const i=byDate.get(d.date);
   if(!i||prices[i-1].date!==d.previous)return null;
   const a=prices[i-1],b=prices[i];
   if([a,b].some(r=>r.splitFactor!==1||!Number.isFinite(r.close)||r.close<=0))return null;
   const change=100*(b.close/a.close-1),simple=multiple*d.change;
   if(!Number.isFinite(change)||!Number.isFinite(simple))return null;
   rows.push({date:b.date,change,simple});
  }
  const worst=rows.reduce((a,b)=>a.change<b.change?a:b);
  return {count:rows.length,worst,median:median(rows.map(r=>Math.abs(r.change))),
   deviation:median(rows.map(r=>Math.abs(r.change-r.simple)))};
 }
 const event=group(sample.sessions),control=group(sample.other);
 if(!event||!control)return null;
 return {ticker,asOf:risk.asOf,multiple,event,control};
}

export function replayText({asOf,ticker,multiple,event,control}){
 return [
  asOf+' 기준 · Yahoo Finance 보고 종가로 계산 · '+ticker+' 하루 등락률과 NDX 일간 등락률의 '+multiple+'배 단순 추정 비교',
  ...[event,control].map((g,i)=>(i?'비교일 ':'발표 대응일 ')+g.count+'일 · 절대 등락률 중앙값 '+g.median.toFixed(2)+'% · 단순 추정과의 절대 차이 중앙값 '+g.deviation.toFixed(3)+'%p · 최저 등락률 '+g.worst.date+' 실제 '+g.worst.change.toFixed(2)+'% / 추정 '+g.worst.simple.toFixed(2)+'%'),
  '배당과 환율을 제외한 과거 하루 단위 비교입니다. 매매 조건과 주문에는 반영하지 않습니다.'
 ];
}

// Local what-if only. The quoted ETF return already includes fund expenses.
export function holdingStress(replay,quote,shares,cash){
 if(!replay||quote?.date!==replay.asOf||![shares,cash,quote.close].every(v=>Number.isFinite(v)&&v>=0)||!quote.close)return null;
 const invested=quote.close*shares,total=invested+cash;
 if(!Number.isFinite(total)||!total)return null;
 return [replay.event,replay.control].map(({worst})=>{
  const usd=invested?invested*(worst.change/100):0;
  return {date:worst.date,usd,pct:usd/total*100};
 });
}
