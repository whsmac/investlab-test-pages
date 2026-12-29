// One complete edition per personal record. Month coordinates never serve as publication dates.
import {isoDay} from './phase15-account-daily.mjs';
export const FED_PE_REPORT_URL='https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4';
export const FED_PE_REPORT_RECEIPT=Object.freeze({
 sha:'12baf1ae7e0dc2e081042729396fe8544e82cb64e56b5a5ea41103478aeead60',bytes:3322094,count:442,
 first:'1990-01-01',last:'2026-10-01',dataClose:'2026-10-28',retrievedAt:'2026-12-28T14:27:21.347Z',median:15.96
});
const MAX=12_000_000;
const check=ok=>{if(!ok)throw Error('Fed FSR 그림 1.4 원자료 형식 확인 실패');};
const ordinal=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
export function parseFedPeReport(text,asOf,url=FED_PE_REPORT_URL){
 check(typeof text==='string'&&text.length>0&&text.length<=MAX&&isoDay(asOf));
 // Specific report figure only, strict inert string parsing, not DOM insertion.
 const anchors=[...text.matchAll(/<div\s+class="figure-accessible-version"\s+id="xfig1-4"\s*>/g)];
 check(anchors.length===1);
 const region=text.slice(anchors[0].index),end=region.indexOf('<div class="figure-accessible-version" id="xfig1-5">');
 check(end>0);const fig=region.slice(0,end);
 check(/<h5>Figure 1\.4\. (?:S&amp;P 500 price-to-earnings ratio|The price-to-earnings ratio of S&amp;P 500 firms [^<>]{1,180})<\/h5>/.test(fig)&&
  /<span class="tableunit">Ratio<\/span>/.test(fig)&&fig.includes('expected earnings for 12 months ahead')&&
  fig.includes('last month of the series, which is reported as of the data close date')&&fig.includes('Source: LSEG, Institutional Brokers'));
 const tables=[...fig.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)];check(tables.length===1);
 const table=tables[0][1];check(/<thead>\s*<tr>\s*<th[^>]*>Date<\/th>\s*<th[^>]*>Forward Price-to-Earnings Ratio<\/th>\s*<\/tr>\s*<\/thead>/.test(table));
 const body=/<tbody>([\s\S]*?)<\/tbody>/.exec(table);check(!!body);
 const re=/<tr>\s*<th[^>]*>(\d{4}-\d{2}-\d{2})<\/th>\s*<td[^>]*>(\d+(?:\.\d+)?)<\/td>\s*<\/tr>/g;
 const matches=[...body[1].matchAll(re)];check(matches.length>1&&body[1].replace(re,'').trim()==='');
 const rows=[];let prev=null;
 for(const m of matches){
  const d=m[1],value=Number(m[2]);check(isoDay(d)&&d.endsWith('-01')&&d<=asOf&&Number.isFinite(value)&&value>0&&(!prev||ordinal(d)===ordinal(prev)+1));
  rows.push({date:d,value,estimated:true,source:'Federal Reserve FSR · LSEG IBES NTM P/E',sourceUrl:url});prev=d;
 }
 const sorted=rows.map(x=>x.value).sort((a,b)=>a-b),mid=Math.floor(sorted.length/2),median=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 const declared=Number(/The median (?:ratio )?value is (\d+(?:\.\d+)?)(?: ratio)?\./.exec(fig)?.[1]);check(Number.isFinite(declared)&&Math.abs(median-declared)<0.005000001);
 return {rows,declaredMedian:declared};
}
export const INDEX='https://www.federalreserve.gov/publications/financial-stability-report.htm';
export const BASE_EDITION='2026-11-13';
const months='january february march april may june july august september october november december'.split(' ');
const month=d=>months[+d.slice(5,7)-1];
const urlFor=(edition,type)=>'https://www.federalreserve.gov/publications/'+edition.slice(0,4)+'-'+month(edition)+'-financial-stability-report-'+type+'.htm';
const dateFrom=(y,m,d)=>y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
export function editions(index,through){
 check(isoDay(through));
 const dates=new Set();
 for(const [section] of index.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)){
  const link=/href="\/publications\/files\/financial-stability-report-(\d{4})(\d\d)(\d\d)\.pdf"/.exec(section);
  if(!link)continue;
  const edition=dateFrom(...link.slice(1));
  if(edition<BASE_EDITION)continue;
  check(isoDay(edition)&&section.includes('href="'+new URL(urlFor(edition,'accessibility-tables')).pathname+'"'));
  if(edition<=through)dates.add(edition);
 }
 // A renamed PDF or a changed catalogue layout is not evidence of no new release.
 const paths=[...index.replace(/<!--[\s\S]*?-->/g,'').matchAll(/href="(\/publications\/(\d{4})-[a-z]+-financial-stability-report-accessibility-tables\.htm)"/gi)];
 for(const [,path,year] of paths)if(+year>=2027)check([...dates].some(d=>new URL(urlFor(d,'accessibility-tables')).pathname===path));
 check(dates.has(BASE_EDITION));
 return [...dates].sort();
}
export function reportUrls(edition){
 check(isoDay(edition));
 return [urlFor(edition,'overview'),urlFor(edition,'accessibility-tables')];
}
export const reportIdentity=p=>JSON.stringify([p.edition,p.close,p.months]);
export const reportKey=(edition,digest)=>'p15fsr_'+edition.replaceAll('-','')+'_'+digest.slice(0,24);
function validMonths(rows,close){
 return Array.isArray(rows)&&rows.length>=37&&rows.length<=1200&&rows[0][0]==='1990-01-01'&&
  rows.at(-1)[0].slice(0,7)===close.slice(0,7)&&rows.every((r,i)=>Array.isArray(r)&&r.length===2&&isoDay(r[0])&&r[0].endsWith('-01')&&
   (!i||ordinal(r[0])===ordinal(rows[i-1][0])+1)&&Number.isFinite(r[1])&&r[1]>0);
}
export function parseEdition(edition,overview,table){
 const [overviewUrl,tableUrl]=reportUrls(edition);
 const marker='financial-stability-report-'+edition.replaceAll('-','')+'.pdf';
 check(overview.includes('/publications/files/'+marker)&&table.includes(new URL(urlFor(edition,'asset-valuations')).pathname+'#xfig1-4'));
 const dates=[...overview.matchAll(/This report reflects market conditions and data as of ([A-Za-z]+) (\d{1,2}), (\d{4})\./g)];
 check(dates.length===1);
 const [,name,d,y]=dates[0],close=dateFrom(y,months.indexOf(name.toLowerCase())+1,d);
 check(isoDay(close)&&close<=edition&&Date.parse(edition)-Date.parse(close)<=62*86400000);
 const url=tableUrl+'#xfig1-4';
 const fig=table.split('id="xfig1-4">')[1]?.split('id="xfig1-5">')[0];
 check(fig?.includes('Values are reported as of month-end, except for the value of the last month'));
 const {rows}=parseFedPeReport(table,close,url);
 const monthsData=rows.map(r=>[r.date,r.value]);
 check(validMonths(monthsData,close));
 return {edition,close,url,overviewUrl,months:monthsData};
}
export function validReport(key,p,digest){
 try{
  const a=Date.parse(p.retrievedAt);
  return p.format==='P15_FSR_1'&&p.scope==='private-descriptive-only'&&p.published===null&&
   isoDay(p.edition)&&p.edition>BASE_EDITION&&isoDay(p.close)&&p.close<=p.edition&&Date.parse(p.edition)-Date.parse(p.close)<=62*86400000&&
   new Date(a).toISOString()===p.retrievedAt&&p.retrievedAt.slice(0,10)>=p.edition&&
   p.url===urlFor(p.edition,'accessibility-tables')+'#xfig1-4'&&p.overviewUrl===urlFor(p.edition,'overview')&&
   [p.receipt,p.overviewReceipt,digest].every(h=>/^[a-f0-9]{64}$/.test(h))&&
   validMonths(p.months,p.close)&&key===reportKey(p.edition,digest);
 }catch{return false;}
}
export function baseEdition(rows){
 return {edition:BASE_EDITION,close:FED_PE_REPORT_RECEIPT.dataClose,url:FED_PE_REPORT_URL,receipt:FED_PE_REPORT_RECEIPT.sha,
  months:rows.map(r=>[r.date,r.value])};
}
export async function decodeReport(doc,now){
 const p=doc.payload;
 check(doc.revision===1&&Date.parse(p.retrievedAt)<=now&&Array.isArray(p.months)&&p.months.length<=1200);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(reportIdentity(p)));
 const digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
 check(validReport(doc.document_key,p,digest));
 return {id:'sp500_forward_pe',series:'연준 FSR · LSEG IBES 12개월 선행 P/E · '+p.edition+'판',kind:'추정',unit:'배',
  asOf:p.close,value:p.months.at(-1)[1],published:null,url:p.url,retrievedAt:p.retrievedAt,fsr:p};
}
// Select a single vintage. Conflicting copies of the same edition cannot be spliced.
export function reportRows(packets){
 const ordered=packets.filter(Boolean).sort((a,b)=>b.edition.localeCompare(a.edition));
 for(const p of ordered){
  if(ordered.some(other=>other.edition===p.edition&&reportIdentity(other)!==reportIdentity(p)))continue;
  if(!validMonths(p.months,p.close))continue;
  const rows=p.months.map(([label,value],i)=>{
   const end=new Date(Date.parse(label));end.setUTCMonth(end.getUTCMonth()+1,0);
   return {date:i===p.months.length-1?p.close:end.toISOString().slice(0,10),value,sourceUrl:p.url,
    source:'연준 FSR · LSEG IBES · '+p.edition+'판 · 월말 및 최종 자료 마감일',estimated:true};
  });
  return {rows,edition:p.edition,close:p.close};
 }
 return null;
}
