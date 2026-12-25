import {parseResearchInstant} from '../analysis/phase2-common-contracts.mjs';
import {existingReleaseClient,AUTH_STORAGE,CONFIG_STORAGE} from './phase2-stored-release-server-read.mjs';
import {createEventRevisionStore} from '../sync/event-revision-archive-store.mjs';
import {existingResearchCheckpoint} from '../analysis/phase2-event-archive-preservation.mjs';
import {SEP_EVENT_ARCHIVE_ID,reviewPrivateSepEventReference,privateSepEventReferenceLink} from '../analysis/phase2-private-sep-event-reference.mjs';
const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
const labels={create:'신규',append:'근거 연결 추가',annotate:'분석 의견 추가',complete:'완료 선언',reopen:'재개'};
export function mountPrivateSepEventReference(parent,{cutoff,active=()=>true,view='institution',scope=window,tab=null}){
 const box=add(parent,'details');box.id='privateSepEventReference';box.style.overflowWrap='anywhere';
 add(box,'summary','본인 보존 SEP 사건 연구번호 조회');
 add(box,'p','기존 본인 TEST의 승인된 사건 연구 보관함 한 개에서 보호 기준점의 판본만 조회합니다. 원문과 사건 연구의 관계 및 실제 작성일을 구분합니다. 다른 회원·공용 사건 ID·모델 반영과 무관합니다.');
 const label=add(box,'label'),consent=add(label,'input');consent.type='checkbox';label.append(' 본인 기존 보존 연구 조회 동의');
 const button=add(box,'button','동일 연구번호 확인');button.type='button';button.disabled=true;
 const status=add(box,'p','보존 연구 미연결');status.setAttribute('role','status');
 const result=add(box,'div');result.id='privateSepEventResult';
 let epoch=0,subscription;
 function reset(message,withdraw=false){
  ++epoch;subscription?.unsubscribe();subscription=undefined;result.replaceChildren();
  if(withdraw)consent.checked=false;button.disabled=!consent.checked;status.textContent=message;
 }
 consent.onchange=()=>reset(consent.checked?'조회 버튼을 누르세요.':'보존 연구 연결 해제');
 button.onclick=async()=>{
  if(!consent.checked||!box.open||!active())return;
  reset('본인 보존 연구 조회 중');const token=epoch,asOf=cutoff.value.trim(),now=new Date().toISOString();button.disabled=true;
  if(parseResearchInstant(asOf)===null||parseResearchInstant(asOf)>parseResearchInstant(now)){reset('조회 기준시각 오류 · 현재 이전의 UTC 기준시각을 확인하세요.');return;}
  const isCurrent=()=>token===epoch&&consent.checked&&box.open&&active()&&!scope.document.hidden&&asOf===cutoff.value.trim();
  let owner=null;
  try{
   const client=await existingReleaseClient(scope);if(!isCurrent())return;
   subscription=client.auth.onAuthStateChange((event,session)=>{
    if(token===epoch&&(event==='SIGNED_OUT'||(owner&&session?.user?.id!==owner)))reset('계정 변경 · 보존 연구 연결 해제',true);
   }).data.subscription;
   const archive=await createEventRevisionStore(client,{isCurrent,onOwner:id=>{owner=id;}}).read(SEP_EVENT_ARCHIVE_ID,
    {consent:true,asOf:now,checkpoint:existingResearchCheckpoint(SEP_EVENT_ARCHIVE_ID)});
   if(!isCurrent())return;
   const r=reviewPrivateSepEventReference(archive,{asOf,now});
   if(!r.record){status.textContent='선택 기준시각 이전에 작성된 보존 연구 없음';return;}
   const p=add(result,'p','본인 보존 연구번호 '+r.record.number);p.dataset.privateSepResearchNumber=r.record.number;
   add(result,'p','선택 작성시각 이내 보호 기준점 판본 '+r.versions.length+'개 · 과거 시점의 실제 시장 전망으로 간주하지 않습니다.');
   if(r.source){const a=add(result,'a',r.source.date+' 연준 SEP 연결 원문');a.href=r.source.url;a.target='_blank';a.rel='noopener noreferrer';}
   for(const v of r.versions){
    const row=add(result,'p','v'+v.version+' · '+(labels[v.action]??v.action)+' · 실제 기록 '+v.recordedAt+' · SHA-256 '+v.hash);row.dataset.privateSepVersion=String(v.version);
   }
   if(view==='institution'){
    const a=add(result,'a','11번 사건 연구에서 같은 보존 연구번호 확인');a.href=privateSepEventReferenceLink(asOf);a.rel='noopener noreferrer';
   }else{
    const a=add(result,'a','14번 기관 전망의 연준 SEP 원문 조회');a.href='institution-outlook.html#institutionOfficialSep';
   }
   status.textContent='본인 TEST 보호 기준점 및 동일 연구번호 확인 · 원인·가용시각·공용 ID·운영수용 별도';
  }catch{if(token===epoch)reset('보존 연구 확인 실패 · 기존 본인 TEST 로그인, 기준점 또는 조회 기준시각 확인');}
  finally{if(token===epoch)button.disabled=!consent.checked;}
 };
 cutoff.addEventListener('input',()=>reset('기준시각 변경 · 다시 조회하세요.'));
 tab?.addEventListener('change',()=>reset('화면 변경 · 보존 연구 연결 해제',true));
 box.addEventListener('toggle',()=>{if(!box.open)reset('보존 연구 미연결',true);});
 scope.addEventListener('storage',e=>{if(e.key===null||[AUTH_STORAGE,CONFIG_STORAGE].includes(e.key))reset('계정·연결 변경 · 보존 연구 연결 해제',true);});
 scope.addEventListener('pagehide',()=>reset('보존 연구 미연결',true));
 scope.document.addEventListener('visibilitychange',()=>{if(scope.document.hidden)reset('화면 전환 · 보존 연구 연결 해제',true);});
 return {box,reset};
}
