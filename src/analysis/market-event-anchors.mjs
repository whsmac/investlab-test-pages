import {splitEventRows} from './phase2-event-discovery.mjs';
import {drawdownEpisodes} from './market-inflection-events.mjs';
import {surgeEpisodes,weeklyMAResearch} from './market-inflection-extensions.mjs';
// Research exchange contains only candidate dates, no price path or user information.
export function eventAnchorPacket(data,ticker,mode){
 if(!['NDX','SPX'].includes(ticker)||!['decline','surge','weekly'].includes(mode))throw Error('scope');
 const s=data?.series?.[ticker];if(s?.status!=='ok')throw Error('missing observations');
 if(!Array.isArray(s.rows)||s.rows.some(r=>r?.close===null))throw Error('invalid observations');
 const groups=splitEventRows(s.rows),observed=groups.flat();
 if(!observed.length)throw Error('missing in-scope observations');
 const events=mode==='decline'?groups.flatMap(drawdownEpisodes).map(e=>({id:e.id,observation_date:e.trigger.date,context_cutoff_date:e.trigger.date,kind:'decline'})):
 mode==='surge'?groups.flatMap(surgeEpisodes).map(e=>({id:e.id,observation_date:e.trigger.date,context_cutoff_date:e.trigger.date,kind:'surge'})):
 groups.flatMap(rows=>weeklyMAResearch(rows).events).map(e=>({id:e.id,observation_date:e.observationDate,context_cutoff_date:e.confirmationDate,kind:e.direction==='below'?'weekly_below':'weekly_above'}));
 return {format:'INVESTLAB_EVENT_ANCHORS_V1',ticker,mode,source:data.source,calendar:data.calendar,data_as_of:data.asOf,
  first_observation:observed[0].date,last_observation:observed.at(-1).date,observation_count:observed.length,
  calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events};
}
