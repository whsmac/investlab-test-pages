import {historyChunk} from './phase15-local-history-compare.mjs';
// B160: read-only secondary Yahoo archive; user-selected personal file only.
// No persisted price series, automatic requests, official settlement or roll claim.
import {byId,PERIODS} from './phase15-registry.mjs';
import {calendarStart,validDay} from './phase15-model.mjs';
export const NQ_YAHOO_SOURCE=Object.freeze({
 page:'https://github.com/Chief-rich/nasdaq100-data',
 url:'https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/704dfbb06607a7fa7c308dc5ab3368aa7a7e7602/data/nq_daily/history.csv',
 archiveCommit:'704dfbb06607a7fa7c308dc5ab3368aa7a7e7602',
 metadataUrl:'https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/main/data/nq_daily/meta.json',
 upstream:'Yahoo Finance NQ=F',
 receipt:Object.freeze({sha:'785fb386f4a41eb76de8823159383e6965c4b76c5d704ba9129441432d6947b4',bytes:119888,count:2010,first:'2019-01-02',last:'2026-12-24',retrievedOn:'2026-12-29',providerUpdatedAt:'2026-12-27T14:35:24Z',metaSha:'c9d2e033faa38541e24a0b4b787c9779785f1d1387be83c722be2dbb9b9d74f9',metaBytes:330}),
 audit:Object.freeze({duplicateDates:0,weekendRows:0,invalidOhlc:0,closeAdjDifferent:0,nonQuarterCloses:31,b151Overlap:15,b151Equal:10,b151Different:5,maxAbsDifference:747.5703125,merged:false,officialSettlement:false,rollMethodEstablished:false,rawRetained:false})
});
export const NQ_YAHOO_DEF=Object.freeze({...byId.get('nasdaq100_futures'),label:'Yahoo NQ=F 2차 일별 Close',kind:'level',cadence:'비정기',references:[],binding:{}});
const MAX=2_000_000,DAY=86400000,ms=d=>Date.parse(d+'T00:00:00Z');
const check=q=>{if(!q)throw Error('NQ 개인 CSV 판본 또는 형식 확인 실패');};
export function parseNqYahooCsv(text,asOf){
 check(typeof text==='string'&&text.length>0&&text.length<=MAX&&validDay(asOf));
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);if(lines.at(-1)==='')lines.pop();
 check(lines.shift()==='Date,Open,Close,High,Low,Volume,Adj Close'&&lines.length>=2);
 let prev='';return lines.map(line=>{
  const f=line.split(','),[date,...raw]=f;
  check(f.length===7&&validDay(date)&&date<=asOf&&date>prev&&![0,6].includes(new Date(ms(date)).getUTCDay())&&raw.every(x=>/^\d+(?:\.\d+)?$/.test(x)));
  const [open,value,high,low,volume,adjusted]=raw.map(Number);
  check([open,value,high,low,adjusted].every(x=>Number.isFinite(x)&&x>0)&&Number.isSafeInteger(volume)&&volume>=0&&low<=Math.min(open,value)&&high>=Math.max(open,value));
  prev=date;return {date,value,adjusted};
 });
}
export function nqYahooView(rows,p){
 check(rows.length>0&&PERIODS.some(x=>x.id===p));
 const latest=rows.at(-1),start=p==='1d'?(rows.at(-2)?.date??latest.date):calendarStart(latest.date,p);
 return {latest,points:rows.filter(r=>r.date>=start),change:null,status:(rows[0].date>start?'선택 기간 일부 관측점만 · ':'')+'제공 Close 관측점 · 월물 교체/조정·공식 정산 미확인 · 기간 수익률 미산출'};
}
export function createNqYahooReader({now=()=>new Date(),onChange=()=>{}}={}){
 let generation=0,state={status:'idle',message:'개인 원천 CSV 미선택',data:null};
 const publish=s=>{state=s;onChange();};
 function clear(){generation++;if(state.status!=='idle')publish({status:'idle',message:'개인 CSV 해제',data:null});}
 async function open(file){
  const g=++generation;publish({status:'loading',message:'개인 CSV 판본 확인 중…',data:null});
  try{
   const d=now(),day=new Date(d.getTime()+9*3600000).toISOString().slice(0,10),r=NQ_YAHOO_SOURCE.receipt;
   check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX);
   const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
   const rows=parseNqYahooCsv(new TextDecoder('utf-8',{fatal:true}).decode(bytes),day);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
   if(g!==generation)return;
   // Unknown editions are not assigned this source or displayed as its history.
   check(sha===r.sha&&file.size===r.bytes&&rows.length===r.count&&rows[0].date===r.first&&rows.at(-1).date===r.last);
   publish({status:'ready',message:'B160 원천 입수판 SHA 일치',data:{rows:rows.map(x=>({date:x.date,value:x.value,estimated:false,source:'Yahoo NQ=F · Chief-rich 2차 아카이브 제공 Close',sourceUrl:NQ_YAHOO_SOURCE.page})),readAt:d.toISOString(),day}});
  }catch{if(g===generation)publish({status:'error',message:'개인 CSV 형식 또는 B160 판본 불일치 · 새 판본 원천/마감 미대조',data:null});}
 }
 return {open,clear,nativeHistory(){return state.data?[historyChunk('nq-b160','exact-receipt',state.data.rows)]:[];},view(p){if(!state.data)return {status:state.status,message:state.message,summary:null,view:null};
  const {rows,day,readAt}=state.data,last=rows.at(-1).date;
  return {status:state.status,message:state.message,summary:{count:rows.length,first:rows[0].date,last,readAt,ageDays:Math.floor((ms(day)-ms(last))/DAY),officialSettlement:false,verifiedEdition:true},view:nqYahooView(rows,p)};
 },summary(){return state.data?'개인 2차 NQ 일별 Close '+state.data.rows.length+'행 · '+state.data.rows.at(-1).date+' 종료 · B160 해시 일치 · 온라인/공식 정산 아님':null;}};
}

// Hansuk public-chart repair: reuse the already recorded immutable public URL
// directly in this tab only if existing/account history is unavailable.
// No proxy, upstream access bypass, server/DB write or redistribution of CSV.
export function createPinnedNqDisplayRead({fetcher=globalThis.fetch,now=()=>new Date(),onChange=()=>{}}={}){
 const reader=createNqYahooReader({now,onChange});
 let started=false;
 return {nativeHistory:()=>reader.nativeHistory(),async read(existing=[]){
  if(started||existing.some(h=>h?.key==='nq-b160'&&h?.proof==='exact-receipt'&&h.rows?.length>60))return false;
  started=true;
  try{
   const response=await fetcher(NQ_YAHOO_SOURCE.url,{credentials:'omit',cache:'force-cache',redirect:'error',referrerPolicy:'no-referrer'});
   if(!response?.ok)return false;
   const bytes=await response.arrayBuffer();
   if(bytes.byteLength!==NQ_YAHOO_SOURCE.receipt.bytes)return false;
   await reader.open(new Blob([bytes],{type:'text/csv'}));
   return reader.nativeHistory().length===1;
  }catch{return false;}
 }};
}
