// Serverless, credential-free. Published dates never stand for actual settlement dates.
import {createHash} from 'node:crypto';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
export const HBM_INDEX='https://market.vlsi.kr/markets/memory/hbm/';
export const CHIP_INDEX='https://www.trendforce.com/presscenter/news/Semiconductors';
const digest=x=>createHash('sha256').update(x).digest('hex');
const check=v=>{if(!v)throw Error('chip-source-or-definition')};
const plain=x=>x.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
const series='VLSI Korea · HBM3E 36GB 12-Hi LTA · 보도일 기준 · 계약일 미확인';
const basis='HBM3E_original_currency_report_ranges_20261229.json';
const keyFor=p=>'p15release'+p.published.replaceAll('-','')+'_vlsiLta_'+digest(JSON.stringify([p.published,p.value,p.article])).slice(0,24);
const safe=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.password&&!u.username&&!u.port&&u.hostname.includes('.')&&u.href===s}catch{return false}};
export function validLta(key,p){
 return p.format==='P15_RELEASE_1'&&p.scope==='private-descriptive-only'&&p.id==='hbm_price'&&p.file===basis&&p.series===series&&p.kind==='보고'&&
  p.unit==='USD/stack'&&p.url===HBM_INDEX&&safe(p.article)&&p.asOf===p.published&&isoDay(p.published)&&p.asOf!=='2026-10-02'&&
  p.priceDate===null&&Number.isFinite(p.value)&&p.value>0&&/^[a-f0-9]{64}$/.test(p.receipt)&&
  Number.isFinite(Date.parse(p.retrievedAt))&&p.retrievedAt===new Date(p.retrievedAt).toISOString()&&p.published<=p.retrievedAt.slice(0,10)&&key===keyFor(p);
}
export function parseLta(html,through){
 const tables=[...html.matchAll(/<h2 id="hbm3e">HBM3E — all verified prints<\/h2>\s*<table>([\s\S]*?)<\/table>/g)];
 check(tables.length===1&&isoDay(through));
 const rows=[...tables[0][1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m=>m[1]);
 check(rows.length>1&&[...rows.shift().matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map(m=>plain(m[1])).join('|')==='Configuration|Basis|Stage / period|$/stack|$/Gb|Reported|Label|Source');
 const points=new Map(),review=new Set();
 for(const row of rows){
  const cells=[...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(m=>m[1]);
  check(cells.length===8);
  const [spec,type,stage,price,,published,label]=cells.map(plain);
  if(spec!=='36GB · 12-Hi'||type!=='Contract (LTA)'||label!=='Reported')continue;
  check(isoDay(published)&&published<=through);
  // A range, an offer or a renewal is not a single current level.
  if(!/^(?:Current (?:supply price|level)|Prevailing level), [A-Z][a-z]{2} \d{4}$/.test(stage)||!/^\$(?:[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d+)?$/.test(price)){
   review.add(published);continue;
  }
  const article=/<a href="([^"]+)"/.exec(cells[7])?.[1],value=Number(price.slice(1).replaceAll(',',''));
  check(safe(article)&&Number.isFinite(value)&&value>0);
  if(points.has(published)&&points.get(published).value!==value)review.add(published);
  else points.set(published,{published,value,article});
 }
 check(points.size>0);
 return {points:[...points.values()].filter(r=>!review.has(r.published)),review:[...review].sort()};
}
const stamp=s=>s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
export function memoryArticles(html,through){
 const links=[...html.matchAll(/<a class="title-link" href="(\/presscenter\/news\/(\d{8})-\d+\.html)">\s*<strong>([^<]+)<\/strong>/g)];
 check(links.length>0&&links.every(m=>isoDay(stamp(m[2]))&&stamp(m[2])<=through));
 return [...new Set(links.filter(m=>/\b(?:DRAM|DDR[45]|NAND|SSD[s]?|memory|HBM\w*)\b/i.test(m[3])).map(m=>'https://www.trendforce.com'+m[1]))];
}
export function tableLinks(html,url){
 check(/^https:\/\/www\.trendforce\.com\/presscenter\/news\/\d{8}-\d+\.html$/.test(url)&&html.includes('href="'+url+'"'));
 const imgs=[...html.matchAll(/<img\b[^>]*?\bsrc="(https:\/\/img\.trendforce\.com\/(?:EDM|News)\/\d{4}\/\d{2}\/[\w.-]+\.(?:png|jpg|jpeg))"/g)].map(m=>m[1]);
 return [...new Set(imgs.filter(s=>s.includes('/EDM/')||s.split('/').at(-1).startsWith(url.split('/').at(-1).slice(0,8))))];
}
export async function collectChips({now=new Date(),load,seen=[],reuse=[]}){
 const audit=[],documents=[],through=now.toISOString().slice(0,10),keys=new Set(seen.map(d=>typeof d==='string'?d:d.document_key));
 async function get(url){
  const r=await load(url,900000);
  check(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=900000&&new Date(r.retrievedAt).toISOString()===r.retrievedAt&&r.retrievedAt.slice(0,10)>=through);
  return {body:new TextDecoder('utf-8',{fatal:true}).decode(r.body),receipt:digest(r.body),retrievedAt:r.retrievedAt};
 }
 if(reuse.includes('hbm'))audit.push({feed:'lta',status:'phase1-reuse'});
 else try{
  const {body,receipt,retrievedAt}=await get(HBM_INDEX);
  const {points,review}=parseLta(body,through),pending=[],conflicts=[];
  for(const r of points){
   if(r.published==='2026-10-02')continue; // existing reported conversion, never copy it
   const payload={...r,format:'P15_RELEASE_1',scope:'private-descriptive-only',id:'hbm_price',file:basis,series,kind:'보고',
    asOf:r.published,priceDate:null,unit:'USD/stack',url:HBM_INDEX,receipt,retrievedAt};
   const document_key=keyFor(payload);check(validLta(document_key,payload));
   if(keys.has(document_key))continue;
   if([...keys].some(k=>k.startsWith(document_key.slice(0,-24)))){conflicts.push(r.published);continue}
   pending.push({document_key,payload});
  }
  documents.push(...pending);
  audit.push({feed:'lta',status:conflicts.length?'revision-review':'checked',candidates:pending.length,conflicts,excluded:review,latestReport:points.map(r=>r.published).sort().at(-1)});
 }catch{audit.push({feed:'lta',status:'retry'})}
 if(reuse.includes('contracts'))audit.push({feed:'contracts',status:'phase1-reuse'});
 else try{
  const urls=memoryArticles((await get(CHIP_INDEX)).body,through);
  const editions=[];
  for(const url of urls){
   try{
    const page=await get(url),images=tableLinks(page.body,url);
    editions.push({url,images,status:images.length?'table-review':'text-review'});
   }catch{editions.push({url,status:'retry'})}
  }
  audit.push({feed:'contracts',status:editions.some(e=>e.status==='retry')?'partial-retry':'checked',editions,candidates:0});
 }catch{audit.push({feed:'contracts',status:'retry'})}
 return {audit,documents};
}
