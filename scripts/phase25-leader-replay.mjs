import {nextIndexSession} from '../src/phase25/index-sessions.mjs';
// Rank each horizon using closed outcomes only, before scoring the next window.
import {pathToFileURL} from 'node:url';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {verifyHorizons} from './phase25-horizons.mjs';
import {periodScore} from './phase25-period-score.mjs';
import {horizons,forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const round=x=>Number(x.toFixed(3));
const mean=(rows,key)=>rows.reduce((sum,v)=>sum+v[key],0)/rows.length;

export function priorRanking(series,h,start,origin){
 const ranked=[];
 for(const row of series){
  if(row.horizon!==h)continue;
  const samples=row.samples.filter(s=>s.asOf>=start&&s.date<=origin);
  const current=row.ready;
  if(!samples.length||!current)continue;
  if(samples.length>720/h||samples.some((s,i)=>s.asOf>=s.date||i&&samples[i-1].date>s.asOf))
   throw Error('선행 표본 중복');
  const stats={samples,ready:true,hits:samples.filter(s=>s.correct).length,
   mape:mean(samples,'error'),holdMape:mean(samples,'holdError')};
  ranked.push({id:row.id,points:round(periodScore(stats,h)),n:samples.length});
 }
 return ranked.sort((a,b)=>b.points-a.points);
}
export function priorLeader(...args){
 const ranked=priorRanking(...args);
 const best=ranked[0]?.points;
 return ranked.filter(v=>v.points===best);
}

export function replay(rows,items,symbol,rolling=false){
 if(rows.length<1201)throw Error('이력 부족');
 for(let i=rows.length-1201;i<rows.length-1;i++){
  if(nextIndexSession(rows[i].date)!==rows[i+1].date)throw Error('거래일 공백 '+rows[i].date);
 }
 const series=verifyHorizons(rows,items,rolling,symbol,1200);
 return (rolling?[120,240]:horizons).map(h=>{
  const samples=[],usage={},wins={};
  let ties=0,held=0;
  for(let i=rows.length-481;i+h<rows.length;i+=rolling?20:h){
   const origin=rows[i].date;
   // For shifted starts the ranking window still consists of disjoint horizons.
   const grid=new Set();
   for(let j=i-720;j<=i;j+=h)grid.add(rows[j].date);
   const prior=series.filter(v=>v.horizon===h).map(v=>({id:v.id,horizon:h,
    samples:v.samples.filter(s=>grid.has(s.asOf)&&s.date<=origin)}));
   const history=rows.slice(0,i+1);
   const inputs=new Map([...items].map(([id,item])=>[id,{...item,rows:(item.rows??[]).filter(r=>r.date<=origin)}]));
   for(const v of prior)v.ready=forecast(history,v.id,inputs,false,h).estimates.length===h;
   const leaders=priorLeader(prior,h,rows[i-720].date,origin);
   if(!leaders.length){held++;continue;}
   if(leaders.length>1){ties++;continue;}
   const {id}=leaders[0];
   const s=series.find(v=>v.id===id&&v.horizon===h).samples.find(v=>v.asOf===origin);
   if(s.date!==rows[i+h].date||!s.direct.length||new Set(s.direct).size!==s.direct.length||
      s.direct.some(key=>!trackerDefinitions.some(d=>d.id===key)))throw Error('입력 또는 만기 확인');
   wins[id]=(wins[id]??0)+1;
   for(const key of s.direct)usage[key]=(usage[key]??0)+1;
   samples.push(s);
  }
  return {h,n:samples.length,held,ties,wins,usage,up:samples.filter(s=>s.actual>s.base).length,hits:samples.filter(s=>s.correct).length,
   losses:samples.filter(s=>Math.abs(s.predicted-s.actual)>Math.abs(s.base-s.actual)).length,
   error:samples.length?round(mean(samples,'error')):null,hold:samples.length?round(mean(samples,'holdError')):null};
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {indices,items}=await publishedSnapshot(process.argv[2],new Date(),new Map());
 const rows=indices.get('NDX');
 const report={rolling:{},from:rows.at(-481).date,asOf:rows.at(-1).date};
 for(const id of ['NDX','SPX']){
  const history=indices.get(id);
  if(history.at(-481).date!==report.from||history.at(-1).date!==report.asOf)throw Error('평가일 불일치');
  report[id]=replay(history,items,id);
  report.rolling[id]=replay(history,items,id,true);
 }
 console.log('export const leaderReplay='+JSON.stringify(report,null,1)+';');
}
