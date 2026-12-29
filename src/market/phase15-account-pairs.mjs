// A release is either a complete pair of policy bounds or a single vintage of two quarterly metrics.
import {isoDay} from './phase15-account-daily.mjs';
const check=x=>{if(!x)throw Error('invalid-paired-history')};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const dayMs=86400000;
export const RATE_START='2023-12-01',RATE_BASE='2026-12-28';
export const RATE_DIGEST='a0cffcb6047af3828f7d4efb8eb0f0702433990670b9be15117f58f889e4723d';
export const NDX_DIGEST='572d7d0d4745344f88b1b5ab2430bb7da98069a517f4406b75c6d5c1307379d2';
export const QUARTERS=Object.freeze({
 ndx:Object.freeze({id:'nasdaq100_growth_margin',name:'Nasdaq-100',url:'https://www.filings.report/indices/nasdaq-100'}),
 spx:Object.freeze({id:'sp500_growth_margin',name:'S&P 500',url:'https://www.filings.report/indices/sp-500'})
});
const number='[+-]?(?:0|[1-9]\\d*)(?:\\.\\d+)?';
const ordinal=q=>/^\d{4}-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.at(-1))-1:NaN;
const qEnd=q=>q.slice(0,4)+'-'+['03-31','06-30','09-30','12-31'][+q.at(-1)-1];
function validHistory(p){
 const {rows,coverage:c,membership}=p;
 return Object.hasOwn(QUARTERS,p.feed)&&isoDay(membership)&&Array.isArray(c)&&c.length===5&&
 c.every(n=>Number.isSafeInteger(n)&&n>0)&&c[0]<=c[1]&&c[3]<=c[2]&&c[4]<=c[2]&&
 Array.isArray(rows)&&rows.length>=13&&rows.length<=400&&rows.every((r,i)=>Array.isArray(r)&&r.length===3&&
  Number.isFinite(ordinal(r[0]))&&(!i||ordinal(r[0])===ordinal(rows[i-1][0])+1)&&
  Number.isFinite(r[1])&&r[1]>=-100&&Number.isFinite(r[2])&&r[2]<=100)&&qEnd(rows.at(-1)[0])<=membership;
}
export function parseQuarters(feed,html){
 check(Object.hasOwn(QUARTERS,feed)&&typeof html==='string'&&html.length<=14000000);
 const {name}=QUARTERS[feed];
 const visible=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<!--[^]*?-->/g,'').replaceAll('&amp;','&');
 const txt=visible.replace(/<[^>]*>/g,'').replace(/\s+/g,' ');
 check(txt.includes('Membership is today’s carried back')&&txt.includes('fiscal quarters are assigned to calendar quarters by their midpoint')&&
  txt.includes('Revenue growth · year over year, percent')&&txt.includes('Net margin · percent of revenue')&&txt.includes('SEC 10-K and 10-Q'));
 const meta=/as of ([A-Za-z]+ \d{1,2}, \d{4}), matched to our companies by SEC registrant[^.]+\. We hold statements for (\d+) of the (\d+) companies/.exec(txt);
 check(meta);
 const membership=new Date(meta[1]+' 00:00:00 GMT').toISOString().slice(0,10);
 check(new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(Date.parse(membership))===meta[1]);
 const chart=field=>{
  const re=new RegExp('<title>Q([1-4]) (\\d{4}): '+name+' members: '+field+' ('+number+')%</title>','g');
  const matches=[...visible.matchAll(re)].map(([,q,y,v])=>[y+'-Q'+q,+v]);
  const line=new RegExp(name+' members: '+field+name+' index fund [^%]{0,90}latest ('+number+')% · median [^%]{1,15}% since \\d{4} · (\\d+) of (\\d+) companies').exec(txt);
  check(matches.length&&line&&+line[1]===matches.at(-1)[1]);
  return {matches,n:+line[2],total:+line[3]};
 };
 const m=chart('net margin'),g=chart('revenue growth');
 check(m.total===g.total&&m.matches.length===g.matches.length);
 const rows=m.matches.map(([q,v],i)=>{check(g.matches[i][0]===q);return [q,g.matches[i][1],v]});
 const result={feed,membership,coverage:[+meta[2],+meta[3],m.total,m.n,g.n],rows};
 check(validHistory(result));return result;
}
// A full archive is reusable only under the exact key of its verified 1,124 pairs.
// Subsequence keys represent calendar days, including weekends. No forward fill.
export const rateBaseKey='p15pair_bounds_'+RATE_BASE.replaceAll('-','')+'_'+RATE_DIGEST.slice(0,24);
export function rateWindows(known,end){
 check(isoDay(end)&&end>=RATE_BASE);
 if(!known.has(rateBaseKey))return [{start:RATE_START,end}];
 const covered=new Set();
 for(const key of known){
  const day=/^p15pair_bounds_(\d{8})_[a-f0-9]{24}$/.exec(key)?.[1];
  if(day)covered.add(day);
 }
 const windows=[];
 let gap;
 for(let t=Date.parse(RATE_BASE)+dayMs;t<=Date.parse(end);t+=dayMs){
  const day=new Date(t).toISOString().slice(0,10);
  if(covered.has(day.replaceAll('-',''))){gap=null;continue;}
  if(!gap){gap={start:day,end:day};windows.push(gap);}
  else gap.end=day;
 }
 return windows;
}
export function rateUrls(end,start=RATE_START){
 check(isoDay(end)&&end>=RATE_BASE&&isoDay(start)&&start<=end&&(start===RATE_START||start>RATE_BASE));
 return ['DFEDTARL','DFEDTARU'].map(id=>'https://fred.stlouisfed.org/graph/fredgraph.csv?id='+id+'&cosd='+start+'&coed='+end);
}
export function parseBounds(lower,upper,end,start=RATE_START){
 rateUrls(end,start);
 const parts=[lower,upper].map((s,i)=>{
  const lines=s.trimEnd().split(/\r?\n/);
  check(lines.shift()==='observation_date,'+['DFEDTARL','DFEDTARU'][i]&&lines.length>0);
  return lines.map((line,index)=>{
   const fields=line.split(','),[d,v]=fields;
   check(fields.length===2&&isoDay(d)&&d<=end&&Date.parse(d)===Date.parse(start)+index*dayMs);
   if(start!==RATE_START&&(v===''||v==='.'))return [d,null];
   check(/^-?\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(+v));
   return [d,+v];
  });
 });
 const [l,u]=parts,rows=[];
 for(let i=0;i<Math.min(l.length,u.length);i++){
  const [date,low]=l[i],[other,high]=u[i];
  check(date===other);
  if(low===null||high===null)break;
  check(low<=high);
  rows.push([date,low,high]);
 }
 if(start===RATE_START)check(rows.at(-1)[0]>=RATE_BASE);
 return {rows,pending:rows.at(-1)?.[0]!==end};
}
// A changed page timestamp or advancing membership date alone is not a new numeric series.
export const pairIdentity=p=>JSON.stringify(p.feed==='bounds'?p.rows:[p.feed,...p.coverage,p.rows]);
export const pairKey=(p,h)=>'p15pair_'+p.feed+'_'+(p.feed==='bounds'?p.rows.at(-1)[0].replaceAll('-',''):p.rows.at(-1)[0].replace('-',''))+'_'+h.slice(0,24);
export function validPair(key,p,h){
 try{
  const at=Date.parse(p.retrievedAt);
  if(p.format!=='P15_PAIR_1'||p.scope!=='private-descriptive-only'||p.published!==null||!hex(h)||
   new Date(at).toISOString()!==p.retrievedAt||!hex(p.receipt)||key!==pairKey(p,h))return false;
  if(p.feed!=='bounds')return validHistory(p)&&p.membership<=p.retrievedAt.slice(0,10)&&p.url===QUARTERS[p.feed].url;
  const [lower,upper]=rateUrls(p.end,p.start);
  if(lower!==p.url||upper!==p.upperUrl||!hex(p.upperReceipt)||new Date(p.upperAt).toISOString()!==p.upperAt||
   p.end>p.retrievedAt.slice(0,10)||p.end>p.upperAt.slice(0,10))return false;
  if(p.rows.length===1124)return p.start===undefined&&h===RATE_DIGEST;
  const [d,l,u]=p.rows[0];
  return p.rows.length===1&&p.rows[0].length===3&&isoDay(d)&&d>RATE_BASE&&d<=p.end&&(p.start===undefined||p.start>RATE_BASE&&d>=p.start)&&Number.isFinite(l)&&Number.isFinite(u)&&l<=u;
 }catch{return false;}
}
export async function decodePair(d,now){
 const p=d.payload;
 check(d.revision===1&&Date.parse(p.retrievedAt)<=now&&(p.feed!=='bounds'||Date.parse(p.upperAt)<=now)&&
  Array.isArray(p.rows)&&p.rows.length<=1124);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pairIdentity(p)));
 const h=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
 check(validPair(d.document_key,p,h));
 return p;
}
export function pairedSeries(packets){
 const out=[];
 const days=new Map();
 for(const p of packets.filter(x=>x.feed==='bounds'))for(const [date,lower,upper] of p.rows){
  const prev=days.get(date);
  if(prev===null||prev&&(prev.lower!==lower||prev.upper!==upper))days.set(date,null);
  else days.set(date,{date,lower,upper,p});
 }
 // Do not bridge missing days, unmatched pairs or simultaneous corrections.
 const ordered=[...days.keys()].sort(),history=[];
 for(const date of ordered){
  const day=days.get(date);
  if(!day||Date.parse(date)!==Date.parse(RATE_START)+history.length*dayMs)break;
  history.push({date,value:{lower:day.lower,upper:day.upper},source:'FRED · DFEDTARL / DFEDTARU',sourceUrl:day.p.url,upperUrl:day.p.upperUrl});
 }
 if(history.length){
  const last=history.at(-1),p=days.get(last.date).p;
  out.push({id:'fed_target_range',kind:'관측',series:'FRED · 목표금리 일별 하한 및 상한'+(history.length<days.size?' · 이후 공백 또는 정정 확인 중':''),
   value:last.value.lower+' ~ '+last.value.upper,unit:'%',asOf:last.date,url:p.url,upperUrl:p.upperUrl,published:null,
   retrievedAt:[p.retrievedAt,p.upperAt].sort().at(-1),pair:history});
 }
 for(const [feed,spec] of Object.entries(QUARTERS)){
  const candidates=packets.filter(p=>p.feed===feed).sort((a,b)=>b.membership.localeCompare(a.membership)||b.retrievedAt.localeCompare(a.retrievedAt));
  if(!candidates.length)continue;
  const p=candidates[0];
  // An inconsistent duplicate vintage cannot be resolved by database ordering.
  const tied=candidates.filter(c=>c.membership===p.membership&&c.retrievedAt===p.retrievedAt);
  if(tied.some(c=>pairIdentity(c)!==pairIdentity(p)))continue;
  const rows=p.rows.map(([q,growth,margin])=>({date:qEnd(q),quarter:q,value:{growth,margin},
   basis:'현재 구성사 공시 재집계 · 구성 기준 '+p.membership,source:'Filings Report',sourceUrl:spec.url}));
  const last=rows.at(-1),[covered,total,n,margin,growth]=p.coverage;
  out.push({id:spec.id,kind:'보고',series:'Filings Report · '+p.membership+' 구성사 '+covered+'/'+total+
   ' · '+last.quarter+' 차트 표본 매출 '+growth+'/'+n+' · 순이익률 '+margin+'/'+n+(n!==covered?' · 모집단 차이 확인 중':'')+
   (growth!==margin?' · 지표별 표본 수 다름':'')+' · 공시 재집계 실적',
   value:'매출 전년비 '+last.value.growth+'% · 순이익률 '+last.value.margin,unit:'%',asOf:last.date,url:spec.url,published:null,
   retrievedAt:p.retrievedAt,pair:rows,coverage:p.coverage});
 }
 return out;
}
