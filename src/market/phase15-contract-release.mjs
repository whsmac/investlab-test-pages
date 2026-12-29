import {isoDay} from './phase15-account-daily.mjs';
// Press reports are publication vintages. They never replace a product-specific archived table.
export const contractBase={format:'P15_CONTRACT_RANGE_1',id:'contracts_band',scope:'private-descriptive-only',
 source:'TrendForce',unit:'% QoQ',asOf:null};
export const contractIdentity=p=>JSON.stringify([p.product,p.quarter,p.kind,p.lo,p.hi,p.url,p.publishedAt]);
export const contractKey=(p,sha)=>'p15release'+p.published.replaceAll('-','')+'_tf'+p.product+p.quarter.replace('-','')+'_'+sha.slice(0,24);
export function validContract(key,p,sha){
 const fields=['product','quarter','kind','lo','hi','published','publishedAt','url','receipt','retrievedAt'];
 if(!p||Object.keys(p).length!==Object.keys(contractBase).length+fields.length||!fields.every(k=>Object.hasOwn(p,k))||!Object.keys(contractBase).every(k=>p[k]===contractBase[k]))return false;
 const stamp=Date.parse(p.publishedAt),read=Date.parse(p.retrievedAt);
 if(!Number.isFinite(stamp)||!Number.isFinite(read)||stamp>read||new Date(read).toISOString()!==p.retrievedAt||
  !isoDay(p.published)||p.published!==(new Date(stamp+8*3600000)).toISOString().slice(0,10)||
  !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00$/.test(p.publishedAt)||!/^20\d\d-Q[1-4]$/.test(p.quarter))return false;
 const ahead=(+p.quarter.slice(0,4)-Number(p.published.slice(0,4)))*4+Number(p.quarter.at(-1))-Math.ceil(Number(p.published.slice(5,7))/3);
 return ['SSD','DRAM'].includes(p.product)&&['전망','보고'].includes(p.kind)&&
  (p.kind==='전망'?ahead>=0&&ahead<=4:ahead<0&&ahead>=-2)&&
  typeof p.url==='string'&&/^https:\/\/www\.trendforce\.com\/presscenter\/news\/\d{8}-\d+\.html$/.test(p.url)&&
  p.url.split('/').at(-1).startsWith(p.published.replaceAll('-',''))&&
  Number.isFinite(p.lo)&&Number.isFinite(p.hi)&&p.lo>=-100&&p.lo<=p.hi&&
  /^[a-f0-9]{64}$/.test(p.receipt)&&/^[a-f0-9]{64}$/.test(sha)&&key===contractKey(p,sha);
}
