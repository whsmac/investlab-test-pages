import {historyChunk} from './phase15-local-history-compare.mjs';
// Personal device CSV reader: exact FRED series headers, no network, no DB,
// no publication of source data and no online collection/acceptance inference.
import {byId,PERIODS} from './phase15-registry.mjs';
import {validDay,periodView} from './phase15-model.mjs';
const source=(symbol,label,kind,receipt,additional=[])=>Object.freeze({symbol,label,kind,
 url:'https://fred.stlouisfed.org/series/'+symbol,
 fileUrl:'https://fred.stlouisfed.org/graph/fredgraph.csv?id='+symbol+'&cosd=2023-12-15&coed=2026-12-28',
 receipt:Object.freeze(receipt),additionalReceipts:Object.freeze(additional.map(Object.freeze))});
export const FRED_LOCAL_SOURCES=Object.freeze({
 nasdaq:source('NASDAQCOM','Nasdaq, Inc. via FRED','index',{sha:'51e1b0ccde5e83ab196f23cdb773b601a5e050e04a50e73dc34f92bee9ade2e7',bytes:16314,count:759,missing:29,first:'2023-12-15',last:'2026-12-24',retrievedAt:'2026-12-28T14:03:05.409Z'}),
 dow:source('DJIA','S&P Dow Jones Indices LLC via FRED','index',{sha:'3c1dbea8737517790db9851d5471c9204a5a8d503c5658302292eebfb6c943d6',bytes:15574,count:759,missing:31,first:'2023-12-15',last:'2026-12-24',retrievedAt:'2026-12-28T14:06:01.623Z'},[{sha:'183f1c1a38fbbe09afa1f303a1a769552df8ac0d40934604316d6233733bcde8',bytes:15606,count:760,missing:32,first:'2023-12-15',last:'2026-12-28',retrievedAt:'2026-12-29T00:30:48.648Z',batch:'B194'}]),
 sox:source('NASDAQSOX','Nasdaq, Inc. via FRED','index',{sha:'50edaaf2856089e3935efa0d3d8dabffa9593dc1ded4fd2242106e06a2aaa811',bytes:14964,count:759,missing:31,first:'2023-12-15',last:'2026-12-24',retrievedAt:'2026-12-28T14:06:03.191Z'}),
 hy_spread:source('BAMLH0A0HYM2','Ice Data Indices, LLC via FRED','rate',{sha:'6c08dbedb5866d48b8a429aa4ed93e5e6c3bcfad0e6d86a48962401a5b0e9651',bytes:12690,count:786,missing:7,first:'2023-12-26',last:'2026-12-23',retrievedAt:'2026-12-28T14:06:01.843Z'},[{sha:'f7063190f8b005b8ec19947aff18bd4fe070563e4f86f23cc56617ec48d1d476',bytes:12658,count:784,missing:7,first:'2023-12-29',last:'2026-12-24',retrievedAt:'2026-12-29T00:30:46.568Z',batch:'B194'}])
});
const check=ok=>{if(!ok)throw Error('FRED 원파일 형식/기준일 오류');};
const LIMIT=2_000_000;
export function parseFredHistory(text,id,asOf){
 const spec=FRED_LOCAL_SOURCES[id];check(Object.hasOwn(FRED_LOCAL_SOURCES,id)&&validDay(asOf)&&typeof text==='string'&&text.length>0&&text.length<=LIMIT);
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);if(lines.at(-1)==='')lines.pop();
 check(lines.shift()==='observation_date,'+spec.symbol&&lines.length>1);
 let prev=null,missing=0,weekend=0;const rows=[];
 for(const line of lines){
  const c=line.split(','),d=c[0];check(c.length===2&&validDay(d)&&d<=asOf&&(!prev||d>prev));prev=d;
  if(c[1]===''||c[1]==='.'){missing++;continue;}
  const v=Number(c[1]),nonTrading=[0,6].includes(new Date(d+'T00:00:00Z').getUTCDay());
  check(/^\d+(?:\.\d+)?$/.test(c[1])&&Number.isFinite(v)&&(spec.kind==='rate'?v>=0:v>0)&&(!nonTrading||spec.kind==='rate'));
  if(nonTrading)weekend++;
  rows.push({date:d,value:v,estimated:false,source:spec.label+' · '+spec.symbol,sourceUrl:spec.url});
 }
 check(rows.length>1);return {rows,missing,weekend};
}
export async function readFredNative(file,id,day){
 check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=LIMIT);
 const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 const parsed=parseFredHistory(new TextDecoder('utf-8',{fatal:true}).decode(bytes),id,day),spec=FRED_LOCAL_SOURCES[id];
 const rec=[spec.receipt,...spec.additionalReceipts].find(r=>hash===r.sha&&file.size===r.bytes&&parsed.rows.length===r.count&&parsed.missing===r.missing&&parsed.rows[0].date===r.first&&parsed.rows.at(-1).date===r.last);
 const verified=!!rec;
 return {...parsed,rows:verified?parsed.rows:parsed.rows.map(r=>({...r,source:'선택 CSV · '+FRED_LOCAL_SOURCES[id].symbol+' 형식 (원천 미대조)',sourceUrl:null})),verified,receipt:verified?rec:null};
}
export function createFredLocalReader(id,{onChange=()=>{},now=()=>new Date()}={}){
 check(Object.hasOwn(FRED_LOCAL_SOURCES,id));let generation=0,state={status:'idle',message:'개인 장치 CSV 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{generation++;if(state.status!=='idle')publish({status:'idle',message:'장치 CSV 해제',readAt:null,data:null});};
 async function open(file){
  const g=++generation;publish({status:'loading',message:'장치 CSV 형식과 판본 확인 중…',readAt:null,data:null});
  try{
   const at=now(),day=new Date(at.getTime()+9*3600000).toISOString().slice(0,10),data=await readFredNative(file,id,day);if(g!==generation)return;
   const message=data.verified?(data.receipt.batch??'B146')+' 실제 입수 판본 해시 일치':'선택 파일 형식 확인 · 확인 판본/원천 인증 미확인';
   publish({status:'ready',message,readAt:at.toISOString(),data});
  }catch{if(g===generation)publish({status:'error',message:'해당 지표 원자료 CSV 형식 또는 날짜/값 확인 실패',readAt:null,data:null});}
 }
 return {open,clear,nativeHistory(){return state.data?[historyChunk('fred-'+id+(state.data.receipt?.batch==='B194'?'-b194':''),state.data.verified?'exact-receipt':'unverified',state.data.rows)]:[];},view(period){
  if(state.status!=='ready')return {status:state.status,message:state.message,readAt:null,summary:null,view:null};
  const {rows,missing,weekend,verified,receipt}=state.data,def=byId.get(id);
  const periods=Object.fromEntries(PERIODS.map(({id:p})=>[p,!!periodView(def,rows,p).change]));
  return {status:state.status,message:state.message,readAt:state.readAt,summary:{count:rows.length,missing,weekend,first:rows[0].date,last:rows.at(-1).date,verified,receipt,periods},view:periodView(def,rows,period)};
 },summary(){if(state.status!=='ready')return null;return '개인 장치 CSV '+state.data.rows.length+'관측일 · '+state.data.rows.at(-1).date+' 종료 · '+state.message+' · 정기 수집 아님';}};
}
