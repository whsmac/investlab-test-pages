// One public evidence record per confirmed private observation. Never include
// the private document key, account, value, raw response, or retrieval options.
import {DAILY,collectionBoundary,isoDay,dailyUrl,closeDay,fredIndex} from './phase15-account-daily.mjs';
export const ACCOUNT_DAY_RECEIPTS=Object.freeze([
  Object.freeze({"id":"nasdaq","feed":"giwcomp","last":"2026-12-29","start":null,"end":"2026-12-29","url":"https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2026-11-30T00:00:00.000&endDate=2026-12-29T00:00:00.000&timeOfDay=EOD","collectedAt":"2026-12-29T22:30:36.556Z","receipt":"acf481e3a0dbcdcc2612cec5e9a85060439aaf78584f41175767de403c932009","kind":"보고","key":"phase15_day_giwcomp_20261229_acf481e3a0dbcdcc2612cec5"}),
  Object.freeze({"id":"sox","feed":"giwsox","last":"2026-12-29","start":null,"end":"2026-12-29","url":"https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2026-11-30T00:00:00.000&endDate=2026-12-29T00:00:00.000&timeOfDay=EOD","collectedAt":"2026-12-29T22:30:36.591Z","receipt":"baae0fcf07d80789f4b0e83f1d8ecd7e51c7e85dc93b1bd9bbc17ad9c6193bd4","kind":"보고","key":"phase15_day_giwsox_20261229_baae0fcf07d80789f4b0e83f"}),
  Object.freeze({"id":"nasdaq100_futures","feed":"nq","last":"2026-12-29","start":null,"end":"2026-12-29","url":"https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv","collectedAt":"2026-12-29T22:30:39.723Z","receipt":"9174967a475346769e4618af01c9b29491e2a17080595ca8d8c47174923cbe23","kind":"보고","key":"phase15_day_nq_20261229_9174967a475346769e4618af"}),
  Object.freeze({"id":"cnn_fear_greed","feed":"sentiment","last":"2026-12-29","start":null,"end":"2026-12-29","url":"https://feargreedflow.com/api/fear-greed/csv","collectedAt":"2026-12-29T22:30:39.703Z","receipt":"2b38cbf2fdf5e299229708cf47dc571a1d24fdb954db7f4391c7a9aad76c0286","kind":"보고","key":"phase15_day_sentiment_20261229_2b38cbf2fdf5e299229708cf"}),
  Object.freeze({"id":"nasdaq","feed":"trader","last":"2026-12-24","start":null,"end":"2026-12-29","url":"https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt","collectedAt":"2026-12-29T22:30:35.367Z","receipt":"7f036e798a0bfa8d53ea37fe817fdae5f304454997b6cb816f8fb6934a043002","kind":"보고","key":"phase15_day_trader_20261224_7f036e798a0bfa8d53ea37fe"}),
  Object.freeze({"id":"nasdaq","feed":"trader","last":"2026-12-23","start":null,"end":"2026-12-29","url":"https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt","collectedAt":"2026-12-29T22:30:35.367Z","receipt":"7f036e798a0bfa8d53ea37fe817fdae5f304454997b6cb816f8fb6934a043002","kind":"보고","key":"phase15_day_trader_20261223_7f036e798a0bfa8d53ea37fe"}),
  Object.freeze({"id":"nasdaq","feed":"giwcomp","last":"2026-12-30","start":null,"end":"2026-12-30","url":"https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2026-11-30T00:00:00.000&endDate=2026-12-30T00:00:00.000&timeOfDay=EOD","collectedAt":"2026-12-30T22:30:08.150Z","receipt":"3b6f4a245876a5517764ca05a81f413dc4c77f93ce2c1eaa1bd78f1a35195044","kind":"보고","key":"phase15_day_giwcomp_20261230_3b6f4a245876a5517764ca05"}),
  Object.freeze({"id":"sox","feed":"giwsox","last":"2026-12-30","start":null,"end":"2026-12-30","url":"https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2026-11-30T00:00:00.000&endDate=2026-12-30T00:00:00.000&timeOfDay=EOD","collectedAt":"2026-12-30T22:30:08.019Z","receipt":"88d5010be32a2490e7cda6960546e83746315bbecff529e6baf6b50672462cce","kind":"보고","key":"phase15_day_giwsox_20261230_88d5010be32a2490e7cda696"}),
  Object.freeze({"id":"nasdaq100_futures","feed":"nq","last":"2026-12-30","start":null,"end":"2026-12-30","url":"https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv","collectedAt":"2026-12-30T22:30:11.510Z","receipt":"3905bad1f0897b2249e59f4c19d2fa81e3b65a43ade07abc307c4bae0759c966","kind":"보고","key":"phase15_day_nq_20261230_3905bad1f0897b2249e59f4c"}),
  Object.freeze({"id":"btc_etf","feed":"btc","last":"2026-12-29","start":null,"end":"2026-12-30","url":"https://www.coinboss.com/api/etf/flows?asset=BTC","collectedAt":"2026-12-30T22:30:08.201Z","receipt":"85a37349b44eb421c3509f7807c6c396cb02f463b33cf0db356555ae5a39bcc7","kind":"보고","key":"phase15_day_btc_20261229_85a37349b44eb421c3509f78"}),
  Object.freeze({"id":"nasdaq","feed":"trader","last":"2026-12-28","start":null,"end":"2026-12-30","url":"https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt","collectedAt":"2026-12-30T22:30:08.292Z","receipt":"6ceae8b67b4eca38a569570323bf3768b73955369dea87b00f3de7f8f089e94a","kind":"보고","key":"phase15_day_trader_20261228_6ceae8b67b4eca38a5695703"})
]);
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
