import {consecutiveIndexCloses} from './index-sessions.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Date-only publications become eligible at the next observed session.
export function fixedTargets(targets,history,symbol,h){
 const origins=new Map();
 for(const t of targets){
  if(t.index!==symbol||t.precision==='year-end'||!validDay(t.target)||!validDay(t.published)||
     !validDay(t.date)||t.date>t.published||!t.source||!Number.isFinite(t.level)||t.level<=0)continue;
  const i=history.findIndex(r=>r.date>t.published);
  if(i<=0||history[i+h]?.date!==t.target||!history.slice(i,i+h+1).every((r,j)=>consecutiveIndexCloses(history[i+j-1],r,7)))continue;
  if(!origins.has(i))origins.set(i,new Map());
  const quotes=origins.get(i);
  if(!quotes.has(t.source))quotes.set(t.source,t.level);
  else if(quotes.get(t.source)!==t.level)quotes.set(t.source,null);
 }
 const samples=[];
 for(const [i,quotes] of origins){
  const levels=[...quotes.values()].filter(Number.isFinite).sort((a,b)=>a-b);
  if(!levels.length)continue;
  const n=levels.length,estimate=(levels[Math.floor(n/2)]+levels[Math.floor((n-1)/2)])/2;
  const base=history[i].close,end=history[i+h].close;
  samples.push({date:history[i].date,target:history[i+h].date,estimate,end,
   correct:Math.sign(estimate-base)===Math.sign(end-base),error:100*Math.abs(estimate/end-1),hold:100*Math.abs(base/end-1)});
 }
 return samples;
}
