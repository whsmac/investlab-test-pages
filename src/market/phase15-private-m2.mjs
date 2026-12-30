import {readPage,readIdentity,errorStatus,retryable,checkDocumentAccess,checkDocumentScope} from './phase15-account-read.mjs';
// Existing owner-scoped TEST research_reference reader, narrowed to M2's recorded exact document keys.
// Derived from phase2 src/ui/phase2-stored-release-server-read.mjs @7f086949. No other personal docs or data writes.
import {buildBoardM2EditionHistory} from './phase15-m2-edition-history.mjs';
import {ADDITIONAL_BOARD_M2_RECEIPTS,m2ReceiptPlan} from './phase15-m2-receipts.mjs';
import {reviewBoardM2} from './board-m2-release-review.mjs';
import {byId} from './phase15-registry.mjs';
const TEST_URL='https://gopofxyezhwpfxbecrxd.supabase.co';
export const AUTH_STORAGE='investlab_shared_data_auth_v1',CONFIG_STORAGE='investlab_shared_data_connection_v1';
const SDK_URL='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0';
const fail=()=>Error('인증된 본인 TEST M2 보관 발표본을 확인할 수 없습니다.');
const requireMatch=ok=>{if(!ok)throw fail();};
const validUser=u=>typeof u?.id==='string'&&u.id.length>0&&u.is_anonymous!==true;
function config(scope){
 const parsed=JSON.parse(scope.localStorage.getItem(CONFIG_STORAGE)||'{}');
 requireMatch(parsed.url===TEST_URL&&typeof parsed.key==='string'&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(parsed.key)&&!!scope.localStorage.getItem(AUTH_STORAGE));return parsed;
}
let sdkPromise;
async function sdk(scope){
 if(scope.supabase?.createClient)return scope.supabase;
 if(!sdkPromise)sdkPromise=new Promise((resolve,reject)=>{
  const script=scope.document.createElement('script');script.src=SDK_URL;script.async=true;script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
  script.onload=()=>scope.supabase?.createClient?resolve(scope.supabase):reject(fail());script.onerror=()=>reject(fail());scope.document.head.append(script);
 }).catch(error=>{sdkPromise=null;throw error;});
 return sdkPromise;
}
export async function existingM2Client(scope=window){
 const c=config(scope),library=await sdk(scope),now=config(scope);
 requireMatch(c.url===now.url&&c.key===now.key);
 return library.createClient(c.url,c.key,{auth:{storageKey:AUTH_STORAGE,persistSession:true,autoRefreshToken:false,detectSessionInUrl:false}});
}
export function projectStoredBoardM2(docs,{ownerId,today=new Date(),additionalReceipts=ADDITIONAL_BOARD_M2_RECEIPTS,allowMissingPartitions=false}={}){
 const plan=m2ReceiptPlan(additionalReceipts);
 requireMatch(typeof ownerId==='string'&&ownerId.length>0&&Array.isArray(docs)&&docs.length===plan.length&&Number.isFinite(today.getTime()));
 const missing=[],accepted=[],validated=[];
 for(const [i,key] of plan.entries()){
  const d=docs[i];
  // A successful, empty exact-key SELECT is distinct from a malformed/denied response.
  if(d===null&&allowMissingPartitions){missing.push({releaseDate:key.releaseDate});continue;}
  requireMatch(d?.user_id===ownerId&&d.module==='research_reference'&&d.revision===1&&typeof d.document_key==='string'&&d.document_key===key.exact);
  // Reuse the original material's existing decoder, not a new collection or source validation.
  const model=reviewBoardM2(d.payload,d.payload.reviewDate);
  requireMatch(d.payload.releases.at(-1)?.releaseDate===key.releaseDate&&(i===0||d.payload.releases.length===1));
  accepted.push(d);validated.push(model);
 }
 requireMatch(accepted.length>0);
 const releases=accepted.flatMap(d=>d.payload.releases.map(r=>({...r,documentKey:d.document_key}))).sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate));
 const release=releases.at(-1),partial=missing.length>0;
 requireMatch(releases.every((r,i)=>!i||r.releaseDate>releases[i-1].releaseDate)&&release.releaseDate<=today.toISOString().slice(0,10));
 if(!partial)requireMatch(release.releaseDate===plan.at(-1).releaseDate);
 // When the manifest is incomplete, never imply consecutive official release coverage.
 // Merge only independently decoded existing observations, chosen by real stored release date.
 let observed;
 if(!partial)observed=reviewBoardM2({...accepted[0].payload,reviewDate:release.releaseDate,releases},release.releaseDate).observed;
 else{
  const byMonth=new Map();
  for(const model of validated)for(const r of model.observed){
   const previous=byMonth.get(r.month);
   if(!previous||r.releaseDate>previous.releaseDate)byMonth.set(r.month,r);
  }
  observed=[...byMonth.values()].sort((a,b)=>a.month.localeCompare(b.month));
  requireMatch(observed.at(-1)?.month===release.rows.at(-1)?.[0]);
 }
 const byRelease=new Map(releases.map(r=>[r.releaseDate,r]));
 const ordinal=m=>Number(m.slice(0,4))*12+Number(m.slice(5));
 const rows=observed.map((r,i)=>({date:r.month+'-01',month:r.month,value:Number(r.value),source:'Federal Reserve Board H.6',sourceUrl:byRelease.get(r.releaseDate).sourceUrl,releaseDate:r.releaseDate,version:byRelease.get(r.releaseDate).documentKey+' / '+r.releaseDate,breakBefore:i>0&&ordinal(r.month)!==ordinal(observed[i-1].month)+1}));
 const last=rows.at(-1);requireMatch(!!last);
 const age=(today.getTime()-Date.parse(release.releaseDate+'T00:00:00Z'))/86400000,delayed=age>45;
 const def=byId.get('m2');
 return {...def,unit:'USD 십억',rows,editionHistory:buildBoardM2EditionHistory(releases),private:true,datePrecision:'month',status:partial?'부분 자료':delayed?'지연':'정상',detail:'본인 보관 발표본 전용 · 월 단위 · 실제 최초 가용시각 미확인 · 공유/모델 사용 금지'+(delayed?' · 최근 보관 발표 후 45일 초과':'')+(partial?' · 보관 발표 문서 일부 미복원 '+missing.length+'/'+plan.length+' · 마지막 복원 관측값(최신 확인 아님)':''),
  archiveCoverage:{complete:!partial,expected:plan.length,restored:accepted.length,missing},
  binding:{route:'private-board-h6-existing',source:'Federal Reserve Board H.6',sourceUrl:last.sourceUrl},lastAsOf:last.month,sourcePublishedOn:release.releaseDate,collectedAt:null,lastSuccessAt:null,version:last.version,estimated:false,modelEligible:false};
}
// Caller must have already verified the authenticated owner and recheck before display.
const m2Retry=new WeakMap();
export async function readBoardM2ForOwner(client,{ownerId,today=new Date(),isCurrent=()=>true,additionalReceipts=ADDITIONAL_BOARD_M2_RECEIPTS,resume=null}={}){
 requireMatch(client&&typeof ownerId==='string'&&ownerId.length>0&&isCurrent());const docs=[],transportMissing=[];
 const keys=m2ReceiptPlan(additionalReceipts),signature=JSON.stringify(keys),prior=resume&&m2Retry.get(resume);
 requireMatch(Number.isFinite(today.getTime())&&keys.at(-1).releaseDate<=today.toISOString().slice(0,10));
 if(resume)requireMatch(prior&&prior.ownerId===ownerId&&prior.signature===signature&&+today>=prior.checkedAt);
 for(const [i,key] of keys.entries()){
  requireMatch(isCurrent());
  if(prior?.docs[i]){docs.push(prior.docs[i]);continue;}
  const q=()=>client.from('investlab_phase2_documents').select('user_id,module,document_key,revision,payload').eq('user_id',ownerId).eq('module','research_reference').eq('document_key',key.exact);
  const result=await readPage(()=>q().limit(2),isCurrent).catch(e=>{
   if(!(e instanceof TypeError)||!retryable(errorStatus(e)??0)||!isCurrent())throw e;
   return {error:e,status:errorStatus(e)??0};
  });
  requireMatch(isCurrent());
  checkDocumentAccess(result);
  if(result.error&&retryable(errorStatus(result))){transportMissing.push(key.releaseDate);docs.push(null);continue;}
  const {data,error}=result;
  requireMatch(!error&&Array.isArray(data));for(const row of data)checkDocumentScope(row,ownerId);
  requireMatch(data.length<=1);docs.push(data.length?data[0]:null);
 }
 const model=projectStoredBoardM2(docs,{ownerId,today,additionalReceipts,allowMissingPartitions:true});
 requireMatch(isCurrent());
 if(transportMissing.length){model.archiveCoverage.transportMissing=transportMissing;model.detail+=' · 네트워크 미복원 발표판 '+transportMissing.length+'개';}
 if(!model.archiveCoverage.complete)m2Retry.set(model,{ownerId,signature,checkedAt:+today,docs:docs.slice()});
 return model;
}
export async function readStoredBoardM2(client,{isCurrent=()=>true,consent=false,today=new Date(),resume=null}={}){
 requireMatch(client&&consent&&isCurrent());
 const first=await readIdentity(client,isCurrent),user=first.data?.user;
 requireMatch(!first.error&&validUser(user)&&isCurrent());const owner=user.id;
 const model=await readBoardM2ForOwner(client,{ownerId:owner,today,isCurrent,resume});
 const after=await readIdentity(client,isCurrent);requireMatch(!after.error&&validUser(after.data?.user)&&after.data.user.id===owner&&isCurrent());
 return model;
}
