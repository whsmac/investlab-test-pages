// D9-A3 isolated planning only. Inputs must come from a trusted server inventory.
// Never expose inventory, storage keys or deduplication decisions to a browser.
// No upload, storage access, malware scan, authorization or reservation performed here.
import {REVIEW_FILE_MAX} from './shared-evidence-review.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const size=v=>Number.isSafeInteger(v)&&v>0&&v<=REVIEW_FILE_MAX;
const mime=v=>['application/pdf','image/jpeg','image/png','image/webp'].includes(v);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export const PILOT_STORAGE_REVIEW_LIMIT=200*1024*1024;
export function planEvidenceStorage(files,inventory,{usedBytes,reservedBytes,quotaBytes=PILOT_STORAGE_REVIEW_LIMIT}={}){
 req(Array.isArray(files)&&files.length<=10&&Array.isArray(inventory),'첨부/저장 목록 오류');
 req([usedBytes,reservedBytes,quotaBytes].every(x=>Number.isSafeInteger(x)&&x>=0)&&quotaBytes>0,'저장공간 상태 오류');
 const byHash=new Map(),seenIds=new Set(),requested=new Set();
 for(const x of inventory){
  req(exact(x,['sha256','size','mime','status'])&&digest(x.sha256)&&size(x.size)&&mime(x.mime)&&['verified','quarantined','pending','rejected'].includes(x.status)&&!byHash.has(x.sha256),'서버 파일 목록 오류');
  byHash.set(x.sha256,x);
 }
 let newBytes=0;
 const plans=files.map(f=>{
  req(exact(f,['id','sha256','size','mime'])&&uuid(f.id)&&!seenIds.has(f.id)&&digest(f.sha256)&&size(f.size)&&mime(f.mime)&&!requested.has(f.sha256),'첨부파일 규격 또는 중복 오류');
  seenIds.add(f.id);requested.add(f.sha256);
  const existing=byHash.get(f.sha256);
  if(existing){
   req(existing.size===f.size&&existing.mime===f.mime,'파일 해시 메타데이터 불일치');
   return {id:f.id,action:existing.status==='verified'?'reuse_after_authorization':'blocked_pending_review',reservedBytes:0};
  }
  newBytes+=f.size;
  return {id:f.id,action:'reserve_quarantine',reservedBytes:f.size};
 });
 req(usedBytes<=quotaBytes&&reservedBytes<=quotaBytes-usedBytes&&newBytes<=quotaBytes-usedBytes-reservedBytes,'저장공간 한도 초과');
 return {plans,newBytes,remainingBytes:quotaBytes-usedBytes-reservedBytes-newBytes,committed:false};
}
// Trusted worker's proposed state transitions; failed or uncertain writes never publish.
const transitions={
 reserved:['uploading','cancelled'],
 uploading:['quarantined','uncertain','failed'],
 uncertain:['quarantined','failed'],
 quarantined:['verified','rejected'],
 verified:[],rejected:[],failed:[],cancelled:[]
};
export function nextEvidenceStorageState(current,event,{trusted=false,objectConfirmed=false,digestConfirmed=false,scanPassed=false,formatPassed=false,absenceConfirmed=false}={}){
 req(trusted===true&&Object.hasOwn(transitions,current)&&transitions[current].includes(event),'저장 상태 변경 권한 또는 순서 오류');
 if(event==='quarantined')req(objectConfirmed===true&&digestConfirmed===true,'실제 저장 및 해시 확인 필요');
 if(event==='verified')req(objectConfirmed===true&&digestConfirmed===true&&scanPassed===true&&formatPassed===true,'파일 안전성 검증 필요');
 if(event==='failed'||event==='cancelled')req(absenceConfirmed===true,'파일 미저장 또는 삭제 확인 필요');
 return {state:event,downloadEligible:false,releaseReservation:['failed','cancelled'].includes(event),requiresPublicationAuthorization:event==='verified'};
}
