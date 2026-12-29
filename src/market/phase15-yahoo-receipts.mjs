import {isoDay,closeDay,dailyUrl,DAILY} from './phase15-account-daily.mjs';
// Append metadata only after owner-restricted insert and successful matching readback.
// No account ID, raw files, local path, tokens or values in the public run ledger.
export const YAHOO_RECEIPTS=Object.freeze([]);
export function validYahooReceipt(r){
 return r?.id==='vix'&&Object.keys(r).length===8&&typeof r.key==='string'&&
  [r.last,r.start,r.end].every(isoDay)&&r.last>DAILY.yvix.through&&r.start>=DAILY.yvix.through&&r.start<=r.last&&r.last<=r.end&&
  ![0,6].includes(new Date(r.last).getUTCDay())&&Number.isFinite(Date.parse(r.collectedAt))&&
  new Date(r.collectedAt).toISOString()===r.collectedAt&&r.end<=closeDay(Date.parse(r.collectedAt),17)&&
  /^[a-f0-9]{64}$/.test(r.receipt)&&r.url===dailyUrl('yvix',r.end,r.start)&&
  /^p15obs_yvix_\d{8}_[a-f0-9]{24}$/.test(r.key)&&r.key.split('_')[2]===r.last.replaceAll('-','');
}
