import {existingM2Client} from '../market/phase15-private-m2.mjs';
import {owner,memberKind} from './sharing.mjs';
import {validate} from './library.mjs';

export function uploadMode(kind,bundle,personal){
 if(bundle)return 'selected';
 if(personal)return 'personal';
 return memberKind(kind)?'members':'selected';
}

// Owner backups are deliberately distinct from exchange packets. Even a
// previously shared copy cannot be republished by importing the backup.
export function ownerBackup(item){
 return JSON.stringify({format:'InvestLab-25-private',items:[{...validate(item),personal:true}]});
}

export function readBundle(text){
 const {format,items}=JSON.parse(text);
 if(!['InvestLab-25','InvestLab-25-private'].includes(format)||!Array.isArray(items)||!items.length)
  throw Error('공유 파일 형식 오류');
 // A single archive call has one access mode. Fail closed for mixed files.
 const personal=format==='InvestLab-25-private'||items.some(r=>r?.personal);
 return {entries:items,mode:personal?'personal':'selected'};
}

export async function uploads(client){
 client??=await existingM2Client();
 const id=await owner(client);
 const check=async()=>{if(await owner(client)!==id)throw Error('계정 변경');};
 return {
  async save(entries,mode){
   if(mode!=='personal'&&entries.some(r=>r.personal))throw Error('개인용 자료는 공유할 수 없습니다.');
   const items=entries.map(validate);
   if(!items.length||!['personal','selected','members'].includes(mode)||
    mode==='members'&&items.some(r=>!memberKind(r.kind)))throw Error('자료 구분 확인 필요');
   await check();
   const {data,error}=await client.rpc('investlab_phase25_archive',{expected_owner:id,items,mode});
   await check();
   if(error||!Number.isInteger(data)||data<0||data>items.length)throw Error('보관 확인 실패');
   return data;
  },
  async page(offset){
   await check();
   const {data,error,count}=await client.from('investlab_phase25_uploads')
    .select('owner_id,access_mode,payload',{count:'exact'}).eq('owner_id',id)
    .order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+9);
   await check();
   if(error||!Array.isArray(data)||!Number.isInteger(count)||data.some(r=>r.owner_id!==id||
     !['personal','selected','members'].includes(r.access_mode)))throw Error('보관함 확인 실패');
   return {count,items:data.map(r=>({...validate(r.payload),...(r.access_mode==='personal'?{personal:true}:{})}))};
  }
 };
}
