import {confirmStatementAppend} from '../ledger/pilot-statement-append.mjs?v=20261204-r2';
const stable=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const TABLE='investlab_pilot_ledger_documents';
export async function saveConfirmedStatement({client,owner,baselineRevision,ledger,request,preview,confirmed=false,stillCurrent=()=>false}={}){
 if(confirmed!==true||!owner||typeof baselineRevision!=='string'||!baselineRevision||!Number.isFinite(Date.parse(baselineRevision))||!stillCurrent())throw Error('원장 등록 확인 및 최신 서버 원장이 필요합니다.');
 if(!preview||!Number.isInteger(preview.addedCount)||preview.addedCount<=0)throw Error('신규 등록 거래가 없습니다.');
 const next=confirmStatementAppend(ledger,request,preview);
 const serialized=stable(next),baseline=stable(ledger);
 if(serialized.length>700000)throw Error('TEST 원장 크기 제한 초과');
 const check=async()=>{
  if(!stillCurrent())throw Error('등록 도중 계정 또는 원장이 변경되었습니다.');
  const {data,error}=await client.auth.getUser();
  if(error||data?.user?.id!==owner||!stillCurrent())throw Error('서버 인증 불일치');
 };
 await check();
 const {data:remote,error}=await client.from(TABLE).select('payload,updated_at').eq('user_id',owner).maybeSingle();
 if(error)throw Error('서버 원장 조회 실패');
 if(!remote||remote.updated_at!==baselineRevision||stable(remote.payload)!==baseline)throw Error('서버 원장이 변경되었습니다. 다시 불러온 후 검토하세요.');
 await check();
 const revision=new Date(Math.max(Date.now(),Date.parse(baselineRevision)+1)).toISOString();
 if(revision===baselineRevision)throw Error('서버 버전 갱신 실패');
 let response;
 try{
  response=await client.from(TABLE).update({payload:next,updated_at:revision}).eq('user_id',owner).eq('updated_at',baselineRevision).select('updated_at');
 }catch{throw Error('저장 응답 확인 불가 · 다시 등록하지 말고 서버 원장을 재조회하세요.');}
 if(response.error)throw Error('저장 실패 또는 응답 확인 불가 · 서버 원장을 재조회하세요.');
 if(response.data?.length!==1||Date.parse(response.data[0].updated_at)!==Date.parse(revision))throw Error('저장 결과 불일치 · 서버 원장을 재조회하세요.');
 if(!stillCurrent())throw Error('저장 후 화면 상태 변경 · 서버 원장을 재조회하세요.');
 return {payload:next,revision:response.data[0].updated_at,addedCount:preview.addedCount};
}
