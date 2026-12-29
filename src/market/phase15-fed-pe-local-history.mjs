// B148: personal report-file viewing; no HTML insertion, script execution,
// provider fetch, DB, or replacement of the tracker/online current reading.
import {PERIODS,byId} from './phase15-registry.mjs';
import {periodView} from './phase15-model.mjs';
import {FED_PE_REPORT_URL,FED_PE_REPORT_RECEIPT,parseFedPeReport,baseEdition} from './phase15-account-fsr.mjs';
export {FED_PE_REPORT_URL,FED_PE_REPORT_RECEIPT,parseFedPeReport};
const MAX=12_000_000;
const check=ok=>{if(!ok)throw Error('보고서 확인 실패')};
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
 return {open,clear,reference(){
  return state.data?.verified?baseEdition(state.data.rows):null;
 },view(p){
  if(state.status!=='ready')return {status:state.status,message:state.message,readAt:null,summary:null,view:null};
  const {rows,declaredMedian,verified}=state.data;
  return {status:state.status,message:state.message,readAt:state.readAt,
   summary:{count:rows.length,first:rows[0].date,last:rows.at(-1).date,declaredMedian,verified,dataClose:verified?FED_PE_REPORT_RECEIPT.dataClose:null,periods:Object.fromEntries(PERIODS.map(({id})=>[id,!!periodView(localDef,rows,id).change]))},view:periodView(localDef,rows,p)};
 },summary(){const d=state.data;return state.status==='ready'?'개인 보고서 P/E '+d.rows.length+'월 · '+d.rows.at(-1).date.slice(0,7)+' 종료 · '+state.message+' · 정기 수집 아님':null;}};
}
