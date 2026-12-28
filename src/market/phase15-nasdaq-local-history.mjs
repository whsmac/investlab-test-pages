import {historyChunk} from './phase15-local-history-compare.mjs';
// B146 personal-device source-file viewing. No fetch, persistence, current quote
// replacement or formal parity/collection flag. The source audit is metadata.
import {byId,PERIODS} from './phase15-registry.mjs';
import {validDay,periodView} from './phase15-model.mjs';
import {FRED_LOCAL_SOURCES,parseFredHistory,readFredNative} from './phase15-fred-local-history.mjs';
export const NASDAQ_TRADER_URL='https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt';
export const NASDAQ_FRED_URL='https://fred.stlouisfed.org/series/NASDAQCOM';
export const NASDAQ_FRED_FILE_URL='https://fred.stlouisfed.org/graph/fredgraph.csv?id=NASDAQCOM&cosd=2023-12-15&coed=2026-12-28';
export const NASDAQ_LOCAL_RECEIPTS=Object.freeze({
 trader:Object.freeze({sha:'2d53aac1f020f63dd8acaee7cfb59092c746e2dd0a088611b3f68f616d823b0a',bytes:56138,count:245,first:'2026-01-02',last:'2026-12-22',retrievedAt:'2026-12-28T14:00:59.499Z',source:NASDAQ_TRADER_URL}),
 fred:Object.freeze({...FRED_LOCAL_SOURCES.nasdaq.receipt,source:NASDAQ_FRED_FILE_URL})
});
export const NASDAQ_CROSSCHECK=Object.freeze({checkedOn:'2026-12-28',matched:245,first:'2026-01-02',last:'2026-12-22',different:0,fredLater:2});
const HEADER='"Date","N100","Financial100","Composite","Composite_Hi","Composite_Low","N100_Hi","N100_Low","Industrial","Bank","Insurance","Financial","Transportation","Telecom","Biotech","Computer","NasdaqTrades","Volume","DolVol","MktVal","Advances","Declines","Unchanged"';
const limit=2_000_000,check=(ok)=>{if(!ok)throw Error('나스닥 종합 원자료 형식 또는 검증 실패');};
const linesOf=s=>{check(typeof s==='string'&&s.length>0&&s.length<=limit);const lines=s.replace(/^\uFEFF/,'').split(/\r?\n/);if(lines.at(-1)==='')lines.pop();return lines;};
const number=s=>{check(/^\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s))&&Number(s)>0);return Number(s);};
const weekday=d=>![0,6].includes(new Date(d+'T00:00:00Z').getUTCDay());
export function parseNasdaqTrader(text,asOf){
 const lines=linesOf(text);check(validDay(asOf)&&lines.shift()===HEADER&&lines.length>1);
 const rows=[];let prev=null,year=null;
 for(const line of lines){
  const c=line.split(','),m=/^(\d{1,2})\/(\d{1,2})\/(\d{4}) 0:00:00$/.exec(c[0]);check(c.length===23&&m);
  const d=m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');
  check(validDay(d)&&weekday(d)&&d<=asOf&&(!prev||d>prev)&&(!year||year===m[3]));
  const value=number(c[3]);check(number(c[5])<=value&&value<=number(c[4]));
  rows.push({date:d,value,estimated:false,source:'Nasdaq Trader · Composite 종가',sourceUrl:m[3]==='2026'?NASDAQ_TRADER_URL:'https://www.nasdaqtrader.com/Trader.aspx?id=DailyMarketFiles'});prev=d;year=m[3];
 }
 return rows;
}
export function parseNasdaqFred(text,asOf){return parseFredHistory(text,'nasdaq',asOf);}
export function auditNasdaqOverlap(trader,fred){
 const a=new Map(trader.map(r=>[r.date,r.value])),b=new Map(fred.map(r=>[r.date,r.value])),start=trader[0]?.date,end=trader.at(-1)?.date;
 let matched=0,different=0,traderOnly=0,fredInteriorOnly=0,fredLater=0;const common=[];
 for(const [d,v] of a){if(!b.has(d)){traderOnly++;continue;}common.push(d);if(b.get(d)===v)matched++;else different++;}
 for(const d of b.keys())if(!a.has(d)){if(d>=start&&d<=end)fredInteriorOnly++;else if(d>end)fredLater++;}
 return {matched,different,traderOnly,fredInteriorOnly,fredLater,first:common[0]??null,last:common.at(-1)??null};
}
const validFile=f=>f&&typeof f.arrayBuffer==='function'&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=limit;
async function nativeFile(file,mode,day){
 if(mode==='fred')return {...await readFredNative(file,'nasdaq',day),mode};
 check(validFile(file));const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size&&bytes.byteLength<=limit);
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 const rows=parseNasdaqTrader(text,day);
 const rec=NASDAQ_LOCAL_RECEIPTS[mode],verified=sha===rec.sha&&file.size===rec.bytes&&rows.length===rec.count&&rows[0].date===rec.first&&rows.at(-1).date===rec.last;
 return {rows:verified?rows:rows.map(r=>({...r,source:'선택 TXT · Composite 형식 (원천 미대조)',sourceUrl:null})),verified,receipt:verified?rec:null,mode};
}
function graphData(native,validation,crosscheck){
 const def=byId.get('nasdaq'),periods=Object.fromEntries(PERIODS.map(({id})=>{const v=periodView(def,native.rows,id);return [id,{available:!!v.change,points:v.points.length,baseline:v.baseline??null,asOf:v.latest?.date??null}];}));
 return {rows:native.rows,summary:{mode:native.mode,verified:native.verified,validation,crosscheck,receipt:native.receipt,count:native.rows.length,first:native.rows[0].date,last:native.rows.at(-1).date,periods}};
}
export function createNasdaqLocalReader({onChange=()=>{},now=()=>new Date()}={}){
 let request=0,state={status:'idle',message:'나스닥 개인 장치 자료 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{request++;if(state.status!=='idle')publish({status:'idle',message:'나스닥 장치 파일 해제',readAt:null,data:null});};
 async function open(trader,fred){
  const id=++request;
  if(!trader&&!fred||trader&&!validFile(trader)||fred&&!validFile(fred)){publish({status:'error',message:'공식 원파일 TXT 또는 FRED CSV를 선택해 주세요 (각 2 MB 이하).',readAt:null,data:null});return;}
  publish({status:'loading',message:'장치 원파일 확인 중…',readAt:null,data:null});
  try{
   const at=now(),day=new Date(at.getTime()+9*3600000).toISOString().slice(0,10);
   const [a,b]=await Promise.all([trader?nativeFile(trader,'trader',day):null,fred?nativeFile(fred,'fred',day):null]);
   if(id!==request)return;
   let native=b||a,validation,crosscheck;
   if(a&&b){
    crosscheck=auditNasdaqOverlap(a.rows,b.rows);
    if(crosscheck.matched!==a.rows.length||crosscheck.different||crosscheck.traderOnly||crosscheck.fredInteriorOnly)throw Error('원천 겹침 불일치');
    validation='선택 파일 교차 일치 · 비교 구간 외 FRED 단독 관측';
   }else{
    check(native.verified);crosscheck=NASDAQ_CROSSCHECK;validation='B146 실제 확인 원파일 해시 일치';
   }
   const data={...graphData(native,validation,crosscheck),nativeSources:[a,b].filter(Boolean)};
   publish({status:'ready',message:validation+' · 개인 장치 그래프 (정기 수집·트래커 대조 아님)',readAt:at.toISOString(),data});
  }catch{if(id===request)publish({status:'error',message:'원파일 판본/형식 또는 두 파일의 종가 일치 확인 실패. 새 판본은 TXT와 CSV를 함께 선택해 주세요.',readAt:null,data:null});}
 }
 return {open,clear,nativeHistory(){return (state.data?.nativeSources||[]).map(x=>historyChunk(x.mode==='fred'?'fred-nasdaq':'nasdaq-trader',x.verified?'exact-receipt':'unverified',x.rows));},view(period){
  if(state.status!=='ready')return {status:state.status,message:state.message,readAt:null,summary:null,view:null};
  return {status:state.status,message:state.message,readAt:state.readAt,summary:state.data.summary,view:periodView(byId.get('nasdaq'),state.data.rows,period)};
 },summary(){const s=state.data?.summary;return state.status==='ready'&&s?'개인 장치 '+s.count+'거래일 · '+s.last+' 종료 · '+s.validation+' · 정기 수집 아님':null;}};
}
