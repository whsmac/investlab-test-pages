// Only the two synthetic identities are allowed. Never store notices or real accounts.
import {kstAlertDay} from './phase2-alert-policy.mjs';
const key='investlab.demo.popup.v1';
const invalid=()=>{throw Error('가상 팝업 기록 확인 필요');};
const checkUser=user=>{if(user!=='A'&&user!=='B')invalid();};
function read(storage){
 const value=storage.getItem(key);
 if(value===null)return null;
 const state=JSON.parse(value);
 if(!state||typeof state!=='object'||Array.isArray(state))invalid();
 for(const [user,r] of Object.entries(state)){
  checkUser(user);
  if(!r||Object.keys(r).length!==2||!['shown','acknowledged'].includes(r.state)||
     typeof r.day!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(r.day)||
     kstAlertDay(r.day+'T00:00:00Z')!==r.day)invalid();
 }
 return state;
}
export function demoPopupEnabled(storage){
 return storage.getItem(key)!==null;
}
export async function setDemoPopupEnabled(storage,locks,enabled){
 if(typeof enabled!=='boolean')invalid();
 return locks.request(key,()=>{
  if(!enabled)storage.removeItem(key);
  else if(read(storage)===null)storage.setItem(key,'{}');
 });
}

export function withDemoPopupReceipts(authority,storage,locks){
 function current(){
  const state=read(storage);
  if(!state)invalid();
  return state;
 }
 return {...authority,
  async snapshot(user){
   checkUser(user);
   const s=await authority.snapshot(user);
   const saved=current()[user],day=kstAlertDay(s.now);
   // The fixture clock can restart on a previous day. Never undo a later claim.
   if(saved&&saved.day>=day)s.receipt={userId:user,day,state:saved.state};
   return s;
  },
  async claim(user,day){
   checkUser(user);
   return locks.request(key,async()=>{
    const state=current();
    if(state[user]?.day>=day)return {userId:user,day,claimed:false};
    const result=await authority.claim(user,day);
    if(result.claimed){
     state[user]={day,state:'shown'};
     storage.setItem(key,JSON.stringify(state));
    }
    return result;
   });
  },
  async ack(user,day){
   checkUser(user);
   return locks.request(key,async()=>{
    const state=current();
    if(state[user]?.day!==day)return;
    await authority.ack(user,day);
    state[user].state='acknowledged';
    storage.setItem(key,JSON.stringify(state));
   });
  }
 };
}
