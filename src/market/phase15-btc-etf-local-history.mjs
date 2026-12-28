import {FARSIDE_B174,b147FarsideWindowFlags,btcTrailingUnconfirmedDates} from './phase15-btc-farside-audit.mjs';
import {historyChunk} from './phase15-local-history-compare.mjs';
// B147: documented public API, explicit one-time/personal device read only.
// Never promote the reported alternative to the tracker or recurring data feed.
import {PERIODS} from './phase15-registry.mjs';
import {calendarStart,validDay} from './phase15-model.mjs';
export const BTC_ETF_HISTORY_URL='https://www.coinboss.com/api/etf/flows?asset=BTC';
export const BTC_ETF_HISTORY_DOC='https://www.coinboss.com/api-docs/reference/etf-flows';
export const BTC_ETF_HISTORY_RECEIPT=Object.freeze({
 sha:'bfc5018223da8443d31190f3470192a7ec5548c893e0c5438a8482d5371e3744',bytes:47959,count:758,
 first:'2024-01-11',last:'2026-12-24',retrievedAt:'2026-12-28T14:21:11.779Z',weekdayMissing:13,zeroRows:16
});
export const BTC_ETF_HISTORY_SAMPLE=Object.freeze({checkedOn:'2026-12-28',matched:15,different:0,first:'2024-01-11',last:'2026-12-24',fullSeriesEqual:false,aggregateMismatch:true});
const limit=2_000_000, DAY=86400000, check=ok=>{if(!ok)throw Error('BTC ETF 원자료 형식/판본 오류');};
const ms=d=>Date.parse(d+'T00:00:00Z'),date=n=>new Date(n).toISOString().slice(0,10);
const weekday=d=>![0,6].includes(new Date(ms(d)).getUTCDay());
const equal=(a,b)=>Math.abs(a-b)<=1e-6;
const countGap=(rows,start,end)=>{
 const days=new Set(rows.map(r=>r.date));let missing=0;
 for(let n=ms(start);n<=ms(end);n+=DAY){const d=date(n);if(weekday(d)&&!days.has(d))missing++;}
 return missing;
};
export function parseCoinBossBtcHistory(text,asOf){
 check(typeof text==='string'&&text.length<=limit&&validDay(asOf));
 const j=JSON.parse(text);check(j&&j.success===true&&j.asset==='BTC'&&j.unit==='million_usd'&&Array.isArray(j.data)&&
  j.data.length>=2&&j.data.length<=10000&&j.count===j.data.length&&j.days===j.data.length);
 const rows=[];let prior=null,zeroRows=0,cumulative=0;
 for(const r of j.data){
  check(r&&validDay(r.date)&&weekday(r.date)&&r.date>='2024-01-11'&&r.date<=asOf&&(!prior||r.date>prior)&&
   typeof r.flow==='number'&&Number.isFinite(r.flow)&&Number.isFinite(r.cum));
  cumulative+=r.flow;
  // The endpoint is the full edition (not a truncated days=N response).
  check(Number.isFinite(cumulative)&&equal(cumulative,r.cum));
  rows.push({date:r.date,value:r.flow,source:'CoinBoss 공개 API · US spot BTC ETF 순유입 집계',sourceUrl:BTC_ETF_HISTORY_DOC,estimated:false});
  if(r.flow===0)zeroRows++;
  prior=r.date;
 }
 const last=rows.at(-1);
 check(rows[0].date==='2024-01-11'&&j.latest?.date===last.date&&j.latest.flow===last.value&&Number.isFinite(j.latest.cum_total)&&equal(cumulative,j.latest.cum_total));
 return {rows,zeroRows,weekdayMissing:countGap(rows,rows[0].date,last.date)};
}
// Source-reported days only. Do not create weekend/holiday zeros, infer coverage,
// convert flow to a price return, use cumulative/AUM instead of the flow field,
// or treat a partial date range as the complete period.
export function btcEtfObservedWindow(rows,p,{exactReceipt=false}={}){
 check(Array.isArray(rows)&&PERIODS.some(v=>v.id===p)&&rows.length>=2);
 const last=rows.at(-1),boundary=calendarStart(last.date,p),start=date(ms(boundary)+DAY);
 const sourceRows=rows.filter(r=>r.date>=start),coversStart=start>=rows[0].date;
 const flags=b147FarsideWindowFlags(sourceRows,exactReceipt),pending=btcTrailingUnconfirmedDates(rows),held=new Set([...flags.sourceHeld,...pending]);
 // Keep the immutable CoinBoss receipt intact. Do not draw all-blank Farside
 // cross-check dates as observed zero-flow points; no fill or interpolation.
 const points=sourceRows.filter(r=>!held.has(r.date)),missing=countGap(sourceRows,start,last.date);
 return {latest:last,latestPending:pending.includes(last.date),pendingDates:pending,points,change:null,flow:null,start,end:last.date,coversStart,missing,sourceRowCount:sourceRows.length,sourceHeld:sourceRows.filter(r=>held.has(r.date)).length,differentProvider:flags.differentProvider.length,
  observedTotal:coversStart&&points.length?points.reduce((n,r)=>n+r.value,0):null,
  status:!points.length?'유효 관측행 없음 · 합계 미표시':coversStart?'표시 관측행 합계 · 전체 기간 완전성 미판정':'상장 시작 이전 원자료 없음 · 전체 기간 합계 미표시'};
}
export function createBtcEtfHistoryReader({onChange=()=>{},now=()=>new Date(),fetcher=(...args)=>fetch(...args)}={}){
 let generation=0,controller=null,state={status:'idle',message:'개인 조회 미실행',data:null,readAt:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{generation++;controller?.abort();controller=null;if(state.status!=='idle')publish({status:'idle',message:'장치 자료 해제',data:null,readAt:null});};
 async function run(mode,file){
  controller?.abort();const g=++generation;controller=mode==='api'?new AbortController():null;
  publish({status:'loading',message:'원자료 조회/검증 중…',data:null,readAt:null});
  try{
   const at=now(),day=new Date(at.getTime()+9*3600000).toISOString().slice(0,10);
   let bytes;
   if(mode==='api'){
    const res=await fetcher(BTC_ETF_HISTORY_URL,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
    check(res.ok&&/^application\/json\b/i.test(res.headers.get('content-type')||'')&&!(Number(res.headers.get('content-length'))>limit));
    bytes=await res.arrayBuffer();
   }else{check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=limit);bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);}
   check(bytes.byteLength>0&&bytes.byteLength<=limit);
   const raw=parseCoinBossBtcHistory(new TextDecoder('utf-8',{fatal:true}).decode(bytes),day);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   const same=sha===BTC_ETF_HISTORY_RECEIPT.sha&&bytes.byteLength===BTC_ETF_HISTORY_RECEIPT.bytes;
   if(g!==generation)return;
   const verified=same||mode==='api';
   const rows=verified?raw.rows:raw.rows.map(r=>({...r,source:'선택 JSON · BTC ETF 형식 (원천 미대조)',sourceUrl:null}));
   publish({status:'ready',message:same?'B147 확인한 원판 해시 일치':mode==='api'?'문서화 공개 API 1회 직접 응답 · 트래커 미대조':'선택 JSON 형식 확인 · 원천/판본 미대조',
    readAt:now().toISOString(),data:{...raw,rows,same,mode,verified}});
  }catch{if(g===generation)publish({status:'error',message:'원천 응답 또는 파일 확인 실패 · 값 표시하지 않음',readAt:null,data:null});}
  finally{if(g===generation)controller=null;}
 }
 return {open:file=>run('file',file),load:()=>run('api'),clear,nativeHistory(){const d=state.data;return d?[historyChunk('btc-b147',d.same?'exact-receipt':d.mode==='api'&&d.verified?'direct-api':'unverified',d.rows)]:[];},view(p){
  if(state.status!=='ready')return {...state,data:null,summary:null,view:null};
  const d=state.data,rows=d.rows;
  return {status:state.status,message:state.message,readAt:state.readAt,summary:{count:rows.length,first:rows[0].date,last:rows.at(-1).date,
   zeroRows:d.zeroRows,weekdayMissing:d.weekdayMissing,same:d.same,verified:d.verified,mode:d.mode,farsideAudit:d.same?FARSIDE_B174:null,sourceHeld:d.same?FARSIDE_B174.allBlankCommonRows:0,periods:Object.fromEntries(PERIODS.map(({id})=>[id,btcEtfObservedWindow(rows,id).coversStart]))},
   view:btcEtfObservedWindow(rows,p,{exactReceipt:d.same})};
 },summary(){return state.status==='ready'?'개인 장치 BTC ETF '+state.data.rows.length+'관측일 · '+state.data.rows.at(-1).date+' 원천 행 종료'+(btcTrailingUnconfirmedDates(state.data.rows).length?' (최신 0행 확인 보류)':'')+' · '+state.message+' · 정기 수집 아님':null;}};
}
