import {resolveVerifiedPilotLedger,cloudLedgerBaselineKey,TEST_LEDGER_KEY,TEST_LEDGER_OWNER_KEY} from '../ledger/pilot-ledger-readonly-consistency.mjs';
import {projectLedger} from '../ledger/pilot-portfolio-projection.mjs';
import {existingM2Client,AUTH_STORAGE,CONFIG_STORAGE} from '../market/phase15-private-m2.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {el} from './ui.mjs';

async function identity(client){
 const {data,error}=await client.auth.getUser();
 if(error||!data?.user?.id||data.user.is_anonymous)throw Error('본인 확인 필요');
 return data.user.id;
}
export async function accountBalances(client,storage,asOf){
 if(!validDay(asOf))throw Error('종가 확인 필요');
 const userId=await identity(client);
 const {data:remote,error}=await client.from('investlab_pilot_ledger_documents')
  .select('payload,updated_at').eq('user_id',userId).maybeSingle();
 if(error||await identity(client)!==userId)throw Error('계정 확인 실패');
 const localOwnerId=storage.getItem(TEST_LEDGER_OWNER_KEY);
 const result=resolveVerifiedPilotLedger({userId,remote,localOwnerId,
  localRaw:localOwnerId===userId?storage.getItem(TEST_LEDGER_KEY):null,
  baselineRaw:storage.getItem(cloudLedgerBaselineKey(userId))});
 if(!result.payload)throw Error('검증된 원장 없음');
 const {accounts,entries}=result.payload;
 if(entries.some(e=>!validDay(e.date)))throw Error('원장 날짜 오류');
 const active=entries.filter(e=>e.date<=asOf);
 const balances=accounts.filter(a=>active.some(e=>e.accountId===a.id)).map(account=>{
  const {cash,holdings}=projectLedger({accounts,entries:active},account.id);
  if(!Number.isFinite(cash.USD)||cash.USD<0)throw Error('현금 확인 필요');
  return {name:account.name,usd:cash.USD,shares:Object.fromEntries(['TQQQ','QLD'].map(t=>
    [t,holdings.find(h=>h.symbol===t)?.qty??0]))};
 });
 if(!balances.length)throw Error('기준일 이전 기록 없음');
 return {balances,notice:result.notice};
}

export function connectBalances(form,symbol,fields,date,refresh){
 const panel=document.createElement('div');
 form.before(panel);
 const read=el(panel,'button','본인 원장 읽기');
 const picker=el(panel,'select');picker.hidden=true;picker.setAttribute('aria-label','원장 계좌');
 const clear=el(panel,'button','연결 해제');clear.hidden=true;
 const status=el(panel,'p');
 let current=null,epoch=0;
 // Keep manual scenarios per symbol in memory only. Never cache imported balances.
 const manual=new Map();
 function apply(){
  const account=current?.balances[+picker.value];
  const values=manual.get(symbol.value);
  fields[0].value=account?account.shares[symbol.value]??0:values?.[0]??0;
  fields[1].value=account?account.usd:values?.[1]??0;
  refresh();
 }
 function reset(){
  epoch++;read.disabled=false;picker.hidden=clear.hidden=true;picker.replaceChildren();
  status.textContent='';
  if(current){current=null;apply();}
 }
 read.onclick=async()=>{
  reset();const token=epoch;
  read.disabled=true;
  try{
   const result=await accountBalances(await existingM2Client(),localStorage,date);
   if(token!==epoch||document.hidden)return;
   current=result;
   result.balances.forEach((b,i)=>picker.add(new Option(b.name,i)));
   picker.hidden=clear.hidden=false;
   status.textContent=date+' 기준 · 본인 원장(보고) · '+result.notice+' · 종목별로 동일 계좌의 USD 현금을 독립 적용합니다.';
   apply();
  }catch{if(token===epoch)status.textContent='기존 로그인과 원장 자료를 확인할 수 없습니다. 직접 입력할 수 있습니다.';}
  finally{if(token===epoch)read.disabled=false;}
 };
 clear.onclick=reset;
 symbol.onchange=picker.onchange=apply;
 for(const field of fields.slice(0,2))field.addEventListener('input',()=>{
  if(!current)manual.set(symbol.value,[fields[0].value,fields[1].value]);
  if(current)status.textContent='원장 불러온 뒤 직접 수정한 시나리오 · 원장 변경 없음';
 });
 window.addEventListener('storage',e=>{
  if([null,AUTH_STORAGE,CONFIG_STORAGE,TEST_LEDGER_OWNER_KEY].includes(e.key)){manual.clear();current=null;reset();apply();}
  else if(e.key===TEST_LEDGER_KEY)reset();
 });
 window.addEventListener('pagehide',reset);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
}
