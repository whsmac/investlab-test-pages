// B148: personal report-file viewing; no HTML insertion, script execution,
// provider fetch, DB, or replacement of the tracker/online current reading.
import {PERIODS,byId} from './phase15-registry.mjs';
import {validDay,periodView} from './phase15-model.mjs';
export const FED_PE_REPORT_URL='https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4';
export const FED_PE_REPORT_RECEIPT=Object.freeze({
 sha:'12baf1ae7e0dc2e081042729396fe8544e82cb64e56b5a5ea41103478aeead60',bytes:3322094,count:442,
 first:'1990-01-01',last:'2026-10-01',dataClose:'2026-10-28',retrievedAt:'2026-12-28T14:27:21.347Z',median:15.96
});
const MAX=12_000_000;
const check=ok=>{if(!ok)throw Error('Fed FSR 그림 1.4 원자료 형식 확인 실패');};
const ordinal=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
export function parseFedPeReport(text,asOf){
 check(typeof text==='string'&&text.length>0&&text.length<=MAX&&validDay(asOf));
 // Specific report figure only, strict inert string parsing, not DOM insertion.
 const anchors=[...text.matchAll(/<div\s+class="figure-accessible-version"\s+id="xfig1-4"\s*>/g)];
 check(anchors.length===1);
 const region=text.slice(anchors[0].index),end=region.indexOf('<div class="figure-accessible-version" id="xfig1-5">');
 check(end>0);const fig=region.slice(0,end);
 check(/<h5>Figure 1\.4\. S&amp;P 500 price-to-earnings ratio<\/h5>/.test(fig)&&
  /<span class="tableunit">Ratio<\/span>/.test(fig)&&fig.includes('expected earnings for 12 months ahead')&&
  fig.includes('last month of the series, which is reported as of the data close date')&&fig.includes('Source: LSEG, Institutional Brokers'));
 const tables=[...fig.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)];check(tables.length===1);
 const table=tables[0][1];check(/<thead>\s*<tr>\s*<th[^>]*>Date<\/th>\s*<th[^>]*>Forward Price-to-Earnings Ratio<\/th>\s*<\/tr>\s*<\/thead>/.test(table));
 const body=/<tbody>([\s\S]*?)<\/tbody>/.exec(table);check(!!body);
 const re=/<tr>\s*<th[^>]*>(\d{4}-\d{2}-\d{2})<\/th>\s*<td[^>]*>(\d+(?:\.\d+)?)<\/td>\s*<\/tr>/g;
 const matches=[...body[1].matchAll(re)];check(matches.length>1&&body[1].replace(re,'').trim()==='');
 const rows=[];let prev=null;
 for(const m of matches){
  const d=m[1],value=Number(m[2]);check(validDay(d)&&d.endsWith('-01')&&d<=asOf&&Number.isFinite(value)&&value>0&&(!prev||ordinal(d)===ordinal(prev)+1));
  rows.push({date:d,value,estimated:true,source:'Federal Reserve FSR · LSEG IBES NTM P/E',sourceUrl:FED_PE_REPORT_URL});prev=d;
 }
 const sorted=rows.map(x=>x.value).sort((a,b)=>a-b),mid=Math.floor(sorted.length/2),median=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 const declared=Number(/The median value is (\d+(?:\.\d+)?) ratio\./.exec(fig)?.[1]);check(Number.isFinite(declared)&&Math.abs(median-declared)<0.005000001);
 return {rows,declaredMedian:declared};
}
const localDef={...byId.get('sp500_forward_pe'),cadence:'월간',kind:'multiple',datePrecision:'month',references:[],binding:{}};
export const FED_PE_LOCAL_DEF=Object.freeze(localDef);
export function createFedPeLocalReader({onChange=()=>{},now=()=>new Date()}={}){
 let generation=0,state={status:'idle',message:'개인 보고서 HTML 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{generation++;if(state.status!=='idle')publish({status:'idle',message:'개인 보고서 해제',readAt:null,data:null});};
 async function open(file){
  const g=++generation;publish({status:'loading',message:'보고서 원판과 그림 1.4 확인 중…',readAt:null,data:null});
  try{
   const day=new Date(now().getTime()+9*3600000).toISOString().slice(0,10);
   check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX);
   const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
   const parsed=parseFedPeReport(new TextDecoder('utf-8',{fatal:true}).decode(bytes),day);
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(g!==generation)return;
   const r=FED_PE_REPORT_RECEIPT,verified=hash===r.sha&&file.size===r.bytes&&parsed.rows.length===r.count&&parsed.rows[0].date===r.first&&parsed.rows.at(-1).date===r.last&&parsed.declaredMedian===r.median;
   const rows=verified?parsed.rows:parsed.rows.map(v=>({...v,source:'선택 HTML 그림 1.4 형식 · 원천 미대조',sourceUrl:null}));
   publish({status:'ready',message:verified?'B148 실제 입수 원판 해시 일치':'그림 1.4 형식 확인 · 원천 및 동일 판본 미대조',
    readAt:now().toISOString(),data:{rows,declaredMedian:parsed.declaredMedian,verified}});
  }catch{if(g===generation)publish({status:'error',message:'보고서 HTML 또는 그림 1.4 원자료 확인 실패',readAt:null,data:null});}
 }
 return {open,clear,view(p){
  if(state.status!=='ready')return {status:state.status,message:state.message,readAt:null,summary:null,view:null};
  const {rows,declaredMedian,verified}=state.data;
  return {status:state.status,message:state.message,readAt:state.readAt,
   summary:{count:rows.length,first:rows[0].date,last:rows.at(-1).date,declaredMedian,verified,dataClose:verified?FED_PE_REPORT_RECEIPT.dataClose:null,periods:Object.fromEntries(PERIODS.map(({id})=>[id,!!periodView(localDef,rows,id).change]))},view:periodView(localDef,rows,p)};
 },summary(){const d=state.data;return state.status==='ready'?'개인 보고서 P/E '+d.rows.length+'월 · '+d.rows.at(-1).date.slice(0,7)+' 종료 · '+state.message+' · 정기 수집 아님':null;}};
}
