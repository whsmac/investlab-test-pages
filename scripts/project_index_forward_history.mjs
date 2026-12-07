import {INDEXES,WINDOWS,HORIZONS,THRESHOLDS,METHODS} from '../src/analysis/index-forward-summary.mjs';
import {HISTORY_LIMIT,validateIndexForwardHistory} from '../src/analysis/index-forward-history.mjs';
export function projectIndexForwardHistory(records,outcomes){
 const dates=Object.keys(records).sort(),result={format:'INVESTLAB_INDEX_FORWARD_HISTORY_V1',notificationsEnabled:false,totalRecords:dates.length,records:[]};
 for(const date of dates.slice(-HISTORY_LIMIT)){const r=records[date];if(r.session!==date)throw Error('record date mismatch');const series={};
 for(const k of INDEXES){const s=r.series[k],forecasts={},actual={};for(const w of WINDOWS){forecasts[w]={};for(const m of METHODS){const v=s.forecasts[w][m];forecasts[w][m]=v?Object.fromEntries(HORIZONS.map(h=>[h,{n:v[h].n,medianPath:v[h].medianPath,frequency:Object.fromEntries(THRESHOLDS.map(t=>[t,v[h].risk[t].frequency]))}])):null;}}
 for(const h of HORIZONS){const o=outcomes[date+'-'+h]?.series[k];actual[h]=o?{end:o.outcomeEnd,actualPath:o.actualPath}:null;}
 series[k]={referenceClose:s.referenceClose,forecasts,outcomes:actual};}
 result.records.push({session:date,nextSession:r.nextSession,recordedAt:r.recordedAt,macroAvailable:r.macroStatus==='AVAILABLE',series});}
 return validateIndexForwardHistory(result);
}
