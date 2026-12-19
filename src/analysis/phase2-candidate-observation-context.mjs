// Retrospective local input context for a matched declared reference only.
// Reuse the existing event engine's contiguous-input and follow-up semantics.
import {RESEARCH_START,splitEventRows,followEvent} from './phase2-event-discovery.mjs';
import {classifyEventFollowup} from './phase2-event-notebook.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
const finite=x=>Number.isFinite(x)?x:null;
export function createCandidateObservationLookup(rows,cutoff){
 if(!Array.isArray(rows)||!day(cutoff)||cutoff<RESEARCH_START||rows.some(r=>!day(r?.date)))return ()=>null;
 let groups;try{groups=splitEventRows(rows.filter(r=>r?.date>=RESEARCH_START&&r.date<=cutoff));}catch{return ()=>null;}
 const loc=new Map(),cache=new Map();for(const group of groups)group.forEach((o,index)=>loc.set(o.date,{group,index}));
 return date=>{
  if(!day(date)||date>cutoff)return null;if(cache.has(date))return cache.get(date);
  const x=loc.get(date);if(!x)return null;
  const {group,index}=x,current=group[index],prior=group[index-1]??null;
  const follow=followEvent(group,index).map(f=>f.status==='observed'&&(!Number.isFinite(f.returnPct)||!Number.isFinite(f.maxDrawdownPct))?{...f,returnPct:null,maxDrawdownPct:null,status:'numeric-unavailable'}:f);
  const result={date,cutoff,close:current.close,priorDate:prior?.date??null,priorClose:prior?.close??null,changePct:prior?finite(100*(current.close/prior.close-1)):null,
   follow,pathByWindow:Object.fromEntries(follow.map(f=>[f.sessions,classifyEventFollowup(group,index,f)])),
   availableThrough:group.at(-1).date,calendarVerified:false,sourceVerified:false,causalImpactVerified:false,modelEligible:false};
  cache.set(date,result);return result;
 };
}
