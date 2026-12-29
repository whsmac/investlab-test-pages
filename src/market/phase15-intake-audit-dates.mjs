// Diagnostic dates only: source-local publication days do not alter trading
// calendars, source observations, account receipt validity or KST run dates.
import {isoDay} from './phase15-account-daily.mjs';
import {safeTrackerAuditUrl} from './phase15-tracker-http-route.mjs';
const localProviders=Object.freeze({
 'www.vlsi.kr':9,'market.vlsi.kr':9,'news.einfomax.co.kr':9,
 'www.trendforce.com':8
});
export function auditSourceDay(feed,source,at){
 const safe=safeTrackerAuditUrl(source);
 let offset=0;
 // Explicitly known publication/reporting lanes only. Yahoo/FRED daily observations,
 // crypto UTC series and providers with unknown clocks keep their existing date basis.
 if(safe&&['inventory','inventory-quantity','inventory-research','contracts','lta','memory-spot'].includes(feed)){
  offset=localProviders[new URL(safe).hostname]??0;
 }
 return new Date(Date.parse(at)+offset*3600000).toISOString().slice(0,10);
}
export function validAuditDate(value,at,{feed,source}={}){
 if(typeof value!=='string')return false;
 if(isoDay(value)||/^20\d\d-(0[1-9]|1[0-2])$/.test(value)){
  const day=auditSourceDay(feed,source,at);return value<=day.slice(0,value.length);
 }
 return /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00$/.test(value)&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=Date.parse(at)&&new Date(Date.parse(value)+8*3600000).toISOString().slice(0,19)===value.slice(0,19);
}
