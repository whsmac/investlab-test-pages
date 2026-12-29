import {validate} from './library.mjs';
import {el,input,fold} from './ui.mjs';

const table='investlab_phase25_shares';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function owner(client){
 const {data,error}=await client.auth.getUser();
 if(error||!uuid.test(data?.user?.id)||data.user.is_anonymous)throw Error('본인 계정 확인 필요');
 return data.user.id;
}

// The SQL owner is always assigned by the server. Only the chosen records
// enter the request. Receiver access is read-only and never auto-imports.
export async function sharing(client){
 const id=await owner(client);
 const check=async()=>{if(await owner(client)!==id)throw Error('계정 변경 · 다시 열어 주세요');};
 return {
  async publish(recipient,items,selected){
   if(!uuid.test(recipient)||recipient.toLowerCase()===id.toLowerCase()||!selected.size)
    throw Error('다른 수신 계정과 자료를 선택하세요.');
   const rows=[...selected].map(i=>({recipient_id:recipient,payload:validate(items[i])}));
   await check();
   const {error}=await client.from(table).insert(rows);
   if(error)throw Error('공유 저장 실패');
  },
  async list(){
   await check();
   const {data,error}=await client.from(table).select('id,owner_id,recipient_id,payload,created_at').order('created_at',{ascending:false});
   await check();
   if(error)throw Error('공유 목록을 읽을 수 없습니다.');
   return data.flatMap(row=>{
    if(row.owner_id!==id&&row.recipient_id!==id)return [];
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

// No production client is provided until the database contract is installed.
export function sharePanel(root,items,selected,client){
 const panel=fold(root,'계정 간 공유 · 제안');
 if(!client)return el(panel,'p','서버 연결 전입니다. 선택 자료만 파일로 저장할 수 있습니다.');
 const recipient=input(panel,'수신 계정 ID');
 const button=el(panel,'button','선택 자료 공유');
 const status=el(panel,'p'),list=el(panel,'div');
 let access;
 async function run(action){
  button.disabled=true;status.textContent='확인 중…';list.replaceChildren();
  try{
   access??=await sharing(client);
   if(action)await action();
   const rows=await access.list();
   status.textContent=rows.length+'건 · 해제해도 이미 저장된 사본은 남습니다.';
   for(const r of rows){
    const p=r.payload;
    const entry=fold(list,(r.mine?'보낸 자료':'받은 자료')+' · '+p.title);
    el(entry,'p',(r.mine?r.recipient_id:r.owner_id)+' · '+p.date+' · '+p.source);
    el(entry,'p',p.body);
    if(r.mine)el(entry,'button','공유 해제').onclick=()=>run(()=>access.revoke(r.id));
   }
  }catch(e){status.textContent=e.message;}
  finally{button.disabled=false;}
 }
 button.onclick=()=>run(()=>access.publish(recipient.value.trim(),items,new Set(selected)));
 el(panel,'button','공유 목록 조회').onclick=()=>run();
}
