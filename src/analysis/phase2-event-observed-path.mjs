// Use only the visible index series and its own declared source references.
import {splitEventRows} from './phase2-event-discovery.mjs';
const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
export function eventObservedPath(event,visible,observations,through){
 const ticker=event.key.split('|')[0];
 const refs=new Map(observations.filter(r=>r.ticker===ticker).map(r=>[r.date,r]));
 const rows=visible.filter(o=>o.date<=through&&o.date>='2000-01-01').map(o=>({date:o.date,close:o.value}));
 const groups=splitEventRows(rows);
 const describe=(r,base)=>{
  if(!r)return null;
  const ref=refs.get(r.date);
  const matches=ref?.close===r.close;
  return {date:r.date,close:r.close,calendarDays:days(event.date,r.date),
   changePct:base?100*(r.close/base.close-1):null,
   sourceRef:matches?ref.sourceRef:null,availableAt:matches?ref.availableAt:null,
   afterSnapshot:r.date>event.sourceAsOf};
 };
 const group=groups.find(g=>g.some(x=>x.date===event.date));
 const empty={anchor:null,prior:null,follow:[],causal:false,firstAvailableVerified:false};
 if(!group)return empty;
 const i=group.findIndex(x=>x.date===event.date),anchor=group[i];
 if(event.observed!==anchor.close)return empty;
 const prior=group[i-1];
 return {...empty,prior:describe(prior,null),anchor:describe(anchor,prior),
  follow:[1,3,5,10,20].map(step=>({step,point:describe(group[i+step],anchor)}))};
}
