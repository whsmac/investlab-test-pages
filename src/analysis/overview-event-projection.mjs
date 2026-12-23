// Retrospective candidates only; never place events on D+n scenario coordinates.
import {forecastEventContext,eventDisplayWindow} from './phase2-forecast-events.mjs';
export function projectOverviewEvents(path,{packets=[],asOf=null,kind='all',show=true,eventStart=''}={},sample=false){
 if(sample||!packets.length||!asOf||!path?.historyCount)return {events:[],markers:[],total:0,connected:false};
 const observed=path.rows.filter(r=>r.phase==='observed').map(r=>({date:r.date,value:r.observed}));
 if(!observed.length)return {events:[],markers:[],total:0,connected:false};
 const r=forecastEventContext(packets,{observed,series:[]},{ticker:path.ticker,from:observed[0].date,to:observed.at(-1).date,asOf,kind});
 const eligible=r.events.filter(e=>e.confirmationDate<=path.asOf).map((e,i)=>({...e,number:i+1}));
 const window=eventDisplayWindow(eligible,eventStart),events=window.events;
 return {events,markers:show?events.filter(e=>e.observed!==null):[],total:window.total,nextDate:window.nextDate,connected:true};
}
