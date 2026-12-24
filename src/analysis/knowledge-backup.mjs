import {MAX_RECORDS,saveDraft,KINDS,TOPICS,TICKERS,quickDraftSources,COLLECTION_ROUTES} from './knowledge-drafts.mjs';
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

// Explicit portable quick-entry recovery, retaining only user-selected source and route.
const QUICK_METADATA_FORMAT='INVESTLAB_QUICK_ENTRY_LOCAL_V2';
function quickMetadata(body,sourceUrl,route){
 require(typeof sourceUrl==='string'&&(sourceUrl===''||quickDraftSources(body).includes(sourceUrl)),'본문에서 선택한 출처가 일치하지 않습니다.');
 require(typeof route==='string'&&(route===''||COLLECTION_ROUTES.includes(route)),'수집 경로를 다시 확인하세요.');
 return {body,sourceUrl,route};
}
export function exportQuickRecoveryWithMetadata(body,{consent=false,sourceUrl='',route=''}={}){
 require(consent===true,'개인 작성내용 파일 저장 확인 필요');
 const draft=quickMetadata(quickBody(body),sourceUrl,route);
 if(!sourceUrl&&!route)return exportQuickRecovery(body,{consent});
 const raw=JSON.stringify({format:QUICK_METADATA_FORMAT,...draft});
 require(new TextEncoder().encode(raw).length<=MAX_QUICK_RECOVERY_BYTES,'작성내용 파일 용량 초과');return raw;
}
export function restoreQuickRecoveryWithMetadata(raw,currentBody,{consent=false}={}){
 require(consent===true&&currentBody==='','비어 있는 입력란에서 본인 파일 복원 확인 필요');
 require(typeof raw==='string'&&new TextEncoder().encode(raw).length<=MAX_QUICK_RECOVERY_BYTES,'작성내용 파일 용량 초과');
 let p;try{p=JSON.parse(raw);}catch{throw Error('작성내용 JSON 오류');}
 if(p?.format===QUICK_RECOVERY_FORMAT)return {body:restoreQuickRecovery(raw,currentBody,{consent}),sourceUrl:'',route:''};
 require(exact(p,['format','body','sourceUrl','route'])&&p.format===QUICK_METADATA_FORMAT,'작성내용 파일 형식 오류');
 return quickMetadata(quickBody(p.body),p.sourceUrl,p.route);
}

// User-controlled unfinished detailed draft, not a registered record or a revision authority.
export const MAX_DETAIL_RECOVERY_BYTES=80000;
const DETAIL_FORMAT='INVESTLAB_DETAIL_ENTRY_LOCAL_V1';
const limits={title:160,body:5000,sourceUrl:2048,author:120,publishedDate:10,observedDate:10,expiresDate:10,evidence:2000,counterargument:2000};
function detailFields(d){
 require(exact(d,FIELDS)&&KINDS.includes(d.kind)&&TOPICS.includes(d.topic),'상세 작성내용 형식 또는 분류 오류');
 require(Array.isArray(d.tickers)&&d.tickers.length<=TICKERS.length&&new Set(d.tickers).size===d.tickers.length&&d.tickers.every(t=>TICKERS.includes(t)),'종목 분류 오류');
 for(const [k,n] of Object.entries(limits))require(typeof d[k]==='string'&&d[k].length<=n,'작성 항목 형식 또는 길이 오류');
 for(const k of ['publishedDate','observedDate','expiresDate'])require(d[k]===''||(/^\d{4}-\d{2}-\d{2}$/.test(d[k])&&Number.isFinite(Date.parse(d[k]))&&new Date(d[k]).toISOString().slice(0,10)===d[k]),'작성 날짜 오류');
 return Object.fromEntries(FIELDS.map(k=>[k,k==='tickers'?[...d[k]]:d[k]]));
}
export function exportDetailRecovery(d,{consent=false}={}){
 require(consent===true,'개인 상세 작성내용 파일 저장 확인 필요');const raw=JSON.stringify({format:DETAIL_FORMAT,draft:detailFields(d)});
 require(new TextEncoder().encode(raw).length<=MAX_DETAIL_RECOVERY_BYTES,'상세 작성내용 파일 용량 초과');return raw;
}
export function restoreDetailRecovery(raw,{consent=false,empty=false}={}){
 require(consent===true&&empty===true,'비어 있는 새 초안에서 본인 파일 복원 확인 필요');
 require(typeof raw==='string'&&new TextEncoder().encode(raw).length<=MAX_DETAIL_RECOVERY_BYTES,'상세 작성내용 파일 용량 초과');let p;try{p=JSON.parse(raw);}catch{throw Error('상세 작성내용 JSON 오류');}
 require(exact(p,['format','draft'])&&p.format===DETAIL_FORMAT,'상세 작성내용 파일 형식 오류');return detailFields(p.draft);
}
