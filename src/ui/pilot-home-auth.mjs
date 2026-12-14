import {saveSharedQuoteKey,removeSharedQuoteKey} from '../market/pilot-shared-personal-quotes.mjs';
// Review-only integration gate. Change only after explicit DB and activation approval.
const COMMON_SERVER_REVIEW_ENABLED=false;
let commonReview=null,commonGeneration=0,commonOwner=null;
function clearCommonReview(){++commonGeneration;commonOwner=null;commonReview?.close();commonReview=null;const root=document.getElementById('homeCommonServerReview');if(root){root.replaceChildren();root.hidden=true;}}
async function bindCommonReview(user,c){clearCommonReview();if(!COMMON_SERVER_REVIEW_ENABLED||!user?.id||!c)return;const root=document.getElementById('homeCommonServerReview');if(!root)return;const g=commonGeneration;commonOwner=user.id;const current=()=>g===commonGeneration&&commonOwner===user.id&&client===c;try{const {mountCommonServerReview}=await import('./common-server-review-panel.mjs');if(!current())return;root.hidden=false;commonReview=mountCommonServerReview(root,{client:c,enabled:true,expectedUserId:user.id,isCurrent:current});}catch{if(current())clearCommonReview();}}

// HOME sign-in reuses the TEST Supabase session and public-key configuration used by all modules.
const TEST_URL='https://gopofxyezhwpfxbecrxd.supabase.co';
const CONFIG='investlab_shared_data_connection_v1';
// This key is public by design; secret and service_role keys are never included.
const PUBLIC_KEY='sb_publishable_qi06fNVX2hpFCj0Ho8Wg_w_FBS_Z7YL';
const AUTH_STORAGE='investlab_shared_data_auth_v1';
const $=id=>document.getElementById(id);
const validKey=key=>typeof key==='string'&&key.length>20&&!key.startsWith('sb_secret_')&&!key.toLowerCase().includes('service_role');
let client=null,quoteOwner=null,quoteGeneration=0,quoteBusy=false;
function readConfig(){try{return JSON.parse(localStorage.getItem(CONFIG)||'{}');}catch{return {};}}
function getClient(key){
 if(!window.supabase?.createClient)throw Error('로그인 라이브러리를 불러오지 못했습니다.');
 if(!validKey(key))throw Error('TEST 공개용 연결 키가 필요합니다.');
 return window.supabase.createClient(TEST_URL,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:AUTH_STORAGE}});
}
function clearQuoteForm(){ $('homeQuoteKey').value='';$('homeQuoteConsent').checked=false; }
function renderQuoteControls(connected){$('homeQuoteSave').disabled=quoteBusy||!quoteOwner;$('homeQuoteRemove').disabled=quoteBusy||!quoteOwner||!connected;}
async function refreshQuoteSettings(userId,c=client){const n=++quoteGeneration;quoteOwner=userId;quoteBusy=true;clearQuoteForm();$('homeQuoteSettings').hidden=!userId;renderQuoteControls(false);if(!userId){quoteBusy=false;$('homeQuoteDetails').open=false;$('homeQuoteStatus').textContent='로그인 후 설정';return;}try{const a=await c.auth.getUser();if(a.error||a.data?.user?.id!==userId)throw Error('로그인 확인 필요');const r=await c.from('investlab_personal_quote_settings').select('user_id').eq('user_id',userId).maybeSingle();const b=await c.auth.getUser();if(n!==quoteGeneration)return;if(r.error||b.error||b.data?.user?.id!==userId)throw Error('시세 설정 확인 실패');const connected=!!r.data;quoteBusy=false;$('homeQuoteStatus').textContent=connected?'공통 시세 연결 등록됨 · Yahoo Finance + Finnhub 보완':'Yahoo Finance 기본 조회 · API 키 입력 불필요 (Finnhub 추가 연결은 선택)';$('homeQuoteDetails').open=false;renderQuoteControls(connected);}catch{if(n===quoteGeneration){quoteBusy=false;$('homeQuoteStatus').textContent='Finnhub 추가 연결 상태 확인 실패 · 기본 시세는 각 모듈에서 확인';renderQuoteControls(false);}}}
$('homeQuoteSave').onclick=async()=>{const id=quoteOwner,c=client,n=quoteGeneration,key=$('homeQuoteKey').value.trim();if(!id||quoteBusy)return;if(!$('homeQuoteConsent').checked||!(/^[A-Za-z0-9_-]{10,128}$/.test(key))){$('homeQuoteStatus').textContent='API 키와 이용 동의를 확인하세요.';return;}quoteBusy=true;renderQuoteControls(false);clearQuoteForm();try{await saveSharedQuoteKey(c,id,key);if(n!==quoteGeneration)return;await refreshQuoteSettings(id,c);if(quoteOwner===id&&$('homeQuoteStatus').textContent.startsWith('공통 시세 연결 등록됨'))$('homeQuoteStatus').textContent='공통 시세 연결 저장 완료 · 내 투자현황에서 시세 확인';}catch{if(n===quoteGeneration){quoteBusy=false;$('homeQuoteStatus').textContent='저장 실패 · API 키와 서버 연결을 확인하세요.';renderQuoteControls(false);}}};
$('homeQuoteRemove').onclick=async()=>{const id=quoteOwner,c=client,n=quoteGeneration;if(!id||quoteBusy||!confirm('동일 계정의 모든 기기에서 공통 시세 연결을 삭제할까요?'))return;quoteBusy=true;renderQuoteControls(false);try{await removeSharedQuoteKey(c,id);if(n===quoteGeneration)await refreshQuoteSettings(id,c);}catch{if(n===quoteGeneration){quoteBusy=false;$('homeQuoteStatus').textContent='삭제 실패 · 새로고침 후 다시 확인';renderQuoteControls(true);}}};
// Server capability check is authoritative. No email-based authorization or client-selected owner.
let demoOwner=null,demoGeneration=0,demoBusy=false;
function hideDemoReset(){++demoGeneration;demoOwner=null;demoBusy=false;$('homeDemoReset').hidden=true;$('homeDemoResetButton').disabled=true;$('homeDemoResetStatus').textContent='';}
async function refreshDemoReset(userId,c=client){
 hideDemoReset();const n=demoGeneration;if(!userId||!c)return;
 try{const first=await c.auth.getUser();if(first.error||first.data?.user?.id!==userId)return;
 const allowed=await c.rpc('investlab_can_reset_demo_v1');
 const second=await c.auth.getUser();if(n!==demoGeneration||allowed.error||allowed.data!==true||second.error||second.data?.user?.id!==userId)return;
 demoOwner=userId;$('homeDemoReset').hidden=false;$('homeDemoResetButton').disabled=false;
 }catch{/* Fail closed on offline or unverified accounts. */}
}
function clearDemoBrowserCopies(userId,storage=localStorage){
 const key='investlab_pilot_ledger_local_v1',owner='investlab_pilot_ledger_local_owner_v1';
 if(storage.getItem(owner)===userId){storage.removeItem(key);storage.removeItem(owner);}
 for(const base of [key,'investlab_pilot_ledger_cloud_base_v1','investlab_simulator_saved_scenarios_v1','investlab_simulator_working_draft_v1'])storage.removeItem(base+':'+userId);
}
$('homeDemoResetButton').onclick=async()=>{
 const id=demoOwner,c=client,n=demoGeneration;if(!id||demoBusy||$('homeDemoReset').hidden)return;
 if(!confirm('공동 Demo 계정의 모든 시연용 변경 내역을 지우고 최초 원장 450건과 기본 전략으로 복원할까요? 다른 사용자의 시연 내용도 삭제됩니다. 실제 계정은 변경되지 않습니다.'))return;
 demoBusy=true;$('homeDemoResetButton').disabled=true;$('homeDemoResetStatus').textContent='Demo 복원 중…';
 let restored=false;
 try{
 const a=await c.auth.getUser();if(a.error||a.data?.user?.id!==id||n!==demoGeneration)throw Error('계정 변경');
 const gate=await c.rpc('investlab_can_reset_demo_v1');if(gate.error||gate.data!==true||n!==demoGeneration)throw Error('복원 권한 없음');
 const b=await c.auth.getUser();if(b.error||b.data?.user?.id!==id||n!==demoGeneration)throw Error('계정 변경');
 const result=await c.rpc('investlab_reset_demo_v1');if(result.error||result.data?.ok!==true)throw Error('서버 복원 실패');
 restored=true;const verified=await c.auth.getUser();if(n!==demoGeneration||verified.error||verified.data?.user?.id!==id)return;
 clearDemoBrowserCopies(id);
 $('homeDemoResetStatus').textContent='복원 완료 · 원장 '+result.data.entries+'건 · 다른 탭을 닫고 각 모듈을 다시 여세요.';
 }catch{if(n===demoGeneration)$('homeDemoResetStatus').textContent=restored?'서버 복원 완료 · 브라우저 임시자료 정리 실패. 다른 탭을 닫고 서버 원장을 다시 불러오세요.':'Demo 복원 실패 · 계정 또는 서버 연결을 확인하세요.';}
 finally{if(n===demoGeneration){demoBusy=false;$('homeDemoResetButton').disabled=false;}}
};
// Invite and recovery use the TEST Edge Function; no secret/admin key is sent to the browser.
let memberMode=null,memberBusy=false,memberGeneration=0,memberOwner=null,adminGeneration=0,adminBusy=false,issuedMessage='';
const memberEndpoint=TEST_URL+'/functions/v1/investlab-member-access';
const memberEmail=v=>String(v||'').trim().toLowerCase();
const validMemberEmail=v=>v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validMemberPassword=v=>typeof v==='string'&&v.length>=12&&new TextEncoder().encode(v).length<=72;
async function memberRequest(body,access){
 const res=await fetch(memberEndpoint,{method:'POST',headers:{apikey:PUBLIC_KEY,'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(45000)});
 const data=await res.json();
 if(!res.ok)throw Error(typeof data?.error==='string'?data.error:'서버 요청 실패');
 return data;
}
function clearMemberForm(){++memberGeneration;memberMode=null;memberBusy=false;$('homeMemberForm').hidden=true;$('homeMemberEmail').value='';$('homeMemberCode').value='';$('homeMemberPassword').value='';$('homeMemberConfirm').value='';$('homeMemberStatus').textContent='';$('homeMemberSubmit').disabled=false;}
function showMemberForm(mode){clearMemberForm();memberMode=mode;$('homeMemberForm').hidden=false;$('homeMemberTitle').textContent=mode==='signup'?'초대 회원가입':'비밀번호 재설정';$('homeMemberHint').textContent=mode==='signup'?'관리자가 확인한 이메일과 일회용 초대코드를 입력하세요. 이메일은 자동 인증되지 않으며 관리자가 본인을 확인합니다.':'관리자에게 본인 확인 후 발급받은 30분 유효 코드를 입력하세요.';$('homeMemberSubmit').textContent=mode==='signup'?'회원가입':'새 비밀번호 설정';$('homeMemberEmail').focus();}
$('homeShowSignup').onclick=()=>showMemberForm('signup');
$('homeShowReset').onclick=()=>showMemberForm('reset_password');
$('homeMemberCancel').onclick=clearMemberForm;
$('homeMemberForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!memberMode||memberBusy)return;
 const n=memberGeneration,action=memberMode,email=memberEmail($('homeMemberEmail').value),code=$('homeMemberCode').value.trim(),password=$('homeMemberPassword').value;
 if(!validMemberEmail(email)||!(/^[0-9a-f]{48}$/i.test(code))||!validMemberPassword(password)||password!==$('homeMemberConfirm').value){$('homeMemberStatus').textContent='이메일, 48자리 코드, 비밀번호(12자 이상·72바이트 이하) 및 확인을 점검하세요.';return;}
 memberBusy=true;$('homeMemberSubmit').disabled=true;$('homeMemberPassword').value='';$('homeMemberConfirm').value='';$('homeMemberStatus').textContent='서버 처리 중…';
 try{const r=await memberRequest({action,email,code,password});if(n!==memberGeneration)return;if(r.ok!==true)throw Error('처리 실패');
 clearMemberForm();$('homeEmail').value=email;$('homeAuthStatus').textContent=action==='signup'?'가입 완료 · 본인이 설정한 비밀번호로 로그인하세요.':r.session_revoked===false?'비밀번호 변경 완료 · 기존 세션 정리는 관리자에게 확인하세요.':'비밀번호 재설정 완료 · 새 비밀번호로 로그인하세요.';
 }catch(error){if(n===memberGeneration){$('homeMemberCode').value='';$('homeMemberStatus').textContent=error.message||'요청 실패';}}
 finally{if(n===memberGeneration){memberBusy=false;$('homeMemberSubmit').disabled=false;}}
});
function hideIssued(){issuedMessage='';$('homeAdminIssued').hidden=true;$('homeAdminCode').value='';$('homeAdminExpiry').textContent='';}
function hideMemberAdmin(){++adminGeneration;memberOwner=null;adminBusy=false;$('homeAdminMembers').hidden=true;$('homeAdminInvite').disabled=true;$('homeAdminReset').disabled=true;$('homeAdminEmail').value='';$('homeAdminUsers').replaceChildren();$('homeAdminPending').replaceChildren();$('homeAdminStatus').textContent='';hideIssued();}
async function adminToken(c,id){const a=await c.auth.getUser();if(a.error||a.data?.user?.id!==id)throw Error('관리자 로그인 확인 필요');const q=await c.auth.getSession();if(q.error||q.data?.session?.user?.id!==id||!q.data?.session?.access_token)throw Error('로그인 세션 확인 필요');return q.data.session.access_token;}
function renderMemberAdmin(data){
 $('homeAdminCount').textContent='등록 '+data.total+' / '+data.limit+'명 · 가입 예약 '+data.reserved+'명';
 $('homeAdminInvite').disabled=adminBusy||data.total+data.reserved>=data.limit;$('homeAdminReset').disabled=adminBusy;
 const users=$('homeAdminUsers'),pending=$('homeAdminPending');users.replaceChildren();pending.replaceChildren();
 for(const u of data.users||[]){
  const p=document.createElement('p');p.textContent=u.email+' · '+({admin:'관리자',demo:'Demo',member:'일반 사용자'}[u.role]||'사용자')+' · '+(u.suspended?'이용 정지':'정상')+' ';
  if(u.role==='member'&&typeof u.id==='string'){
   const toggle=document.createElement('button');toggle.type='button';toggle.textContent=u.suspended?'정지 해제':'이용 정지';toggle.disabled=adminBusy;toggle.onclick=()=>void manageMember(u.suspended?'resume':'suspend',u);p.append(toggle);
   const del=document.createElement('button');del.type='button';del.textContent='계정 삭제';del.disabled=adminBusy;del.onclick=()=>void manageMember('delete',u);p.append(del);
  }else p.textContent+=' · 보호 계정';
  users.append(p);
 }
 for(const item of data.pending||[]){const row=document.createElement('p');row.textContent=item.email+' · '+(item.purpose==='invite'?'가입':'재설정')+' · '+new Date(item.expires_at).toLocaleString('ko-KR')+' ';const b=document.createElement('button');b.type='button';b.textContent='취소';b.onclick=()=>void adminAction('revoke',item.id);row.append(b);pending.append(row);}
}
async function refreshMemberAdmin(userId,c=client){hideMemberAdmin();const n=adminGeneration;if(!userId||!c)return;try{const token=await adminToken(c,userId),data=await memberRequest({action:'status'},token);const checked=await c.auth.getUser();if(n!==adminGeneration||checked.error||checked.data?.user?.id!==userId||data.limit!==6)return;memberOwner=userId;$('homeAdminMembers').hidden=false;renderMemberAdmin(data);}catch{/* Fail closed for non-admin or offline accounts. */}}
async function adminAction(action,codeId){
 const id=memberOwner,c=client,n=adminGeneration;if(!id||adminBusy)return;const email=memberEmail($('homeAdminEmail').value);
 if(action!=='revoke'&&!validMemberEmail(email)){$('homeAdminStatus').textContent='대상 이메일을 확인하세요.';return;}
 if(action==='issue_reset'&&!confirm('본인 확인을 완료하셨습니까? 이 코드를 가진 사람은 해당 계정 비밀번호를 재설정할 수 있습니다.'))return;
 if(action==='revoke'&&!confirm('미사용 코드를 취소할까요?'))return;
 adminBusy=true;$('homeAdminInvite').disabled=true;$('homeAdminReset').disabled=true;hideIssued();$('homeAdminStatus').textContent='서버 처리 중…';
 try{const token=await adminToken(c,id);if(n!==adminGeneration)return;const data=await memberRequest(action==='revoke'?{action,id:codeId}:{action,email},token);if(n!==adminGeneration)return;
 const check=await c.auth.getUser();if(n!==adminGeneration||check.error||check.data?.user?.id!==id)return;
 if(data.ok!==true)throw Error('처리 실패');
 if(action!=='revoke'){const kind=action==='invite'?'초대 회원가입':'비밀번호 재설정';$('homeAdminCode').value=data.code;$('homeAdminExpiry').textContent='유효기간: '+new Date(data.expires_at).toLocaleString('ko-KR');$('homeAdminIssued').hidden=false;issuedMessage='INVESTLAB '+kind+' 안내\nhttps://whsmac.github.io/investlab-test-pages/\n이메일: '+email+'\n일회용 코드: '+data.code+'\n'+$('homeAdminExpiry').textContent+'\nHOME에서 '+kind+'을 선택하고 본인 비밀번호를 설정하세요. 코드는 다른 사람에게 전달하지 마세요.';}
 $('homeAdminStatus').textContent=action==='revoke'?'코드 취소 완료':'코드 발급 완료 · 대상자에게만 전달하세요.';
 }catch(error){if(n===adminGeneration)$('homeAdminStatus').textContent=error.message||'요청 실패';}
 finally{if(n===adminGeneration){adminBusy=false;try{const token=await adminToken(c,id),data=await memberRequest({action:'status'},token);if(n===adminGeneration)renderMemberAdmin(data);}catch{if(n===adminGeneration){$('homeAdminInvite').disabled=true;$('homeAdminReset').disabled=true;}}}}
}
async function manageMember(action,u){
 const id=memberOwner,c=client,n=adminGeneration;if(!id||adminBusy||u?.role!=='member'||typeof u.id!=='string')return;
 let confirmEmail;
 if(action==='delete'){
  if(!confirm(u.email+' 계정과 서버에 저장된 계좌·거래·전략을 영구 삭제합니다. 대상자에게 백업 기회를 제공했습니까?'))return;
  confirmEmail=prompt('삭제하려는 계정의 이메일을 정확히 입력하세요: '+u.email);
  if(confirmEmail!==u.email){$('homeAdminStatus').textContent='삭제 취소 · 이메일 불일치';return;}
 }else if(!confirm(u.email+' 계정을 '+(action==='suspend'?'이용 정지할까요? 투자자료는 보존됩니다.':'정지 해제할까요?')))return;
 adminBusy=true;$('homeAdminInvite').disabled=true;$('homeAdminReset').disabled=true;hideIssued();$('homeAdminStatus').textContent='사용자 관리 처리 중…';
 try{
  const token=await adminToken(c,id);if(n!==adminGeneration)return;
  const data=await memberRequest({action,target_id:u.id,email:u.email,...(action==='delete'?{confirm_email:confirmEmail}:{})},token);
  if(n!==adminGeneration)return;if(data.ok!==true)throw Error('처리 실패');
  $('homeAdminStatus').textContent=action==='delete'?'계정 삭제 완료':action==='suspend'?'이용 정지 완료 · 투자자료 보존':'정지 해제 완료';
 }catch(error){if(n===adminGeneration)$('homeAdminStatus').textContent=error.message||'사용자 관리 실패';}
 finally{if(n===adminGeneration){adminBusy=false;try{const token=await adminToken(c,id),data=await memberRequest({action:'status'},token);if(n===adminGeneration)renderMemberAdmin(data);}catch{if(n===adminGeneration){$('homeAdminInvite').disabled=true;$('homeAdminReset').disabled=true;$('homeAdminUsers').replaceChildren();}}}}
}
$('homeAdminInvite').onclick=()=>void adminAction('invite');$('homeAdminReset').onclick=()=>void adminAction('issue_reset');
$('homeAdminRefresh').onclick=()=>void refreshMemberAdmin(memberOwner);$('homeAdminClear').onclick=hideIssued;
$('homeAdminCopy').onclick=async()=>{if(!issuedMessage)return;try{await navigator.clipboard.writeText(issuedMessage);$('homeAdminStatus').textContent='안내 메시지 복사 완료';}catch{$('homeAdminCode').select();$('homeAdminStatus').textContent='자동 복사 불가 · 표시된 코드를 직접 복사하세요.';}};
function renderAuth(user){void bindCommonReview(user,client);clearMemberForm();$('homeMemberActions').hidden=!!user;void refreshMemberAdmin(user?.id||null);void refreshDemoReset(user?.id||null);void refreshQuoteSettings(user?.id||null);
 $('homeLoginForm').hidden=!!user;
 $('homeKeyDetails').hidden=!!user;
 $('homeLoggedIn').hidden=!user;
 if(user)$('homeWelcome').textContent='로그인됨 · '+(user.email||'TEST 사용자')+' · 모든 모듈에서 이용할 수 있습니다.';
}
async function refreshLogin(){
 clearCommonReview();
 const cfg=readConfig();
 try{
  const key=cfg.url===TEST_URL&&validKey(cfg.key)?cfg.key:PUBLIC_KEY;
  client=getClient(key);
  if(cfg.url!==TEST_URL||cfg.key!==key)localStorage.setItem(CONFIG,JSON.stringify({url:TEST_URL,key}));
  const {data,error}=await client.auth.getUser();
  if(error||!data?.user){renderAuth(null);$('homeAuthStatus').textContent='계정 로그인이 필요합니다.';return;}
  const access=await client.rpc('investlab_member_session_status_v1');
  if(access.error)throw Error('서버 이용 권한 확인 실패');
  if(access.data!==true){renderAuth(null);$('homeAuthStatus').textContent='계정 이용이 정지되었거나 로그인 세션이 만료되었습니다. 관리자에게 문의하세요.';return;}
  renderAuth(data.user);$('homeAuthStatus').textContent='로그인 상태 확인 완료 · 개인 투자자료를 사용할 수 있습니다.';
 }catch(error){renderAuth(null);$('homeAuthStatus').textContent='로그인 확인 오류: '+error.message;}
}
$('homeLoginForm').addEventListener('submit',async event=>{
 event.preventDefault();clearCommonReview();const button=$('homeLoginButton');button.disabled=true;
 try{
  const cfg=readConfig(),entered=$('homePublicKey').value.trim(),key=entered||(cfg.url===TEST_URL&&validKey(cfg.key)?cfg.key:PUBLIC_KEY);
  if(!validKey(key))throw Error('최초 이용 시 공개용 연결 키를 입력하세요.');
  client=getClient(key);
  const {data,error}=await client.auth.signInWithPassword({email:$('homeEmail').value.trim(),password:$('homePassword').value});
  if(error||!data?.user?.id)throw error||Error('로그인 응답 오류');
  const {data:verified,error:verifyError}=await client.auth.getUser();
  if(verifyError||verified?.user?.id!==data.user.id)throw Error('서버에서 로그인 계정을 확인하지 못했습니다.');
  const access=await client.rpc('investlab_member_session_status_v1');if(access.error||access.data!==true)throw Error('계정 이용 권한 확인 실패 · 관리자에게 문의하세요.');
  localStorage.setItem(CONFIG,JSON.stringify({url:TEST_URL,key}));
  $('homePassword').value='';$('homePublicKey').value='';renderAuth(data.user);
  $('homeAuthStatus').textContent='로그인 성공 · 계좌·매매 기록 관리에서 거래를 입력하세요.';
 }catch(error){$('homeAuthStatus').textContent='로그인 실패: '+error.message;}
 finally{button.disabled=false;}
});
// Park the active account's local draft before signing out, so a later visitor
// cannot see it through the shared browser's unscoped ledger slot.
function parkCurrentUserLedger(userId){
 const key='investlab_pilot_ledger_local_v1',ownerKey='investlab_pilot_ledger_local_owner_v1';
 const owner=localStorage.getItem(ownerKey),raw=localStorage.getItem(key);
 if(owner!==userId)return; // Never act on a different user's local record.
 if(raw!==null){
  const archive=key+':'+userId;
  const before=localStorage.getItem(archive);
  try{
   localStorage.setItem(archive,raw);
   if(localStorage.getItem(archive)!==raw)throw Error('로그아웃 보관 확인 실패');
   localStorage.removeItem(key);
   localStorage.removeItem(ownerKey);
  }catch(error){
   if(before===null)localStorage.removeItem(archive);else localStorage.setItem(archive,before);
   throw error;
  }
 }else localStorage.removeItem(ownerKey);
}
$('homeLogout').addEventListener('click',async()=>{
 clearCommonReview();const button=$('homeLogout');button.disabled=true;
 try{
  if(client){
   const {data:current,error:userError}=await client.auth.getUser();
   if(userError||!current?.user?.id)throw Error('로그아웃 전 계정을 확인할 수 없습니다.');
   parkCurrentUserLedger(current.user.id);
   const {error}=await client.auth.signOut();if(error)throw error;
  }
  renderAuth(null);$('homePassword').value='';$('homeAuthStatus').textContent='로그아웃했습니다. 기존 TEST 자료는 서버에 유지됩니다.';
 }catch(error){$('homeAuthStatus').textContent='로그아웃 실패: '+error.message;}
 finally{button.disabled=false;}
});
window.addEventListener('pageshow',()=>{void refreshLogin();});
window.addEventListener('storage',e=>{if([AUTH_STORAGE,CONFIG].includes(e.key)){hideMemberAdmin();clearMemberForm();hideDemoReset();void refreshQuoteSettings(null);void refreshLogin();}});
window.addEventListener('pagehide',()=>{clearCommonReview();hideMemberAdmin();clearMemberForm();hideDemoReset();++quoteGeneration;clearQuoteForm();$('homeQuoteSettings').hidden=true;});
void refreshLogin();
