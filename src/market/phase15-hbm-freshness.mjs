// A stale posted number is not a new quote. Even a changed category needs independent SKU evidence.
import {isoDay} from './phase15-account-daily.mjs';
export function hbmReport(day){
 if(!isoDay(day))throw Error('date');
 return 'https://semixclub.com/report/'+day;
}
export function hbmFreshness(day,text){
 const url=hbmReport(day);
 if(!text.includes('rel="canonical" href="'+url+'"')||!text.includes('SEMIX-MR-'+day.replaceAll('-','')+'-'))throw Error('report-date');
 const rows=[...text.matchAll(/<tr>\s*<td>HBM3E Chip<\/td>\s*<td\b[^>]*>[\s\S]*?<\/td>\s*<td\b[^>]*>([^<>]+)<\/td>\s*<\/tr>/g)];
 if(rows.length!==1)throw Error('report-scope');
 return {feed:'hbm',day,url,status:rows[0][1].trim()==='No Record'?'no-new-quote':'check-sku',candidates:0};
}

// Share the same reported LTA definition in the scheduled writer and account reader.
export const HBM_INDEX='https://market.vlsi.kr/markets/memory/hbm/';
const series='VLSI Korea · HBM3E 36GB 12-Hi LTA · 보도일 기준 · 계약일 미확인';
const basis='HBM3E_original_currency_report_ranges_20261229.json';
export const ltaIdentity=p=>JSON.stringify([p.published,p.value,p.article]);
export const ltaKey=(p,hash)=>'p15release'+p.published.replaceAll('-','')+'_vlsiLta_'+hash.slice(0,24);
const safe=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.password&&!u.username&&!u.port&&u.hostname.includes('.')&&u.href===s}catch{return false}};
export {series as ltaSeries,basis as ltaFile,safe as safeArticle};
export function isLta(key,p){
 return key.includes('_vlsiLta_')||p.series===series||p.url===HBM_INDEX&&p.file===basis;
}
export function validLtaRecord(key,p,hash){
 return p.format==='P15_RELEASE_1'&&p.scope==='private-descriptive-only'&&p.id==='hbm_price'&&p.file===basis&&p.series===series&&p.kind==='보고'&&
  p.unit==='USD/stack'&&p.url===HBM_INDEX&&safe(p.article)&&p.asOf===p.published&&isoDay(p.published)&&p.asOf!=='2026-10-02'&&
  p.priceDate===null&&Number.isFinite(p.value)&&p.value>0&&/^[a-f0-9]{64}$/.test(p.receipt)&&
  Number.isFinite(Date.parse(p.retrievedAt))&&p.retrievedAt===new Date(p.retrievedAt).toISOString()&&p.published<=p.retrievedAt.slice(0,10)&&/^[a-f0-9]{64}$/.test(hash)&&key===ltaKey(p,hash);
}
