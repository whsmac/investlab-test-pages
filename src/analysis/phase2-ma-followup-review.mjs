// Same-date price comparison, not a trading rule. Confirmation includes the
// crossing day. Follow-up returns always start at the chosen confirmation close.
import {EVENT_MAS,FOLLOW_WINDOWS,splitEventRows,followEvent} from './phase2-event-discovery.mjs';

export function reviewMAFollowup(rows,events,{from,to,periods,direction='both',confirmation=1,horizon=20}){
 if(![1,3,5].includes(confirmation)||!FOLLOW_WINDOWS.includes(horizon)||
    !Array.isArray(periods)||!periods.length||new Set(periods).size!==periods.length||
    !periods.every(p=>EVENT_MAS.includes(p))||!['up','down','both'].includes(direction)||
    !(from>='2000-01-01'&&from<=to))throw Error('이평 후속 비교 조건 오류');
 const dates=new Map();
 for(const group of splitEventRows(rows.filter(r=>r.date<=to))){
  group.forEach((r,i)=>dates.set(r.date,{group,i}));
 }
 const summaries=periods.map(period=>({period,candidates:0,unconfirmed:0,failed:0,missing:0,
  overlap:0,observed:0,up:0,down:0,flat:0,maOnly:0,priceOnly:0,both:0,neither:0,returns:[],drawdowns:[]}));
 const byPeriod=new Map(summaries.map(g=>[g.period,g])),through=new Map(),seen=new Set();
 let ticker;
 for(const e of [...events].sort((a,b)=>a.date.localeCompare(b.date))){
  if(e.date<from||e.date>to||!byPeriod.has(e.period)||(direction!=='both'&&direction!==e.direction))continue;
  ticker??=e.ticker;
  if(e.kind!=='daily-ma'||ticker!==e.ticker||!['up','down'].includes(e.direction)||seen.has(e.id))throw Error('이평 비교 사건 오류');
  seen.add(e.id);
  const g=byPeriod.get(e.period);g.candidates++;
  const hit=dates.get(e.date),c=e.confirm.find(x=>x.sessions===confirmation);
  if(!hit||!c||hit.group[hit.i].close!==e.close)throw Error('이평 기준 자료 불일치');
  const {group,i}=hit,k=i+confirmation-1;
  if(!group[k]||c.status==='not-observed'){g.unconfirmed++;continue;}
  if(c.date!==group[k].date||!['confirmed','failed'].includes(c.status))throw Error('이평 확인일 불일치');
  if(c.status==='failed'){g.failed++;continue;}
  if(k<5||!group[k+horizon]){g.missing++;continue;}
  // A shared closing boundary is allowed. No daily return is counted twice per period.
  if(group[k].date<through.get(e.period)){g.overlap++;continue;}
  const f=followEvent(group,k).find(v=>v.sessions===horizon);
  through.set(e.period,f.date);
  const actual=Math.sign(group[k+horizon].close-group[k].close);
  const trend=Math.sign(group[k].close-group[k-5].close);
  const maOK=actual===(e.direction==='up'?1:-1),priceOK=actual===trend;
  g[maOK?(priceOK?'both':'maOnly'):(priceOK?'priceOnly':'neither')]++;
  g[actual>0?'up':actual<0?'down':'flat']++;
  g.observed++;g.returns.push(f.returnPct);g.drawdowns.push(f.maxDrawdownPct);
 }
 const median=values=>{
  const a=values.sort((a,b)=>a-b),n=a.length;
  return n?(a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2:null;
 };
 return summaries.map(({returns,drawdowns,...g})=>({...g,confirmation,horizon,
  returnPct:median(returns),drawdownPct:median(drawdowns),
  differencePP:g.observed?100*(g.maOnly-g.priceOnly)/g.observed:null,
  modelEligible:false,calendarVerified:false}));
}
