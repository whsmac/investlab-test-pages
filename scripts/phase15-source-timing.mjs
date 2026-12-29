// Public source status only. A release calendar or a matching secondary file does not set an observation.
import {isoDay} from '../src/market/phase15-account-daily.mjs';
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
  const record=audit.find(r=>r.feed===feed);
  const url=feed==='sentiment'?sentimentApi:'https://fred.stlouisfed.org/series/'+symbols[feed];
  try{
   const {body,retrievedAt,url:actual}=await load(url,850000);
   check(url===actual&&body.byteLength<=850000&&new Date(retrievedAt).toISOString()===retrievedAt);
   const text=new TextDecoder('utf-8',{fatal:true}).decode(body);
   if(feed==='sentiment'){
    const status=sentimentStatus(text,rows,retrievedAt);
    record.snapshot={...status,retrievedAt};
    if(status.tailAhead||!status.latestAgrees||status.differences)record.snapshotReview=true;
   }else{
    const info=fredStatus(feed,text,rows,retrievedAt);
    record.publication={...info,retrievedAt};
    // A difference in calendar dates can include weekends and holidays.
    if(info.alignment!=='agree')record.status='source-review';
    else if(info.day<meta.end&&record.status==='checked')record.status='source-through-prior-date';
   }
  }catch{record.metadataRetry=true;}
 }));
}
