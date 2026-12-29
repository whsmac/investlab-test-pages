// Public source status only. A release calendar or a matching secondary file does not set an observation.
import {isoDay} from '../src/market/phase15-account-daily.mjs';
import {httpIssueFields} from './phase15-source-gate.mjs';
const check=ok=>{if(!ok)throw Error('source-status')};
const symbols={hy:'BAMLH0A0HYM2',vixfred:'VIXCLS'};
export const sentimentApi='https://feargreedflow.com/api/fear-greed';
export function fredStatus(feed,text,rows,at){
 const id=symbols[feed],url='https://fred.stlouisfed.org/series/'+id;
 check(!!id&&text.includes('rel="canonical" href="'+url+'"')&&text.includes('"alternateName": "'+id+'"'));
 const [,day,value]=/(\d{4}-\d\d-\d\d):\s*<span class="series-meta-observation-value">([\d.]+)<\/span>/.exec(text)||[];
 const modified=/"dateModified":\s*"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d-0[56]:00)"/.exec(text)?.[1];
 check(isoDay(day)&&isoDay(modified?.slice(0,10))&&day<=modified.slice(0,10)&&Date.parse(modified)<=Date.parse(at)&&Number.isFinite(+value));
 const date=/<span class="updated-text text-link" title="([A-Za-z]{3} \d{1,2}, \d{4})">/.exec(text)?.[1];
 const next=date&&Number.isFinite(Date.parse(date+' UTC'))?new Date(Date.parse(date+' UTC')).toISOString().slice(0,10):null;
 const last=rows.at(-1);
 const alignment=day===last.date?+value===last.value?'agree':'value-review':day>last.date?'csv-behind':'page-behind';
 return {url,day,modified,nextReleaseDate:next,alignment};
}
export function sentimentStatus(text,rows,at){
 const {dates,values,asOf,indicators}=JSON.parse(text);
 check(Array.isArray(dates)&&Array.isArray(values)&&dates.length===values.length&&dates.length>0&&
  typeof asOf==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(asOf)&&Date.parse(asOf)<=Date.parse(at));
 const map=new Map();
 dates.forEach((d,i)=>{
  check(isoDay(d)&&(!i||d>dates[i-1])&&Number.isFinite(values[i])&&values[i]>=0&&values[i]<=100);
  map.set(d,values[i]);
 });
 const common=rows.filter(r=>map.has(r.date)),different=common.filter(r=>r.value!==map.get(r.date));
 const newYorkDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(asOf));
 const tail=dates.at(-1);
 // Component labels sometimes repeat a date or follow the UTC response day.
 // Inspect clocks only. Never derive the headline score or a market close from them.
 const components=[];
 const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
 for(const key of ['market_momentum_sp500','market_momentum_sp125','stock_price_strength','stock_price_breadth',
  'put_call_options','market_volatility_vix','market_volatility_vix_50','junk_bond_demand','safe_haven_demand']){
  const r=indicators?.[key];
  if(!r)continue;
  const d=r.dates?.at?.(-1);
  if(!Number.isSafeInteger(r.asOf)||r.asOf<=0||r.asOf>Date.parse(at)||!isoDay(d)||
   !Array.isArray(r.dates)||!Array.isArray(r.values)||r.dates.length!==r.values.length){
   components.push({key,invalid:true});continue;
  }
  const actual=ny.format(r.asOf);
  components.push({key,at:new Date(r.asOf).toISOString(),newYorkDay:actual,label:d,
   ahead:d>actual,repeated:d===r.dates.at(-2)});
 }
 return {url:sentimentApi,asOf,newYorkDay,tail,components,tailAhead:tail>newYorkDay,common:common.length,differences:different.length,
  lastDifference:different.at(-1)?.date??null,latestAgrees:rows.at(-1).value===map.get(rows.at(-1).date),finalCloseConfirmed:false};
}
export async function inspectSources(entries,audit,load){
 if(!load)return;
 await Promise.all([...entries.values()].filter(r=>r.feed in symbols||r.feed==='sentiment').map(async({feed,rows,meta})=>{
  // A preceding covered/retry row is not the actual CSV observation response.
  const record=audit.find(r=>r.feed===feed&&r.sourceUrl===meta.url&&r.retrievedAt===meta.retrievedAt);
  if(!record)return;
  const url=feed==='sentiment'?sentimentApi:'https://fred.stlouisfed.org/series/'+symbols[feed];
  let responseAt=null;
  try{
   const {body,retrievedAt,url:actual}=await load(url,850000);
   check(url===actual&&body.byteLength<=850000&&new Date(retrievedAt).toISOString()===retrievedAt);
   // A successful exact response can still fail definition/format review.
   // Preserve its own retrieval time, not the CSV timestamp or run time.
   responseAt=retrievedAt;
   const text=new TextDecoder('utf-8',{fatal:true}).decode(body);
   if(feed==='sentiment'){
    const status=sentimentStatus(text,rows,retrievedAt);
    record.snapshot={...status,retrievedAt};
    const through=meta.end<status.newYorkDay?meta.end:status.newYorkDay;
    record.componentWindows=componentAudit(text,through,entries.get("vix@"+meta.end)?.rows||[]);
    if(status.tailAhead||!status.latestAgrees||status.differences)record.snapshotReview=true;
   }else{
    const info=fredStatus(feed,text,rows,retrievedAt);
    record.publication={...info,retrievedAt};
    // A difference in calendar dates can include weekends and holidays.
    if(info.alignment!=='agree'&&record.status==='checked')record.status='source-review';
    else if(info.day<meta.end&&record.status==='checked')record.status='source-through-prior-date';
   }
  }catch(e){record.metadataRetry=true;record.metadataIssue={url,...(responseAt?{retrievedAt:responseAt}:{}),...httpIssueFields(e)};}
 }));
}

