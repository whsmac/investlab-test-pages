// One secondary report of supplier inventory coverage, never a transaction, OEM stock or unit count.
import {isoDay} from './phase15-account-daily.mjs';
export const INVENTORY_INDEX='https://www.vlsi.kr/ko/';
export const reportUrl=day=>INVENTORY_INDEX+'daily-silicon-'+day+'-ko/';
const shape=Object.freeze({format:'P15_INVENTORY_1',scope:'private-descriptive-only',id:'inventory',
 series:'VLSI Korea · TrendForce 인용 · D램 공급업체 평균 재고 주수',kind:'보고',
 unit:'주',asOf:null,source:'VLSI Korea',coverage:'conventional-dram-supplier-average'});
const check=b=>{if(!b)throw Error('inventory-definition')};
export function inventoryIdentity(p){
 return JSON.stringify([p.coverage,p.month,p.low,p.high,p.published,p.url]);
}
export const inventoryKey=(p,sha)=>'p15inventory_'+p.month.replace('-','')+'_'+sha.slice(0,24);
export function validInventory(key,p,sha){
 if(!p||Object.keys(p).length!==Object.keys(shape).length+8||!Object.keys(shape).every(k=>p[k]===shape[k]))return false;
 if(['month','low','high','published','publishedAt','url','retrievedAt','receipt'].some(k=>!Object.hasOwn(p,k)))return false;
 const at=Date.parse(p.retrievedAt),pub=Date.parse(p.publishedAt);
 return typeof p.month==='string'&&isoDay(p.month+'-01')&&isoDay(p.published)&&p.month<=p.published.slice(0,7)&&
  Number.isFinite(pub)&&new Date(pub).toISOString()===p.publishedAt&&new Date(pub+9*3600000).toISOString().slice(0,10)===p.published&&
  Number.isFinite(at)&&new Date(at).toISOString()===p.retrievedAt&&pub<=at&&p.url===reportUrl(p.published)&&
  Number.isFinite(p.low)&&Number.isFinite(p.high)&&p.low>0&&p.low<=p.high&&
  /^[0-9a-f]{64}$/.test(p.receipt)&&/^[0-9a-f]{64}$/.test(sha)&&key===inventoryKey(p,sha);
}
export function inventoryDays(html,day){
 check(isoDay(day)&&html.includes('rel="canonical" href="'+INVENTORY_INDEX+'"'));
 const days=[...new Set([...html.matchAll(/href="(?:https:\/\/www\.vlsi\.kr)?\/ko\/daily-silicon-(\d{4}-\d{2}-\d{2})-ko\/"/g)].map(m=>m[1]))];
 check(days.length&&days.every(d=>isoDay(d)&&d<=day));
 return days.sort().reverse().slice(0,3);
}
export function parseInventory(html,published){
 check(isoDay(published)&&html.includes('rel="canonical" href="'+reportUrl(published)+'"'));
 const times=[...html.matchAll(/property="article:published_time" content="([^"]+)"/g)];
 check(times.length===1);
 const publishedAt=times[0][1];
 check(new Date(Date.parse(publishedAt)+9*3600000).toISOString().slice(0,10)===published);
 const lines=[...html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
  .map(m=>m[1].replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim());
 const reports=lines.filter(s=>/D램 공급업체 평균 재고/.test(s));
 const review=reports.length||/(?:D램|DRAM|낸드|NAND|SSD).{0,50}재고/.test(html);
 if(!reports.length)return {status:review?'scope-review':'no-match'};
 const ranges=new Map();
 for(const s of reports){
  const m=/^트렌드포스 집계로 (?:범용 )?D램 공급업체 평균 재고는 (?:(\d{4})년 )?(\d{1,2})월 기준 (\d+(?:\.\d+)?)\s*[~∼–]\s*(\d+(?:\.\d+)?)주 수준이다\.(?: |$)/.exec(s);
  if(!m||!m[1]&&Number(m[2])>Number(published.slice(5,7)))return {status:'scope-review'};
  const month=(m[1]||published.slice(0,4))+'-'+m[2].padStart(2,'0');
  check(isoDay(month+'-01')&&month<=published.slice(0,7)&&+m[3]>0&&+m[4]>=+m[3]);
  const fact={...shape,month,low:+m[3],high:+m[4],published,publishedAt,url:reportUrl(published)};
  ranges.set(inventoryIdentity(fact),fact);
 }
 return ranges.size===1?{status:'reported-range',fact:[...ranges.values()][0]}:{status:'scope-review'};
}
