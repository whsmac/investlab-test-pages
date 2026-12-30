// H.4.1 Table 1 week averages. The existing Wednesday stock series keeps its own identity.
import {isoDay} from './phase15-account-daily.mjs';
const WEEK=7*86400000;
export const START='2023-12-06',BASE='2026-12-23';
export const WEEKLY=Object.freeze({
 WRESBAL:Object.freeze({id:'bank_reserves',series:'지급준비금 주간 일평균 · H.4.1 / FRED WRESBAL',
  overlap:'2f078ae369863af2af03427fbcc392e08484ec35cceefa0a7ad82e8e24976d89',
  baseline:'07c1921664a72171b426a69ec1a2c26e907f409a909d0b08cc4ec53fd47b0d6a'}),
 WTREGEN:Object.freeze({id:'tga',series:'미 재무부 일반계정 주간 일평균 · H.4.1 / FRED WTREGEN',
  overlap:'755b9fec83799d120a1f3be96284f05d6453c354462572fbdc352af156c12610',
  baseline:'a185046091404688ed4ea96c2e654a796758b6a61e241a538b7c0cf2e3cebf42'})
});
const check=x=>{if(!x)throw Error('invalid-weekly')};
export function weeklyUrl(symbol,end,delta=false){
 check(Object.hasOwn(WEEKLY,symbol)&&isoDay(end)&&end>BASE);
 return 'https://fred.stlouisfed.org/graph/fredgraph.csv?id='+symbol+'&cosd='+(delta?'2026-12-16':'2023-12-01')+'&coed='+end;
}
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
export const weeklyKey=(symbol,last,sha)=>'p15week_'+symbol+'_'+last.replaceAll('-','')+'_'+sha.slice(0,24);
export const baselineKey=symbol=>weeklyKey(symbol,BASE,WEEKLY[symbol].baseline);
export const weeklyIdentity=(symbol,rows)=>JSON.stringify([symbol,rows]);
const validRow=(r,end)=>Array.isArray(r)&&r.length===2&&isoDay(r[0])&&r[0]>=START&&r[0]<end&&
 new Date(r[0]).getUTCDay()===3&&Number.isSafeInteger(r[1])&&r[1]>0;
const validRetrieval=(at,end)=>typeof at==='string'&&Number.isFinite(Date.parse(at))&&
 new Date(at).toISOString()===at&&at.slice(0,10)>=end;
export function validWeekRecord(key,p,sha){
 if(!p||p.format!=='P15_WEEK_1'||!Object.hasOwn(WEEKLY,p.symbol)||!Array.isArray(p.rows)||!isoDay(p.end)||p.end<=BASE)return false;
 const {symbol,rows}=p;
 if(p.scope!=='private-descriptive-only'||!(p.url===weeklyUrl(symbol,p.end)||rows.length===1&&p.url===weeklyUrl(symbol,p.end,true))||!validRetrieval(p.retrievedAt,p.end)||p.published!==null||
    !/^[a-f0-9]{64}$/.test(p.receipt)||!rows.every(r=>validRow(r,p.end)))return false;
 if(!(rows.length===160&&sha===WEEKLY[symbol].baseline||rows.length===1&&rows[0][0]>BASE))return false;
 return key===weeklyKey(symbol,rows.at(-1)[0],sha);
}
export async function parseWeekly(symbol,response,end,delta=false){
 const {body,retrievedAt,url}=response;
 check(url===weeklyUrl(symbol,end,delta)&&validRetrieval(retrievedAt,end)&&body.byteLength>0&&body.byteLength<200000);
 const text=new TextDecoder('utf-8',{fatal:true}).decode(body);
 const lines=text.trimEnd().split(/\r?\n/);
 check(lines.shift()==='observation_date,'+symbol);
 const rows=[];let last='',gaps=0;
 for(const line of lines){
  const parts=line.split(','),[d,raw]=parts;
  check(parts.length===2&&isoDay(d)&&d>last&&d<=end&&new Date(d).getUTCDay()===3);
  last=d;
  if(raw===''||raw==='.'){gaps++;continue;}
  check(/^[1-9]\d*$/.test(raw)&&validRow([d,+raw],end));
  rows.push([d,+raw]);
 }
 const base=rows.filter(r=>r[0]<=BASE);
 check(base.length===(delta?2:160)&&await digest(weeklyIdentity(symbol,base))===WEEKLY[symbol][delta?'overlap':'baseline']);
 const documents=[],receipt=await digest(text);
 for(const batch of [...(delta?[]:[base]),...rows.slice(base.length).map(r=>[r])]){
  const sha=await digest(weeklyIdentity(symbol,batch));
  const key=weeklyKey(symbol,batch.at(-1)[0],sha);
  const payload={format:'P15_WEEK_1',scope:'private-descriptive-only',symbol,rows:batch,url,end,retrievedAt,published:null,receipt};
  check(validWeekRecord(key,payload,sha));
  documents.push({document_key:key,payload});
 }
 return {documents,latest:rows.at(-1)[0],gaps:Math.max(gaps,1+(Date.parse(rows.at(-1)[0])-Date.parse(rows[0][0]))/WEEK-rows.length)};
}
export async function decodeWeek(doc,now){
 const p=doc.payload;
 check(doc.revision===1&&Array.isArray(p?.rows)&&p.rows.length<=160&&Date.parse(p.retrievedAt)<=now);
 const sha=await digest(weeklyIdentity(p.symbol,p.rows));
 check(validWeekRecord(doc.document_key,p,sha));
 return p;
}
// Keep one summary per series. Conflicting weekly vintages stay in storage, outside the graph.
export function weeklySummaries(packets){
 const results=[];
 for(const [symbol,spec] of Object.entries(WEEKLY)){
  const map=new Map();
  for(const p of packets)if(p.symbol===symbol)for(const [asOf,value] of p.rows){
   const previous=map.get(asOf);
   if(previous===null||previous&&previous.value!==value){map.set(asOf,null);continue;}
   map.set(asOf,{id:spec.id,series:spec.series,file:symbol+'.csv',unit:'USD 백만',kind:'관측',asOf,value,
    published:null,retrievedAt:p.retrievedAt,url:p.url});
  }
  const history=[...map.values()].filter(Boolean).sort((a,b)=>a.asOf.localeCompare(b.asOf));
  if(history.length)results.push({...history.at(-1),weekly:history,series:spec.series+(map.size>history.length?' · 정정 대조 중인 주 제외':'')});
 }
 return results;
}
export function weekDue(symbol,known,end){
 if(!known.has(baselineKey(symbol)))return true;
 // Poll on the day after each observation or until a delayed/missing week arrives.
 const dates=new Set([...known].filter(k=>k.startsWith('p15week_'+symbol+'_')).map(k=>k.split('_')[2]));
 for(let d=Date.parse(BASE)+WEEK;d<Date.parse(end);d+=WEEK){
  if(!dates.has(new Date(d).toISOString().slice(0,10).replaceAll('-','')))return true;
 }
 return false;
}