// Audit provider windows in integer hundredths. No imputation and no derived headline score.
function datedSeries(series,end){
 const {dates,values}=series;
 check(isoDay(end)&&Array.isArray(dates)&&Array.isArray(values)&&dates.length===values.length&&dates.length>0&&dates.length<=30000);
 const map=new Map();
 for(let i=0;i<dates.length;i++){
  const d=dates[i],v=values[i];
  check(isoDay(d)&&(!i||d>=dates[i-1]));
  if(d>end)continue;
  check(Number.isFinite(v)&&v>0&&(!map.has(d)||map.get(d)===v));
  map.set(d,v);
 }
 return map;
}
export function movingWindow(series,reported,width,end,peer=[]){
 check(Number.isInteger(width)&&width>=2&&width<=250);
 const src=datedSeries(series,end),target=datedSeries(reported,end);
 const dates=[...src.keys()];
 let matched=0,different=0,total=0,missing=0;
 const cents=dates.map(d=>{const scaled=src.get(d)*100;check(Math.abs(scaled-Math.round(scaled))<1e-6);return Math.round(scaled);});
 check(dates.length>=width);
 for(let i=0;i<dates.length;i++){
  total+=cents[i];
  if(i>=width)total-=cents[i-width];
  if(i+1<width)continue;
  const value=target.get(dates[i]);
  if(value===undefined)missing++;
  else if(Math.abs(total/(100*width)-value)<1e-7)matched++;
  else different++;
 }
 const sample=dates.slice(-width),last=sample.at(-1);
 const out={width,last,matched,different,missing,first:sample[0],providerMean:total/(100*width),publishedMean:target.get(last)??null};
 // Cboe and the component publisher may count different sessions.
 const other=peer.filter(r=>r.date<=last);
 const tail=other.slice(-width);
 if(tail.length!==width||tail.at(-1).date!==last)return out;
 check(other.every((r,i)=>isoDay(r.date)&&(!i||other[i-1].date<r.date)&&Number.isFinite(r.value)&&r.value>0));
 const values=new Map(other.map(r=>[r.date,Math.round(100*r.value)]));
 const later=new Set(tail.map(r=>r.date));
 const mean=days=>days.reduce((n,d)=>n+values.get(d),0)/(100*width);
 const common=sample.filter(d=>values.has(d));
 out.peer={nativeMean:mean([...later]),sameDatesMean:common.length===width?mean(sample):null,
  nativeOnly:[...later].filter(d=>!sample.includes(d)),providerOnly:sample.filter(d=>!later.has(d)),
  common:common.length,differingDates:common.filter(d=>values.get(d)!==Math.round(src.get(d)*100))};
 return out;
}
export function componentAudit(text,end,cboe){
 const {indicators:i}=JSON.parse(text),result={};
 for(const [key,raw,avg,width] of [['vix','market_volatility_vix','market_volatility_vix_50',50],['sp500','market_momentum_sp500','market_momentum_sp125',125]]){
  try{result[key]=movingWindow(i[raw],i[avg],width,end,key==='vix'?cboe:[]);}
  catch{result[key]={status:'window-review'};}
 }
 return result;
}
