// B169: public prose price observations and a separate provider aggregate.
// Values kept in personal exact receipt only. No interpolated history or current-price promotion.
import {calendarStart} from './phase15-model.mjs';
export const GPU_PUBLIC_RECEIPT=Object.freeze({sha:'06491943075e6f87c3a9af8b1702c94d2f70602383a30bd304cec830332ad80b',bytes:1883,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T17:51:40Z'});
export const GPU_PUBLIC_SOURCES=Object.freeze({retail:'https://glassit.co/price-history/newegg/nvidia-h100-80gb-hbm2e-pcie-express-gpu-graphics-card-new/1695946793',product:'https://www.newegg.com/p/1VK-0066-00022',executed:'https://ccir.io/hardware'});
// Same CCIR edition: read-only metadata, no price time series copied.
export const CCIR_B176=Object.freeze({source:GPU_PUBLIC_SOURCES.executed,terms:'https://ccir.io/documents/data-terms',asOf:'2026-12-27',checkedOn:'2026-12-29',firstMonth:'2025-06',lastMonth:'2026-12',spanMonths:19,saleMonths:12,noSaleTrailingMonths:4,absentMonths:3,monthlySaleCount:15,recentWindowDays:180,recentSample:8,thirtyDayWithheld:true,trailingMedianWindows:Object.freeze([90,180]),seriesStored:false});
export const ccirRecentWindow=e=>e?.asOf===CCIR_B176.asOf&&e.executedSample===CCIR_B176.recentSample?CCIR_B176.recentWindowDays:e?.recentWindowDays??null;
const dates=Object.freeze(['2023-10-25','2024-09-17','2024-10-03','2025-12-30','2026-06-24','2026-09-02']);
const check=c=>{if(!c)throw Error('GPU 공개 참고판 확인 실패');};
const price=x=>Number.isFinite(x)&&x>0&&Number(x.toFixed(2))===x;
export function parseGpuPublicReports(text){
 check(typeof text==='string'&&text.length<=10_000);const j=JSON.parse(text),r=j?.retail,e=j?.executed;
 check(j?.format==='INVESTLAB_H100_PCIE_PUBLIC_REPORTS_V1'&&j.retrievedOn===GPU_PUBLIC_RECEIPT.retrievedOn&&j.recordedAt===GPU_PUBLIC_RECEIPT.recordedAt&&j.sku==='NVIDIA H100 PCIe 80GB'&&j.unit==='USD');
 check(r?.source==='Glass It'&&r.url===GPU_PUBLIC_SOURCES.retail&&r.retailerProductUrl===GPU_PUBLIC_SOURCES.product&&r.retailer==='Newegg'&&r.region==='US'&&r.condition==='new (listing title)'&&r.classification==='reported-retail-posted-price'&&r.publicationDate===null&&r.activeMonitoring===false&&r.providerRecordCount===474&&r.rawRowCount===0&&r.first===dates[0]&&r.last===dates.at(-1)&&Array.isArray(r.points)&&r.points.length===dates.length&&r.points.every((v,i)=>v?.date===dates[i]&&price(v.value))&&r.reportedLowDate==='2026-07-13'&&price(r.reportedLow)&&r.displayHeader?.date==='2026-12-28'&&price(r.displayHeader.value)&&r.displayHeader.classification==='display-only-inactive-monitoring');
 check(e?.source==='CCIR'&&e.url===GPU_PUBLIC_SOURCES.executed&&e.asOf==='2026-12-27'&&e.recordSalesThrough==='2026-12-11'&&e.recordSalesThroughScope==='all covered models'&&e.classification==='provider-reported-used-sales-median-and-asks-separate'&&price(e.executedMedianUsd)&&price(e.postedAskMedianUsd)&&e.executedSample===8&&e.postedAskSample===10&&e.postedAskSources===3&&e.threeYearUnits===55&&e.recentWindowDays===null&&e.individualSalesPublished===false);
 return {retail:r,executed:e};
}
export function gpuPublicWindow(retail,p){
 const end=retail.last,start=calendarStart(end,p),supported=['6m','1y','3y'].includes(p);
 return {points:supported?retail.points.filter(x=>x.date>=start).map(x=>({...x,source:'Glass It · Newegg 공개 설명(보고)',sourceUrl:GPU_PUBLIC_SOURCES.retail,estimated:false})):[],change:null,flow:null,start,end,supported,status:supported?'개별 공개 설명의 관측점만 · 연속 원표/기간 변화 미확보':'1일·1주·1개월 연속 이력 미지원'};
}
export function createGpuPublicReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 GPU 과거 공개 자료 미선택',readAt:null,data:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 GPU 공개 자료 해제',readAt:null,data:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 GPU 공개 참고판 확인 중…',readAt:null,data:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===GPU_PUBLIC_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===GPU_PUBLIC_RECEIPT.sha);const data=parseGpuPublicReports(new TextDecoder('utf-8',{fatal:true}).decode(b)),at=now();check(new Date(at.getTime()+9*3600000).toISOString().slice(0,10)>=data.retail.displayHeader.date);if(g===gen)publish({status:'ready',message:'B169 고정 개인 참고판 확인 · 공개 설명과 제공자 집계',readAt:at.toISOString(),data});
  }catch{if(g===gen)publish({status:'error',message:'GPU 공개 참고판·SKU·단위 또는 날짜 불일치',readAt:null,data:null});}}
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'GPU 과거 소매 호가 설명 6점(2023~2026) / CCIR 거래·호가 집계 분리 · 실제 개별 원표/정기 갱신 아님 · 장치 읽기 '+state.readAt:null};
}
