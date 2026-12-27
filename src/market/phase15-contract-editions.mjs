// Append-only source-table snapshot contract. Existing approved reader only; no retrieval, upload or DB writes.
import {validateReportProvenance} from './phase15-report-provenance.mjs';
import {contractTable,validateContractCell} from './phase15-contracts.mjs';
import {selectKnownEdition,LATEST_EDITION} from './phase15-edition-selection.mjs';
import {validDay} from './phase15-model.mjs';
const text=s=>typeof s==='string'&&s.trim().length>0;
const utc=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const https=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const clone=x=>structuredClone(x);
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function validate(edition,{route,knownAt,approvedReports}){
 if(!text(route)||edition?.route!==route||!utc(knownAt)||!utc(edition.collectedAt)||Date.parse(edition.collectedAt)>Date.parse(knownAt)||!validDay(edition.asOf)||edition.asOf>edition.collectedAt.slice(0,10)||!text(edition.source)||!https(edition.sourceUrl)||!text(edition.version)||!text(edition.method)||typeof edition.estimated!=='boolean'||!text(edition.originalTableText)||!Array.isArray(edition.records)||!edition.records.length)throw Error('계약가격 원본 표·수집/관측시각·판본·승인 경로 오류');
 for(const r of edition.records){
  const cell=validateContractCell(r);
  // Original publication references per cell are kept separately from the tracker snapshot date.
  if(cell.asOf>edition.asOf||cell.forecast&&!cell.estimated||cell.estimated&&!edition.estimated)throw Error('계약가격 원문 기준일·전망/추정 표시 오류');
 }
 validateReportProvenance(edition,'contracts_table',{approvedReports});
 contractTable(edition.records); // one cell per selected table; no cross-edition fill.
 return clone(edition);
}
export function appendContractEdition(log,edition,options){
 const next=validate(edition,options),prior=log.find(r=>r.asOf===next.asOf&&r.version===next.version);
 if(prior){if(!same(prior,next))throw Error('계약가격 동일 판본 충돌');return log.slice();}
 return [...log,next];
}
const held=detail=>({status:'보류',detail,edition:null,table:contractTable(),history:[]});
export function contractEditionView(log,{route,knownAt,selection=LATEST_EDITION,approvedReports}={}){
 if(!text(route)||!utc(knownAt)||!Array.isArray(log))return held('원본 표·승인 경로 확인 대기');
 if(log.some(r=>!utc(r?.collectedAt)))return held('계약가격 판본 가용시각 확인 실패');
 let valid=[];
 try{for(const row of log.filter(r=>Date.parse(r.collectedAt)<=Date.parse(knownAt)))valid=appendContractEdition(valid,row,{route,knownAt,approvedReports});}catch{return held('원본 표·판본 확인 실패');}
 const selected=selectKnownEdition(valid,selection);
 if(!selected.edition)return {...held(selected.detail),history:selected.history,selection};
 return {status:'보존 원본 조회',...selected,table:contractTable(selected.edition.records)};
}
