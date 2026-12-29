// FactSet's calendar-year index estimates are a dated three-field report.
// They cannot supply an NDX observation, an EPS growth series or a realized margin.
import {isoDay} from './phase15-account-daily.mjs';
const base=Object.freeze({format:'P15_ANNUAL_PREVIEW_1',id:'sp500_growth_margin',source:'FactSet',
 scope:'private-descriptive-only',kind:'전망 추정',unit:'%',asOf:null});
const domain='https://insight.factset.com';
export const earningsIndex=domain+'/topic/earnings/page/1';
const pattern=/^https:\/\/insight\.factset\.com\/sp-500-cy-(20\d\d)-earnings-preview-[a-z0-9.-]+$/;
export const preview2027=Object.freeze({...base,published:'2026-12-18',target:'CY2027',
 url:domain+'/sp-500-cy-2027-earnings-preview-analysts-expect-earnings-growth-of-16.4',
 earningsGrowth:16.4,revenueGrowth:9.9,netMargin:16.4});
export const previewText=p=>p.target+' · '+p.kind+' · 이익 성장률 '+p.earningsGrowth+'% · 매출 성장률 '+p.revenueGrowth+'% · 순이익률 '+p.netMargin+'%';
export const previewIdentity=p=>JSON.stringify([p.url,p.published,p.target,p.earningsGrowth,p.revenueGrowth,p.netMargin]);
export const previewKey=(p,urlHash,hash)=>'p15release'+p.published.replaceAll('-','')+'_fs'+p.target+'_'+urlHash.slice(0,12)+'_'+hash.slice(0,24);
export function validPreview(key,p,urlHash,hash){
 const parts=pattern.exec(p?.url);
 if(!parts||typeof p.url!=='string'||p.url.length>350||!isoDay(p.published)||p.published<=preview2027.published||
   p.target!=='CY'+parts[1]||![0,1].includes(+parts[1]-Number(p.published.slice(0,4)))||
   Object.keys(p).length!==Object.keys(base).length+8||!Object.keys(base).every(k=>p[k]===base[k]))return false;
 const at=Date.parse(p.retrievedAt);
 return Number.isFinite(at)&&new Date(at).toISOString()===p.retrievedAt&&p.published<=p.retrievedAt.slice(0,10)&&
  [p.receipt,urlHash,hash].every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h))&&
  [p.earningsGrowth,p.revenueGrowth,p.netMargin].every(n=>Number.isFinite(n)&&n>=-100)&&p.netMargin<=100&&
  key===previewKey(p,urlHash,hash);
}
export function previewLinks(html){
 const urls=new Set();
 for(const [,href] of html.matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["']/gi)){
  const url=(href.startsWith('/')?domain:'')+href.split(/[?#]/)[0].replace(/\/$/,'');
  const year=pattern.exec(url)?.[1];
  if(year&&year>='2027'&&url.length<=350&&url!==preview2027.url)urls.add(url);
 }
 return [...urls].slice(0,4);
}
export function parsePreview(url,html){
 const year=pattern.exec(url)?.[1];
 const check=v=>{if(!v)throw Error('annual-definition')};
 check(year&&html.includes('rel="canonical" href="'+url+'"'));
 const body=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
  .replace(/<[^>]+>/g,' ').replace(/&(?:amp|#38);/g,'&').replace(/&(?:nbsp|#160);/g,' ').replace(/\s+/g,' ');
 check(body.includes('S&P 500 CY '+year+' Earnings Preview'));
 const dates=[...body.matchAll(/Written by John Butters \| ([A-Z][a-z]{2} [0-9]{1,2}, 20\d\d)/g)];
 check(dates.length===1);
 const stamp=dates[0][1],published=new Date(stamp+' UTC').toISOString().slice(0,10);
 check(new Date(published).toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'short',day:'numeric'})===stamp);
 const field=regex=>{
  const matches=[...body.matchAll(regex)];
  check(matches.length===1&&matches[0][1]===year);
  return Number(matches[0][2]);
 };
 return {...base,target:'CY'+year,published,url,
  earningsGrowth:field(/estimated \(year-over-year\) earnings growth rate for CY (20\d\d) is (-?\d+(?:\.\d+)?)%/gi),
  revenueGrowth:field(/estimated \(year-over-year\) revenue growth rate for CY (20\d\d) is (-?\d+(?:\.\d+)?)%/gi),
  netMargin:field(/estimated net profit margin for the S&P 500 for (?:CY )?(20\d\d) is (-?\d+(?:\.\d+)?)%/gi)};
}
