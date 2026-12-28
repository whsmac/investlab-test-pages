// B149 FactSet public report factual extraction, private file only. Calendar
// target-year coordinates are not observation dates or a forecast revision series.
import {validDay} from './phase15-model.mjs';
export const FACTSET_ANNUAL_URL='https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf?mod=article_inline';
export const FACTSET_ANNUAL_RECEIPT=Object.freeze({pdfSha:'1ea4b59b513948923b8bc5c284d426277b372fa60494cbae1ea35c745e512226',pdfBytes:1007056,jsonSha:'abeff529e4a569dd65279098ec7343f9a670a814a093aa6a9e9d8aab86758d6a',jsonBytes:1905,reportDate:'2026-12-18',retrievedAt:'2026-12-28T14:41:07.774Z',firstYear:2016,lastYear:2027,years:12,reportedMargin:10,estimatedMargin:2,estimatedRevenueGrowth:2});
const MAX=200_000,check=ok=>{if(!ok)throw Error('FactSet 연간 공개 보고 사실 파일 형식 오류');};
export function parseFactSetAnnualFacts(text,day){
 check(typeof text==='string'&&text.length<=MAX&&validDay(day));const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_FACTSET_SP500_ANNUAL_V1'&&j.source===FACTSET_ANNUAL_URL&&j.publisher==='FactSet Research Systems Inc.'&&j.reportDate===FACTSET_ANNUAL_RECEIPT.reportDate&&j.reportDate<=day&&j.unit==='percent'&&Array.isArray(j.rows)&&j.rows.length===12);
 const rows=j.rows.map((r,i)=>{const year=2016+i;check(r&&r.year===year&&r.status===(year<=2025?'reported':'estimate')&&typeof r.netMarginPct==='number'&&Number.isFinite(r.netMarginPct)&&r.netMarginPct>=-100&&r.netMarginPct<=100&&(year<=2025?r.revenueGrowthPct===null:typeof r.revenueGrowthPct==='number'&&Number.isFinite(r.revenueGrowthPct)&&r.revenueGrowthPct>=-100));return {year,status:r.status,netMarginPct:r.netMarginPct,revenueGrowthPct:r.revenueGrowthPct};});
 return {reportDate:j.reportDate,rows};
}
export function createFactSetAnnualLocalReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 연간 보고 사실 파일 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();},clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 보고 자료 해제',readAt:null,data:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'보고 판본 및 실적/전망 분류 확인 중…',readAt:null,data:null});
  try{const day=new Date(now().getTime()+9*3600000).toISOString().slice(0,10);check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX);const b=await file.arrayBuffer();check(b.byteLength===file.size);const d=parseFactSetAnnualFacts(new TextDecoder('utf-8',{fatal:true}).decode(b),day);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');if(g!==gen)return;const r=FACTSET_ANNUAL_RECEIPT,verified=sha===r.jsonSha&&file.size===r.jsonBytes;
   publish({status:'ready',message:verified?'B149 확인한 공개 보고 사실 파일 일치':'연간 보고 파일 형식 확인 · 원천/판본 미대조',readAt:now().toISOString(),data:{...d,verified}});
  }catch{if(g===gen)publish({status:'error',message:'연간 보고 판본·대상연도·보고/전망·단위 확인 실패',readAt:null,data:null});}
 }
 return {open,clear,view(){return state;},summary(){return state.status==='ready'?'개인 FactSet 보고판 12개 대상연도 · '+state.data.reportDate+' 발표 · '+state.message+' · 기간별 전망 수정 이력 아님':null;}};
}
