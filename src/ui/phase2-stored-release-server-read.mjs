// Explicit owner-scoped TEST SELECT only. No sign-in, schema, writes or permission changes.
import {TFF_CATEGORY_KEY} from '../analysis/phase2-tff-category-supplement.mjs';
import {reviewStoredReleaseDisplay} from '../analysis/phase2-stored-release-display.mjs';
const TEST_URL='https://gopofxyezhwpfxbecrxd.supabase.co';
export const AUTH_STORAGE='investlab_shared_data_auth_v1',CONFIG_STORAGE='investlab_shared_data_connection_v1';
// Same existing library provider as the pilot; pin the version for this review.
const SDK_URL='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0';
const keys=[
 {exact:'board_h6_releases_202312_202611'},
 {prefix:'board_h6_releases_20261222_'},
 {prefix:'tff_release_20261216_'},
 {prefix:'tff_release_20261221_'},
 {exact:TFF_CATEGORY_KEY,optional:true}
];
const fail=()=>Error('인증된 본인 TEST 보관 발표본을 확인할 수 없습니다.');
const requireMatch=ok=>{if(!ok)throw fail();};
function config(scope){
 const parsed=JSON.parse(scope.localStorage.getItem(CONFIG_STORAGE)||'{}');
 requireMatch(parsed.url===TEST_URL&&typeof parsed.key==='string'&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(parsed.key)&&!!scope.localStorage.getItem(AUTH_STORAGE));
 return parsed;
}
let sdkPromise;
async function sdk(scope){
 if(scope.supabase?.createClient)return scope.supabase;
 if(!sdkPromise)sdkPromise=new Promise((resolve,reject)=>{
  const script=scope.document.createElement('script');
  script.src=SDK_URL;script.async=true;script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
  script.onload=()=>scope.supabase?.createClient?resolve(scope.supabase):reject(fail());
  script.onerror=()=>reject(fail());
  scope.document.head.append(script);
 }).catch(error=>{sdkPromise=null;throw error;});
 return sdkPromise;
}
export async function existingReleaseClient(scope=window){
 const c=config(scope);
 const library=await sdk(scope);
 // Recheck the connection configuration after asynchronous library loading.
 const now=config(scope);
 requireMatch(c.url===now.url&&c.key===now.key);
 return library.createClient(c.url,c.key,{auth:{storageKey:AUTH_STORAGE,persistSession:true,autoRefreshToken:false,detectSessionInUrl:false}});
}
const validUser=user=>typeof user?.id==='string'&&user.id.length>0&&user.is_anonymous!==true;
export async function readStoredReleaseDocuments(client,{isCurrent=()=>true,onOwner=()=>{},family="all"}={}){
 requireMatch(!!client&&isCurrent()&&(family==="all"||family==="tff"));
 const first=await client.auth.getUser();
 const user=first.data?.user;
 requireMatch(!first.error&&validUser(user)&&isCurrent());
 const owner=user.id;
 onOwner(owner);
 const docs=[];
 // Narrow queries to five expected document families; never list all personal documents.
 for(const key of (family==="tff"?keys.slice(2):keys)){
  requireMatch(isCurrent());
  let query=client.from('investlab_phase2_documents').select('user_id,module,document_key,revision,payload')
   .eq('user_id',owner).eq('module','research_reference');
  // Escape SQL LIKE underscores. The only wildcard is the content-based key suffix.
  query=key.exact?query.eq('document_key',key.exact):query.like('document_key',key.prefix.replaceAll('_','\\_')+'%');
  const {data,error}=await query.limit(2);
  requireMatch(!error&&isCurrent()&&Array.isArray(data)&&(data.length===1||key.optional&&data.length===0));
  if(!data.length)continue;
  const d=data[0];
  requireMatch(d?.user_id===owner&&d.module==='research_reference'&&d.revision===1&&typeof d.document_key==='string'&&
   (key.exact?d.document_key===key.exact:d.document_key.startsWith(key.prefix)));
  docs.push(d);
 }
 const model=await reviewStoredReleaseDisplay(docs,{family});
 const after=await client.auth.getUser();
 requireMatch(!after.error&&validUser(after.data?.user)&&after.data.user.id===owner&&isCurrent());
 // This flag certifies getUser consistency, not DB-policy operational acceptance.
 return {...model,ownerAuthenticated:true};
}
