import {publicIndexReference} from '../market/phase15-index-public-history.mjs';
import {validDay} from '../market/phase15-model.mjs';

// StatMuse end-of-day reports are a separate reference. Equity sessions
// skip weekends and holidays, so they cannot define the previous BTC day.
export function btcDaily(asOf,series=publicIndexReference('btc','3y')){
 if(!validDay(asOf)||series?.unit!=='USD/BTC'||!series.source?.startsWith('StatMuse'))return;
 const prior=new Date(Date.parse(asOf)-86400000).toISOString().slice(0,10);
 const points=series.points.filter(p=>p.date===prior||p.date===asOf);
 const [a,b]=points;
 if(points.length!==2||a.date!==prior||b.date!==asOf||b.breakBefore||
    !points.every(p=>Number.isFinite(p.value)&&p.value>0&&p.sourceUrl?.startsWith('https://www.statmuse.com/')))return;
 return {points,asOf,source:series.source,unit:series.unit,change:100*(b.value-a.value)/a.value};
}
