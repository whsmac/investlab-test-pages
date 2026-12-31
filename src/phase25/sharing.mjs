import {existingM2Client,AUTH_STORAGE,CONFIG_STORAGE} from '../market/phase15-private-m2.mjs';
import {validate} from './library.mjs';
import {el,input,fold} from './ui.mjs';

const table='investlab_phase25_shares';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function owner(client){
 const {data,error}=await client.auth.getUser();
 if(error||!uuid.test(data?.user?.id)||data.user.is_anonymous)throw Error('본인 계정 확인 필요');
 return data.user.id;
}

export const memberKind=kind=>kind==='news'||kind==='target';
export async function shareUpload(client,item,personal){
 if(personal||item.personal||!memberKind(item.kind))return false;
 const api=await sharing(client??await existingM2Client());
 await api.publishMembers([item]);
 return true;
}

// The SQL owner is always assigned by the server. Only the chosen records
// enter the request. Receiver access is read-only and never auto-imports.
export async function sharing(client){
 const id=await owner(client);
 const check=async()=>{if(await owner(client)!==id)throw Error('계정 변경 · 다시 열어 주세요');};
 return {
  async publish(recipient,items,selected){
   if(!uuid.test(recipient)||recipient.toLowerCase()===id.toLowerCase()||!selected.size||[...selected].some(i=>items[i]?.personal))
    throw Error('다른 수신 계정과 자료를 선택하세요.');
   const rows=[...selected].map(i=>({recipient_id:recipient,payload:validate(items[i])}));
   await check();
   const {error}=await client.from(table).insert(rows);
   if(error)throw Error('공유 저장 실패');
  },
  async publishMembers(items){
   if(!items.length||items.some(r=>r.personal||!memberKind(r.kind)))throw Error('뉴스와 기관 전망만 전체 공유할 수 있습니다.');
   const rows=items.map(item=>({audience:'members',recipient_id:null,payload:validate(item)}));
   await check();
   const {error}=await client.from(table).insert(rows);
   if(error)throw Error('전체 공유 저장 실패');
  },
  async list(){
   await check();
   const {data,error}=await client.from(table).select('id,owner_id,recipient_id,audience,payload,created_at').order('created_at',{ascending:false});
   await check();
   if(error)throw Error('공유 목록을 읽을 수 없습니다.');
   return data.flatMap(row=>{
    if(row.payload?.personal)return [];
    if(row.audience==='members'){
     if(row.recipient_id!==null||!memberKind(row.payload?.kind))return [];
    }else if(row.owner_id!==id&&row.recipient_id!==id)return [];
    try{return [{...row,payload:validate(row.payload),mine:row.owner_id===id}];}
    catch{return [];}
   });
  },
  async revoke(key){
   await check();
   const {data,error}=await client.from(table).delete().eq('id',key).eq('owner_id',id).select('id');
   if(error||data?.length!==1)throw Error('공유 해제 확인 실패');
  }
 };
}

// Connect only on explicit lookup. An unavailable share table leaves file sharing intact.
export function sharePanel(root,items,selected,client,receive){
 const panel=fold(root,'계정 간 공유');
 el(panel,'small','로그인 후 전체 공유와 지정 계정 공유를 조회할 수 있습니다. 받은 자료는 직접 반영할 때만 이 탭에 복사됩니다.');
 const lookup=el(panel,'button','공유 목록 조회');
 const controls=el(panel,'div');controls.hidden=true;
 const recipient=input(controls,'수신 계정 ID');
 const button=el(controls,'button','지정 계정에 선택 자료 공유');
 const members=el(controls,'button','선택한 뉴스·기관 전망 전체 공유');
 const status=el(panel,'p'),list=el(panel,'div');
 let access,epoch=0;
 function clear(){
  epoch++;access=null;list.replaceChildren();recipient.value='';controls.hidden=true;
  lookup.disabled=members.disabled=button.disabled=false;status.textContent='';
 }
 panel.ontoggle=()=>{if(!panel.open)clear();};
 const events=new AbortController();
 const options={signal:events.signal};
 window.addEventListener('storage',e=>{if([null,AUTH_STORAGE,CONFIG_STORAGE].includes(e.key))clear();},options);
 window.addEventListener('pagehide',clear,options);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},options);
 async function run(action){
  if(lookup.disabled||!panel.open)return;
  const token=++epoch,active=()=>token===epoch&&panel.isConnected&&panel.open&&!document.hidden;
  lookup.disabled=members.disabled=button.disabled=true;status.textContent='확인 중…';list.replaceChildren();
  let changed=false;
  try{
   const api=access??await sharing(client??await existingM2Client());
   if(!active())return;
   if(action){await action(api);changed=true;}
   if(!active())return;
   const rows=await api.list();
   if(!active())return;
   access=api;controls.hidden=false;
   status.textContent=rows.length+'건 · 해제해도 이미 저장된 사본은 남습니다.';
   for(const r of rows){
    const p=r.payload;
    const group=r.audience==='members';
    const entry=fold(list,(group?(r.mine?'내 전체 공유':'전체 공유'):(r.mine?'보낸 자료':'받은 자료'))+' · '+p.title);
    el(entry,'p',(group?'전체 회원':r.mine?r.recipient_id:r.owner_id)+' · '+p.date+' · '+p.source);
    el(entry,'p',p.body);
    if(r.mine)el(entry,'button','공유 해제').onclick=()=>run(a=>a.revoke(r.id));
    else if(receive)el(entry,'button','이 탭에 비공개로 반영').onclick=()=>{
     if(!active())return;
     try{receive(p);}catch(e){status.textContent=e.message;}
    };
   }
  }catch(e){
   if(!active())return;
   status.textContent=changed?'변경 후 목록 확인 실패 · 다시 조회하세요.':access?e.message:'로그인 또는 공유 연결 확인 필요 · 파일 공유를 이용할 수 있습니다.';
  }finally{if(active())lookup.disabled=members.disabled=button.disabled=false;}
 }
 button.onclick=()=>{
  const id=recipient.value.trim(),selection=new Set(selected);
  if(!uuid.test(id)||!selection.size){status.textContent='수신 계정 ID와 선택 자료를 확인하세요.';return;}
  if(confirm(id+' 계정에 선택한 '+selection.size+'건을 공유할까요?'))run(a=>a.publish(id,items,selection));
 };
 members.onclick=()=>{
  const rows=[...selected].map(i=>items[i]);
  if(!rows.length||rows.some(r=>!memberKind(r.kind))){status.textContent='뉴스와 기관 전망만 선택하세요.';return;}
  if(confirm('선택 자료 '+rows.length+'건의 원문을 전체 회원에게 공유할까요?'))run(a=>a.publishMembers(rows));
 };
 lookup.onclick=()=>run();
 return ()=>{events.abort();clear();};
}
