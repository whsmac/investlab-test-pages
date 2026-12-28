import {historyChunk} from './phase15-local-history-compare.mjs';
// B151 personal-file-only chart sources. No network, quote substitution,
// source freshness promotion, automated collection or acceptance.
import {byId,PERIODS} from './phase15-registry.mjs';
import {calendarStart,validDay,periodView} from './phase15-model.mjs';
const CNN_PAGE='https://github.com/Darthh/fear-and-greed-index-data';
const CNN_CSV='https://cdn.jsdelivr.net/gh/Darthh/fear-and-greed-index-data@main/data/fear-greed.csv';
const NQ_PAGE='https://trading-commodity.com/download/nq/';
const TERMS='https://trading-commodity.com/terms/';
export const NQ_SENTIMENT_SOURCES=Object.freeze({
 cnn_fear_greed:Object.freeze({page:CNN_PAGE,url:CNN_CSV,receipt:Object.freeze({sha:'7db1cca5e19dbeb2323a0a9c7b7ad54202b2a8bb82809272c0ae0ce54e3da897',bytes:30226,count:1296,first:'2021-06-15',last:'2026-08-14',retrievedAt:'2026-12-28T15:02:27.134Z',rawRepositoryMatched:true})}),
 nasdaq100_futures:Object.freeze({page:NQ_PAGE,terms:TERMS,receipt:Object.freeze({sha:'6dc83d4fb190c9067b8845c74e8279e14e4db268e8ea2236261f41f389dc97e7',bytes:1089,count:15,first:'2026-12-04',last:'2026-12-24',retrievedOn:'2026-12-28',retrievalTime:null,csvDownloaded:false,advertisedRows:6961})})
});
// B152 direct upstream's documented free CSV, distinct historical edition.
export const FEARGREEDFLOW_SOURCE=Object.freeze({page:'https://feargreedflow.com/data',url:'https://feargreedflow.com/api/fear-greed/csv',terms:'https://feargreedflow.com/terms',receipt:Object.freeze({sha:'24e98fb8130b4aa0a042543da7683c9514162c341b6dadf8f607bc993e6d5375',bytes:17354,count:752,first:'2023-12-28',last:'2026-12-28',retrievedAt:'2026-12-28T15:08:45.423Z',partialDay:'2026-12-28',historyCount:751,historyLast:'2026-12-24'})});
// B188 after US market close: provider asOf is a snapshot timestamp, not a final-close flag.
export const FEARGREEDFLOW_POSTCLOSE=Object.freeze({page:FEARGREEDFLOW_SOURCE.page,url:FEARGREEDFLOW_SOURCE.url,api:'https://feargreedflow.com/api/fear-greed',receipt:Object.freeze({sha:'0491294362fddbcd38227a157ebeae661608917221918fce4c30f41061f04e6c',bytes:17354,count:752,first:'2023-12-28',last:'2026-12-28',retrievedAt:'2026-12-28T21:42:14.586Z',providerAsOf:'2026-12-28T21:19:58+00:00',partialDay:'2026-12-28',historyCount:751,historyLast:'2026-12-24',jsonCsvMatched:752,finalCloseConfirmed:false})});
export const FEARGREEDFLOW_POSTCLOSE_COMPARE=Object.freeze({shared:752,matched:751,different:1,ratingMatched:752,newDatesAfterArchive:0,missingOldWithinOverlap:0,maxAbsDifference:0.8,merged:false});
export const FEARGREEDFLOW_COMPARE=Object.freeze({shared:657,matched:610,different:47,ratingMatched:656,newDatesAfterArchive:94,missingOldWithinOverlap:1,maxAbsDifference:9.1,merged:false});
const MAX=2_000_000,DAY=86400000;
const check=ok=>{if(!ok)throw Error('개인 원천 파일 형식 확인 실패');};
const ms=d=>Date.parse(d+'T00:00:00Z');
const weekday=d=>![0,6].includes(new Date(ms(d)).getUTCDay());
const within=(d,asOf,prev)=>validDay(d)&&weekday(d)&&d<=asOf&&(!prev||d>prev);
const band=v=>v<25?'Extreme Fear':v<45?'Fear':v<55?'Neutral':v<75?'Greed':'Extreme Greed';
const exactKeys=(o,expected)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===expected.slice().sort().join('|');
export function parseSentimentArchive(text,asOf){
 check(typeof text==='string'&&text.length>0&&text.length<=MAX&&validDay(asOf));
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);if(lines.at(-1)==='')lines.pop();
 check(lines.shift()==='date,value,rating'&&lines.length>1);
 const rows=[];let prev=null;
 for(const line of lines){
  const fields=line.split(','),[date,raw,rating]=fields,value=Number(raw);
  check(fields.length===3&&within(date,asOf,prev)&&/^\d+(?:\.\d)?$/.test(raw)&&Number.isFinite(value)&&value>=0&&value<=100&&rating===band(value));
  rows.push({date,value,rating,breakBefore:!!prev&&ms(date)-ms(prev)>4*DAY,estimated:false,source:'Darthh · Fear and Greed 공개 2차 아카이브',sourceUrl:CNN_PAGE});prev=date;
 }
 return rows;
}
export function compareSentimentEditions(archive,flow){
 const old=new Map(archive.map(x=>[x.date,x])),common=flow.filter(x=>old.has(x.date)),last=archive.at(-1)?.date;
 return {shared:common.length,matched:common.filter(x=>x.value===old.get(x.date).value).length,different:common.filter(x=>x.value!==old.get(x.date).value).length,ratingMatched:common.filter(x=>x.rating===old.get(x.date).rating).length,newDatesAfterArchive:flow.filter(x=>x.date>last).length,missingOldWithinOverlap:flow.filter(x=>x.date<=last&&!old.has(x.date)).length,maxAbsDifference:common.length?Math.round(Math.max(...common.map(x=>Math.abs(x.value-old.get(x.date).value)))*10)/10:null,merged:false};
}
export function parseNqPublicClose(text,asOf){
 check(typeof text==='string'&&text.length>0&&text.length<=MAX&&validDay(asOf));
 const j=JSON.parse(text);
 check(exactKeys(j,['format','source','sourceUrl','termsUrl','retrieval','sourcePublishedAt','instrument','basis','unit','rows','retrievedOn','retrievalTime'])&&j.format==='INVESTLAB_NQ_PUBLIC_CLOSE_EXTRACT_V1'&&j.source==='Trading-Commodity Guide'&&j.sourceUrl===NQ_PAGE&&j.termsUrl===TERMS&&j.retrieval==='public search-indexed HTML table; direct CSV blocked'&&j.sourcePublishedAt===null&&j.instrument==='CME E-mini Nasdaq-100 NQ'&&j.basis==='provider displayed front-month Close; roll date, settlement and adjustment not independently established'&&j.unit==='index points'&&validDay(j.retrievedOn)&&j.retrievedOn<=asOf&&j.retrievalTime===null&&Array.isArray(j.rows)&&j.rows.length>=2&&j.rows.length<=15);
 const rows=[];let prev=null;
 for(const r of j.rows){
  check(exactKeys(r,['date','close'])&&within(r.date,j.retrievedOn,prev)&&typeof r.close==='number'&&Number.isFinite(r.close)&&r.close>0&&Number.isSafeInteger(r.close*4));
  rows.push({date:r.date,value:r.close,estimated:false,source:'Trading-Commodity 공개 표 · 근월물 Close (보도)',sourceUrl:NQ_PAGE});prev=r.date;
 }
 return rows;
}
const nqDef=Object.freeze({...byId.get('nasdaq100_futures'),kind:'level',cadence:'비정기',references:[],binding:{},label:'NQ 근월물 Close 공개 표본'});
const cnnDef=Object.freeze({...byId.get('cnn_fear_greed'),references:[],binding:{},label:'공포·탐욕지수 · 2차 과거 아카이브'});
export const NQ_SENTIMENT_DEFS=Object.freeze({nasdaq100_futures:nqDef,cnn_fear_greed:cnnDef});
function viewFor(id,rows,p){
 if(id==='cnn_fear_greed')return periodView(cnnDef,rows,p);
 const latest=rows.at(-1),start=calendarStart(latest.date,p);
 return {latest,points:rows.filter(r=>r.date>=start),change:null,status:(rows[0].date>start?'선택 기간 일부 관측점만 · ':'')+'월물 교체·조정 기준 미확인 · 종가 점만 표시, 기간 등락 미산출'};
}
export function createNqSentimentReader(id,{now=()=>new Date(),onChange=()=>{}}={}){
 check(Object.hasOwn(NQ_SENTIMENT_SOURCES,id));
 const source=NQ_SENTIMENT_SOURCES[id];let generation=0,state={status:'idle',message:'개인 원천 파일 미선택',data:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{generation++;if(state.status!=='idle')publish({status:'idle',message:'개인 원천 파일 해제',data:null});};
 async function open(file){
  const g=++generation;publish({status:'loading',message:'개인 파일 판본 확인 중…',data:null});
  try{
   const d=now(),day=new Date(d.getTime()+9*3600000).toISOString().slice(0,10);
   check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX);
   const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
   const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
   const parsed=(id==='cnn_fear_greed'?parseSentimentArchive:parseNqPublicClose)(text,day);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(g!==generation)return;
   const matches=r=>sha===r.sha&&file.size===r.bytes&&parsed.length===r.count&&parsed[0].date===r.first&&parsed.at(-1).date===r.last;
   const postclose=id==='cnn_fear_greed'&&matches(FEARGREEDFLOW_POSTCLOSE.receipt);
   const upstream=postclose||id==='cnn_fear_greed'&&matches(FEARGREEDFLOW_SOURCE.receipt);
   const verified=upstream||matches(source.receipt),edition=postclose?'B188':upstream?'B152':verified?'B151':null;
   const reported=upstream?parsed.map(x=>({...x,source:'Feargreedflow · 공개 2차 일별 집계',sourceUrl:FEARGREEDFLOW_SOURCE.page})):verified?parsed:parsed.map(x=>({...x,source:'선택 개인 파일 형식 확인 · 원천 판본 미대조',sourceUrl:null}));
   // Latest provider row is potentially intraday; an unknown file cannot establish a final close either.
   const partial=id==='cnn_fear_greed'&&(upstream||!verified)?reported.at(-1):null,rows=partial?reported.slice(0,-1):reported;
   check(rows.length>0);
   publish({status:'ready',message:verified?edition+' 원천 보관판 해시 일치':'형식 확인 · 원천 판본 미대조',data:{rows,partial,edition,verified,readAt:d.toISOString(),day}});
  }catch{if(g===generation)publish({status:'error',message:'개인 파일 형식·날짜·값 확인 실패',data:null});}
 }
 return {open,clear,nativeHistory(){const d=state.data;return d?[historyChunk(id==='cnn_fear_greed'?(d.edition==='B188'?'cnn-b188':d.edition==='B152'?'cnn-b152':'cnn-b151'):'nq-b151',d.verified?'exact-receipt':'unverified',d.rows)]:[];},view(p){
  if(state.status!=='ready')return {status:state.status,message:state.message,summary:null,view:null};
  const {rows,partial,edition,verified,readAt,day}=state.data,latest=rows.at(-1),age=Math.floor((ms(day)-ms(latest.date))/DAY);
  return {status:state.status,message:state.message,summary:{count:rows.length,totalFileRows:rows.length+(partial?1:0),partial,edition,first:rows[0].date,last:latest.date,readAt,verified,ageDays:age,olderEdition:age>7,
   periods:Object.fromEntries(PERIODS.map(({id:p})=>[p,!!viewFor(id,rows,p).change]))},view:viewFor(id,rows,p)};
 },summary(){const d=state.data;return d?'개인 '+(id==='cnn_fear_greed'?'2차 아카이브 ':'공개 표본 ')+d.rows.length+' 과거행 · '+d.rows.at(-1).date+' 종료'+(d.partial?' · 마지막 행 별도(마감 미확인)':'')+' · '+state.message+' · 온라인 수집 아님':null;}};
}
