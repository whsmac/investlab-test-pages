// One public evidence record per confirmed private observation. Never include
// the private document key, account, value, raw response, or retrieval options.
import {DAILY,collectionBoundary,isoDay,dailyUrl,closeDay,fredIndex} from './phase15-account-daily.mjs';
export const ACCOUNT_DAY_RECEIPTS=Object.freeze([]);
export const accountFeeds=Object.freeze(['comp','sox','djia','hy','nq','sentiment','btc','trader','giwcomp','giwsox']);
export const accountReceiptKey=r=>'phase15_day_'+r.feed+'_'+r.last.replaceAll('-','')+'_'+r.receipt.slice(0,24);
const fields=['id','feed','key','last','start','end','url','collectedAt','receipt','kind'];
export function validAccountReceipt(r){
 if(!r||Object.keys(r).length!==fields.length||!fields.every(k=>Object.hasOwn(r,k))||
    !accountFeeds.includes(r.feed)||r.id!==DAILY[r.feed].id||r.kind!=='보고'||
    !isoDay(r.last)||!isoDay(r.end)||r.last<=collectionBoundary(r.feed)||r.last>r.end||
    typeof r.receipt!=='string'||!/^[a-f0-9]{64}$/.test(r.receipt)||r.key!==accountReceiptKey(r))return false;
 const at=Date.parse(r.collectedAt);
 if(!Number.isFinite(at)||new Date(at).toISOString()!==r.collectedAt||r.end>closeDay(at))return false;
 const weekend=d=>[0,6].includes(new Date(d).getUTCDay());
 if(r.feed!=='hy'&&weekend(r.last)||r.feed==='trader'&&r.end.slice(0,4)!==r.last.slice(0,4))return false;
 if(r.start!==null&&(!fredIndex(r.feed)||!isoDay(r.start)||r.start<DAILY[r.feed].through||
    r.start>r.last||weekend(r.start)))return false;
 return r.url===dailyUrl(r.feed,r.end,r.start??undefined);
}
