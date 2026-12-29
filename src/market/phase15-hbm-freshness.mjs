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
