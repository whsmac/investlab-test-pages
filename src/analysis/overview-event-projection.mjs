// Retrospective candidates only; never place events on D+n scenario coordinates.
import {forecastEventContext} from './phase2-forecast-events.mjs';
export function projectOverviewEvents(path,{packets=[],asOf=null,kind='all',show=true}={},sample=false){
 if(sample||!packets.length||!asOf||!path?.historyCount)return {events:[],markers:[],total:0,connected:false};
 const observed=path.rows.filter(r=>r.phase==='observed').map(r=>({date:r.date,value:r.observed}));
 if(!observed.length)return {events:[],markers:[],total:0,connected:false};
 const r=forecastEventContext(packets,{observed,series:[]},{ticker:path.ticker,from:observed[0].date,to:observed.at(-1).date,asOf,kind});
 const eligible=r.events.filter(e=>e.confirmationDate<=path.asOf).map((e,i)=>({...e,number:i+1})),events=eligible.slice(0,100);
 return {events,markers:show?events.filter(e=>e.observed!==null):[],total:eligible.length,connected:true};
}
