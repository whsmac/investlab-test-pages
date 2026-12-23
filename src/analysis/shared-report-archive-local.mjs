// D9-D: local generated report history interchange; preserve original versions atomically.
import {readSharedReport,appendReportVersion,REPORT_FORMAT} from './shared-report-demo.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const REPORT_ARCHIVE_FORMAT='INVESTLAB_SHARED_REPORT_ARCHIVE_LOCAL_V1',MAX_REPORT_ARCHIVE_BYTES=8000000;
const req=(v,m)=>{if(!v)throw Error(m);};
const key=r=>JSON.stringify([r.id,r.version]);
const size=v=>new TextEncoder().encode(JSON.stringify(v)).length;
function validateHistory(rows,asOf){
 req(Array.isArray(rows)&&rows.length<=100&&instant(asOf)!==null,'보고서 보관 범위 오류');
 let out=[];
 for(const raw of rows){const r=readSharedReport(raw,{consent:true});req(instant(r.asOf)<=instant(asOf),'미래 생성 보고서 사용 불가');out=appendReportVersion(out,r);}
 return out;
}
export function exportReportArchive(rows,{asOf,consent=false}={}){
 req(consent===true,'합성 보고서 보관 확인 필요');
 const p={format:REPORT_ARCHIVE_FORMAT,reports:validateHistory(rows,asOf)};
 req(size(p)<=MAX_REPORT_ARCHIVE_BYTES,'보관 파일 용량 초과');return p;
}
export function mergeReportArchive(existing,packet,{asOf,consent=false}={}){
 req(consent===true&&packet&&size(packet)<=MAX_REPORT_ARCHIVE_BYTES,'합성 보관 파일 확인 필요');
 const old=validateHistory(existing,asOf);
 const incoming=packet.format===REPORT_FORMAT?[packet]:packet.format===REPORT_ARCHIVE_FORMAT&&Object.keys(packet).length===2&&Array.isArray(packet.reports)?packet.reports:null;
 req(incoming&&incoming.length>=1&&incoming.length<=100,'보고서 보관 파일 형식 오류');
 const rows=incoming.map(raw=>readSharedReport(raw,{consent:true})),seen=new Set(),by=new Map(old.map(r=>[key(r),r]));
 for(const r of rows){req(!seen.has(key(r))&&instant(r.asOf)<=instant(asOf),'중복 또는 미래 생성 보고서');seen.add(key(r));}
 let archive=old,added=0,unchanged=0;
 // Sort incoming revisions by identity and version so predecessor must exist.
 for(const r of rows.sort((a,b)=>a.id.localeCompare(b.id)||a.version-b.version)){
  const prior=by.get(key(r));if(prior){req(JSON.stringify(prior)===JSON.stringify(r),'동일 보고서 버전의 원본 충돌');unchanged++;continue;}
  archive=appendReportVersion(archive,r);by.set(key(r),r);added++;
 }
 req(size({format:REPORT_ARCHIVE_FORMAT,reports:archive})<=MAX_REPORT_ARCHIVE_BYTES,'보관 용량 초과');
 return {archive,added,unchanged,actualServerWrite:false,sourceVerified:false};
}

// Match only identical periods. Independent reports may cover the same dates.
export function reportRevisionTargets(archive,{kind,start,end}){
 const latest=new Map();
 for(const row of archive){
  if(row.kind!==kind||row.start!==start||row.end!==end)continue;
  if(!latest.has(row.id)||latest.get(row.id).version<row.version)latest.set(row.id,row);
 }
 return [...latest.values()].sort((a,b)=>instant(b.asOf)-instant(a.asOf)||a.id.localeCompare(b.id));
}

export function mergeReportFiles(existing,packets,options){
 req(options?.consent===true&&Array.isArray(packets)&&packets.length>0&&packets.length<=100,'보고서 파일 선택 및 이용조건 확인');
 req(packets.reduce((n,p)=>n+size(p),0)<=MAX_REPORT_ARCHIVE_BYTES,'선택 파일 합계 용량 초과');
 const incoming=new Map();
 let duplicates=0;
 for(const p of packets){
  const rows=p?.format===REPORT_FORMAT?[p]:p?.format===REPORT_ARCHIVE_FORMAT&&Object.keys(p).length===2?p.reports:null;
  req(Array.isArray(rows)&&rows.length>=1&&rows.length<=100,'보고서 보관 파일 형식 오류');
  const seen=new Set();
  for(const raw of rows){
   const r=readSharedReport(raw,{consent:true}),id=key(r);
   req(!seen.has(id),'파일 안에 중복 버전이 있습니다.');
   seen.add(id);
   if(incoming.has(id)){
    req(JSON.stringify(incoming.get(id))===JSON.stringify(r),'선택 파일 사이의 원본 충돌');
    duplicates++;
   }else incoming.set(id,r);
  }
 }
 const result=mergeReportArchive(existing,{format:REPORT_ARCHIVE_FORMAT,reports:[...incoming.values()]},options);
 return {...result,unchanged:result.unchanged+duplicates};
}
