// B175: a private exact receipt. Historical target quarters and forecast
// publication vintages are separate coordinates; never rewrite B149 or the tracker.
import {validDay} from './phase15-model.mjs';
const base='/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/';
export const FACTSET_QUARTERLY_SOURCES=Object.freeze({
 oct:'https://advantage.factset.com'+base+'EarningsInsight_102326.pdf',
 nov:'https://insight.factset.com'+base+'EarningsInsight_112026.pdf',
 dec11:'https://go.factset.com'+base+'EarningsInsight_121126.pdf',
 dec18:'https://go.factset.com'+base+'EarningsInsight_121826.pdf'
});
export const FACTSET_QUARTERLY_RECEIPT=Object.freeze({
 jsonSha:'a8f1ff10bbf8ad63b33f0d0e3db52f8715f5e0db6e0b3d5d9f628ee480dfff61',jsonBytes:5064,recordedAt:'2026-12-28T19:12:11.267Z',
 first:'2021-Q4',last:'2026-Q3',quarterReportDate:'2026-10-23',quarters:20,reported:19,blended:1,laterMarginReports:2,priorRevenueForecasts:4,
 actualTrackerCompared:0,exactOnlineConnected:false,formalAccepted:0,announcedSkipDates:Object.freeze(['2026-12-25','2027-01-01']),announcedNextReport:'2027-01-08'
});
const MAX=100000,check=ok=>{if(!ok)throw Error('FactSet 분기 보고판/판본 형식 불일치');};
const targetQuarter=n=>Math.floor(n/4)+'-Q'+(n%4+1);
const pct=x=>typeof x==='number'&&Number.isFinite(x)&&x>=-100&&x<=100;
const rev=x=>typeof x==='number'&&Number.isFinite(x)&&x>=-100;
const periods=Object.freeze({'6m':3,'1y':5,'3y':13});
const sourceMatch=(s)=>s&&Object.keys(s).length===4&&Object.entries(FACTSET_QUARTERLY_SOURCES).every(([k,v])=>s[k]===v);
export function parseFactSetQuarterlyFacts(text,day){
 check(typeof text==='string'&&text.length<=MAX&&validDay(day));
 const j=JSON.parse(text),d=FACTSET_QUARTERLY_RECEIPT,q=j.quarterly;
 check(j?.format==='INVESTLAB_FACTSET_SP500_QUARTERLY_REVISIONS_V1'&&j.publisher==='FactSet Research Systems Inc.'&&j.index==='S&P 500'&&j.unit==='percent'&&j.recordedAt===d.recordedAt&&sourceMatch(j.sources));
 check(q?.reportDate===d.quarterReportDate&&q.source==='oct'&&q.page===3&&q.latestReportingCompaniesPct===24&&q.reportDate<=day&&Array.isArray(q.rows)&&q.rows.length===20);
 const rows=q.rows.map((r,i)=>{
  check(r?.quarter===targetQuarter(2021*4+3+i)&&r.status===(i===19?'blended':'reported')&&pct(r.netMarginPct));
  return {quarter:r.quarter,status:r.status,netMarginPct:r.netMarginPct};
 });
 check(Array.isArray(j.laterMargins)&&j.laterMargins.length===2);
 const laterMargins=j.laterMargins.map((r,i)=>{
  check(r?.quarter===['2025-Q3','2026-Q3'][i]&&r.reportDate==='2026-12-18'&&r.reportDate<=day&&r.source==='dec18'&&r.page===22&&r.status==='reported-finality-unverified'&&pct(r.netMarginPct));
  return {...r};
 });
 const coords=[
  ['2026-09-30','2026-11-20','nov',22,'retrospective-reference'],
  ['2026-10-23','2026-10-23','oct',null,'report-date'],
  ['2026-11-20','2026-11-20','nov',22,'report-date'],
  ['2026-12-11','2026-12-11','dec11',15,'report-date']
 ];
 check(Array.isArray(j.revenueForecasts)&&j.revenueForecasts.length===coords.length);
 const revenueForecasts=j.revenueForecasts.map((r,i)=>{
  const [asOf,reportDate,source,page,basis]=coords[i];
  check(r?.target==='CY2027'&&r.asOf===asOf&&r.reportDate===reportDate&&reportDate<=day&&r.source===source&&r.page===page&&r.basis===basis&&r.status==='estimate'&&rev(r.revenueGrowthPct));
  return {...r};
 });
 return {rows,reportDate:q.reportDate,laterMargins,revenueForecasts};
}
export function factSetQuarterWindow(rows,period){
 const count=periods[period];
 return count?{supported:true,rows:rows.slice(-count)}:{supported:false,rows:[]};
}
// Only a previously verified B149 receipt can supplement the latest report row;
// do not persist or copy B149 values. Never infer earlier net margins from EPS.
export function factSetRevenueRevisions(data,annualState){
 const rows=data.revenueForecasts.slice(),a=annualState?.data;
 if(annualState?.status==='ready'&&a?.verified===true&&a.reportDate==='2026-12-18'&&Array.isArray(a.rows)){
  const last=a.rows.find(r=>r.year===2027&&r.status==='estimate');
  if(last&&rev(last.revenueGrowthPct)&&pct(last.netMarginPct))rows.push({target:'CY2027',asOf:a.reportDate,reportDate:a.reportDate,source:'b149',page:null,status:'estimate',basis:'report-date',revenueGrowthPct:last.revenueGrowthPct,netMarginPct:last.netMarginPct});
 }
 return rows;
}
export function createFactSetQuarterlyLocalReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 분기 보고 사실 파일 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 분기 보고 자료 해제',readAt:null,data:null});};
 async function open(file){
  const g=++gen;publish({status:'loading',message:'개인 원판 확인 중…',readAt:null,data:null});
  try{
   check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size===FACTSET_QUARTERLY_RECEIPT.jsonBytes);
   const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
   check(sha===FACTSET_QUARTERLY_RECEIPT.jsonSha);
   const day=new Date(now().getTime()+9*3600000).toISOString().slice(0,10),data=parseFactSetQuarterlyFacts(new TextDecoder('utf-8',{fatal:true}).decode(b),day);
   if(g===gen)publish({status:'ready',message:'B175 확인 원판 일치 · 트래커 미대조',readAt:now().toISOString(),data});
  }catch{if(g===gen)publish({status:'error',message:'B175 확인 원판 불일치 · 값 미표시',readAt:null,data:null});}
 }
 return {open,clear,view(p){return {...state,period:state.status==='ready'?factSetQuarterWindow(state.data.rows,p):null};},summary(){return state.status==='ready'?'개인 FactSet 분기 20개(보고19·혼합1) · 후기 분기 순이익률 보고 2개 · CY2027 매출 전망 과거 4개 · 원판 기록 '+FACTSET_QUARTERLY_RECEIPT.recordedAt+' · 트래커 미대조':null;}};
}
