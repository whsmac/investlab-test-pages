import {publicIndexReference,PUBLIC_BTC_ROWS} from '../market/phase15-index-public-history.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Require each calendar date exactly once, in order, including weekends.
function windowOf(rows,asOf,days){
 const start=Date.parse(asOf)-days*86400000;
 const from=new Date(start).toISOString().slice(0,10);
 const points=rows.filter(p=>p.date>=from&&p.date<=asOf);
 if(points.length!==days+1||!points.every((p,i)=>validDay(p.date)&&Date.parse(p.date)===start+i*86400000&&
    (!i||!p.breakBefore)&&Number.isFinite(p.value)&&p.value>0))return;
 return {points,change:100*(points.at(-1).value-points[0].value)/points[0].value};
}

// StatMuse end-of-day reports are a separate reference. Equity sessions
// skip weekends and holidays, so they cannot define the previous BTC day.
export function btcDaily(asOf,series=publicIndexReference('btc','3y')){
 if(!validDay(asOf)||series?.unit!=='USD/BTC'||!series.source?.startsWith('StatMuse'))return;
 return statMuseWindow(asOf,series,1);
}

function statMuseWindow(asOf,series,days){
 const span=windowOf(series.points,asOf,days);
 if(!span?.points.every(p=>p.sourceUrl?.startsWith('https://www.statmuse.com/')))return;
 return {...span,asOf,source:series.source,unit:series.unit};
}

// Compare changes within each publication only. UTC end-of-day is after
// the US close, so this evidence is retrospective even on a matched date.
export function btcReview(asOf,series=publicIndexReference('btc','3y'),utc=PUBLIC_BTC_ROWS){
 const daily=btcDaily(asOf,series);
 if(!daily)return;
 function compare(span){
  if(!span)return;
  const other=windowOf(utc,asOf,span.points.length-1);
  const first=other?.points[0];
  if(!first?.source?.startsWith('Coin Metrics Community PriceUSD')||
     !first.sourceUrl?.startsWith('https://community-api.coinmetrics.io/')||
     !other.points.every(p=>p.source===first.source&&p.sourceUrl===first.sourceUrl&&p.estimated===false)||
     !span.points.every(p=>p.sourceUrl===span.points[0].sourceUrl))return;
  return {stat:span,utc:other,opposite:span.change*other.change<0};
 }
 return {daily,dayPair:compare(daily),weekPair:compare(statMuseWindow(asOf,series,7))};
}
