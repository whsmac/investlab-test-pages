// Reuse the wave input format for descriptive market events; never bridge known gaps.
import {RESEARCH_START,splitEventRows} from '../analysis/phase2-event-discovery.mjs';
import {analyzeWaves} from '../analysis/wave-research.mjs';
import {drawdownEpisodes} from '../analysis/market-inflection-events.mjs';
import {surgeEpisodes,weeklyMAResearch} from '../analysis/market-inflection-extensions.mjs';
export function localInflectionHistory(p,{consent=false}={}){
 if(consent!==true||p?.format!=='INVESTLAB_LOCAL_WAVE_INPUT_V1'||Object.keys(p).sort().join('|')!=='asOf|calendarSessions|format|rows|ticker')throw Error('local format or permission');
 const {ticker,asOf,calendarSessions,rows}=p;
 if(!Array.isArray(calendarSessions)||calendarSessions.some(d=>[0,6].includes(new Date(d).getUTCDay()))||calendarSessions[0]<'1990-01-01')throw Error('candidate calendar scope');
 analyzeWaves({ticker,asOf,calendarSessions,rows});
 if(rows.at(-1).close===null)throw Error('missing last close');
 const segments=[];let current=[],missing=0;
 const flush=()=>{if(current.length)segments.push(current);current=[];};
 for(const r of rows){if(r.date<RESEARCH_START)continue;if(r.close===null){missing++;flush();}else current.push({...r});}flush();
 const observed=segments.flat();
 if(!observed.length)throw Error('missing observations');
 return {local:true,source:'Local index close (declared rights; unverified)',calendar:'Supplied XNYS candidate',asOf,series:{[ticker]:{status:'ok',ticker,first:observed[0].date,last:observed.at(-1).date,count:observed.length,missing,segments}}};
}
export function eventSegments(series){
 return (series.segments??[series.rows]).flatMap(splitEventRows);
}
export function segmentedEvents(series,mode){
 const fn=mode==='decline'?drawdownEpisodes:mode==='surge'?surgeEpisodes:null;
 if(!fn)throw Error('mode');
 return eventSegments(series).flatMap(rows=>fn(rows).map(event=>({event,rows})));
}
export function segmentedWeekly(series){
 const groups=eventSegments(series).map(weeklyMAResearch);
 return {groups,ready:groups.reduce((n,x)=>n+x.series.filter(r=>Number.isFinite(r.ma)).length,0),events:groups.flatMap(group=>group.events.map(event=>({event,group})))};
}
