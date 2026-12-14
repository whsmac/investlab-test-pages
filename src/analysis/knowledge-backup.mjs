import {MAX_RECORDS,saveDraft} from './knowledge-drafts.mjs';
export const MAX_BACKUP_BYTES=4_000_000;
const FIELDS=['kind','topic','tickers','title','body','sourceUrl','author','publishedDate','observedDate','expiresDate','evidence','counterargument'];
const META=['id','version','previousVersion','related','createdAt','visibility','reviewStatus','modelEligible'];
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
function require(ok,msg){if(!ok)throw Error(msg);}
function reconstruct(input){
 require(Array.isArray(input)&&input.length<=MAX_RECORDS,'백업 자료 한도');
 let records=[];
 for(const r of input){
  require(exact(r,[...FIELDS,...META])&&r.visibility==='private_tab'&&r.reviewStatus==='unverified'&&r.modelEligible===false,'백업 권한 또는 형식 오류');
  require(Number.isInteger(r.version)&&r.version>=1&&r.previousVersion===(r.version===1?null:r.version-1),'버전 오류');
  const draft=Object.fromEntries(FIELDS.map(k=>[k,r[k]]));
  records=saveDraft(records,draft,{id:r.id,now:r.createdAt,revisionOf:r.version===1?null:r.id,related:r.related});
  const n=records.at(-1);
  require(n.version===r.version&&n.previousVersion===r.previousVersion,'버전 순서 오류');
  require((n.related===null&&r.related===null)||(exact(r.related,['id','version','requestId'])&&n.related&&['id','version','requestId'].every(k=>n.related[k]===r.related[k])),'관련 기록 오류');
 }
 return records;
}
export function exportBackup(records,{consent=false}={}){
 require(consent===true,'전체 원문 저장 확인 필요');
 const packet={format:'INVESTLAB_KNOWLEDGE_LOCAL_BACKUP_V1',records:reconstruct(records)};
 const raw=JSON.stringify(packet,null,2);
 require(new TextEncoder().encode(raw).length<=MAX_BACKUP_BYTES,'백업 용량 초과');
 return raw;
}
export function restoreBackup(raw,existing,{consent=false}={}){
 require(consent===true&&Array.isArray(existing)&&existing.length===0,'비어 있는 탭에서 본인 백업 복원 확인 필요');
 require(typeof raw==='string'&&new TextEncoder().encode(raw).length<=MAX_BACKUP_BYTES,'백업 용량 초과');
 let p;try{p=JSON.parse(raw);}catch{throw Error('백업 JSON 오류');}
 require(exact(p,['format','records'])&&p.format==='INVESTLAB_KNOWLEDGE_LOCAL_BACKUP_V1','백업 형식 오류');
 return reconstruct(p.records);
}

 // Explicit, unencrypted file for an unfinished quick entry only; no implicit persistence.
export const MAX_QUICK_RECOVERY_BYTES=40000;
const QUICK_RECOVERY_FORMAT='INVESTLAB_QUICK_ENTRY_LOCAL_V1';
function quickBody(body){require(typeof body==='string'&&body.trim().length>0&&body.length<=5000,'복원할 연구 내용 또는 길이 확인');return body;}
export function exportQuickRecovery(body,{consent=false}={}){
 require(consent===true,'개인 작성내용 파일 저장 확인 필요');
 const raw=JSON.stringify({format:QUICK_RECOVERY_FORMAT,body:quickBody(body)});
 require(new TextEncoder().encode(raw).length<=MAX_QUICK_RECOVERY_BYTES,'작성내용 파일 용량 초과');return raw;
}
export function restoreQuickRecovery(raw,currentBody,{consent=false}={}){
 require(consent===true&&currentBody==='','비어 있는 입력란에서 본인 파일 복원 확인 필요');
 require(typeof raw==='string'&&new TextEncoder().encode(raw).length<=MAX_QUICK_RECOVERY_BYTES,'작성내용 파일 용량 초과');
 let p;try{p=JSON.parse(raw);}catch{throw Error('작성내용 JSON 오류');}
 require(exact(p,['format','body'])&&p.format===QUICK_RECOVERY_FORMAT,'작성내용 파일 형식 오류');return quickBody(p.body);
}
