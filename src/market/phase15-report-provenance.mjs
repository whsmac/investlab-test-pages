// Optional metadata on the existing append-only snapshot/section/contract contracts.
// This is a source-specific preflight gate, NOT a new fetcher, writer, or rights grant.
// No live report source is approved until its explicit terms and definition are verified.
import {validDay} from './phase15-model.mjs';
export const APPROVED_REPORT_SOURCES=Object.freeze([]);
const labels=Object.freeze({reported:'보도값',estimated:'추정값',forecast:'전망값'});
const text=x=>typeof x==='string'&&x.trim().length>0;
const url=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?u:null;}catch{return null;}};
export function reportLabel(report){return report&&Object.hasOwn(labels,report.kind)?labels[report.kind]:null;}
export function validateReportProvenance(row,id,{approvedReports=APPROVED_REPORT_SOURCES}={}){
 if(!Object.hasOwn(row,'report'))return null; // legacy official/already approved rows unchanged
 const r=row.report,source=url(row.sourceUrl),terms=url(r?.rightsUrl);
 const approved=Array.isArray(approvedReports)?approvedReports.filter(a=>a.id===id&&a.route===row.route&&a.source===row.source&&source?.origin===a.origin&&r?.rightsUrl===a.rightsUrl&&r?.definition===a.definition&&r?.originator===a.originator&&a.scope==='private-descriptive-only'&&a.automatedCollection===true&&a.storage===true&&a.display===true):[];
 if(!r||!reportLabel(r)||!source||!terms||approved.length!==1||row.scope!=='private-descriptive-only'||!validDay(r.publishedOn)||!validDay(row.asOf)||!validDay(row.collectedAt?.slice(0,10))||!text(r.definition)||!text(r.originator)||!validDay(approved[0].checkedOn)||!validDay(approved[0].validThrough)||approved[0].checkedOn>row.collectedAt?.slice(0,10)||approved[0].validThrough<row.collectedAt?.slice(0,10)||r.publishedOn>row.collectedAt?.slice(0,10)||row.asOf>row.collectedAt?.slice(0,10))throw Error('보도/추정 출처·정의·개인 저장 이용권리 확인 실패');
 if(r.kind==='reported'&&(row.estimated!==false||row.forecast===true)||r.kind==='estimated'&&(row.estimated!==true||row.forecast===true)||r.kind==='forecast'&&(row.estimated!==true||row.forecast!==true))throw Error('보도/추정/전망 성격 표시 충돌');
 return structuredClone(r);
}
