import {fngSourceLimit} from './phase15-fng-policy.mjs';
import {MEMORY_SPOT} from './phase15-memory-spot-reference.mjs';
import {FINRA_URL} from './phase15-finra-reference.mjs';
// Explicit public research endpoints. This identifies a route, not an assertion about its license.
import {DAILY,dailyUrl,isoDay} from './phase15-account-daily.mjs';
import {WEEKLY} from './phase15-account-weekly.mjs';
import {INDEX} from './phase15-account-fsr.mjs';
import {QUARTERS} from './phase15-account-pairs.mjs';
import {HBM_INDEX} from './phase15-hbm-freshness.mjs';
import {INVENTORY_INDEX,industryIndex} from './phase15-account-inventory.mjs';
import {earningsIndex} from './phase15-annual-preview.mjs';
import {IRATES_CDX_METHOD,IRATES_CDX_SOURCE} from './phase15-irates-cdx-policy.mjs';
const fixed=new Set([MEMORY_SPOT.url,FINRA_URL,INDEX,HBM_INDEX,INVENTORY_INDEX,industryIndex,earningsIndex,IRATES_CDX_METHOD,IRATES_CDX_SOURCE,
 ...Object.values(QUARTERS).map(x=>x.url),...['vix','nq','sentiment','btc','vixfred'].map(k=>dailyUrl(k,DAILY.yvix.through)),
 'https://feargreedflow.com/api/fear-greed','https://www.trendforce.com/presscenter/news/Semiconductors',
 'https://fred.stlouisfed.org/series/BAMLH0A0HYM2','https://fred.stlouisfed.org/series/VIXCLS']);
const fred=new Set(['VIXCLS','DFEDTARL','DFEDTARU',...Object.keys(WEEKLY),...['comp','sox','djia','hy'].map(k=>DAILY[k].symbol)]);
const paths=new Map([
 ['www.nasdaqtrader.com',/^\/dynamic\/dailyfiles\/daily20\d\d\.txt$/],
 ['gpupoet.com',/^\/gpu\/learn\/price\/[a-z]+-20\d\d\/nvidia-h100-pcie$/],
 ['www.federalreserve.gov',/^\/publications\/20\d\d-[a-z]+-financial-stability-report-(overview|accessibility-tables)\.htm$/],
 ['www.trendforce.com',/^\/presscenter\/news\/\d{8}-\d+\.html$/],
 ['insight.factset.com',/^\/sp-500-cy-20\d\d-earnings-preview-[a-z0-9.-]+$/],
 ['www.vlsi.kr',/^\/ko\/daily-silicon-\d{4}-\d\d-\d\d-ko\/$/],
 ['semixclub.com',/^\/report\/\d{4}-\d\d-\d\d$/]
]);
export function trackerRoute(u){
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash)return false;
 if(fixed.has(u.href)||fngSourceLimit(u.href)===1)return true;
 const q=u.searchParams,get=k=>q.get(k),keys=(...names)=>names.length===q.size&&names.every(k=>q.getAll(k).length===1);
 if(u.origin==='https://query1.finance.yahoo.com'&&u.pathname==='/v8/finance/chart/%5EVIX'){
  if(!keys('period1','period2','interval','includePrePost')||!['period1','period2'].every(k=>/^\d{10}$/.test(get(k))))return false;
  const date=k=>new Date(get(k)*1000).toISOString().slice(0,10);
  const end=new Date(get('period2')*1000-86400000).toISOString().slice(0,10);
  return date('period1')>=DAILY.yvix.through&&date('period1')<=end&&u.href===dailyUrl('yvix',end,date('period1'));
 }
 if(u.origin==='https://fred.stlouisfed.org'&&u.pathname==='/graph/fredgraph.csv')
  return keys('id','cosd','coed')&&fred.has(get('id'))&&isoDay(get('cosd'))&&isoDay(get('coed'))&&get('cosd')<=get('coed');
 if(u.origin==='https://indexes.nasdaqomx.com'){
  const end=get('endDate')?.slice(0,10);
  return isoDay(end)&&['giwcomp','giwsox'].some(k=>u.href===dailyUrl(k,end));
 }
 if(u.origin==='https://news.einfomax.co.kr'&&u.pathname==='/news/articleView.html')
  return keys('idxno')&&/^\d{7,9}$/.test(get('idxno'));
 return !u.search&&!!paths.get(u.hostname)?.test(u.pathname);
}

export function safeTrackerAuditUrl(s){
 try{const u=new URL(s);return typeof s==='string'&&s.length<=800&&u.href===s&&trackerRoute(u)?s:null;}catch{return null;}
}
