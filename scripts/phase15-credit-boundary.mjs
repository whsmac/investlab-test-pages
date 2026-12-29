import {closeDay} from '../src/market/phase15-account-daily.mjs';
// At the KST collection hour today's New York tape may be provisional.
// Use the preceding weekday only after the next weekday 07:35 ET.
export function creditBoundary(now){
 const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const d=new Date(closeDay(now,0));
 if(fmt.format(now)<'07:35')d.setUTCDate(d.getUTCDate()-1);
 const previous=()=>d.setUTCDate(d.getUTCDate()-1);
 const weekend=()=>[6,0].includes(d.getUTCDay());
 while(weekend())previous();
 do{previous();}while(weekend());
 return d.toISOString().slice(0,10);
}
