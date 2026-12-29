// Authenticated, current-tab draft only. No remote list reads, writes, browser persistence or account changes.
// Existing server getUser verifies identity; it is not proof of watchlist RLS or a save permission.
import {validWatchTicker,projectWatchlistTickers} from './phase15-section-editions.mjs';
export const DRAFT_LIMIT=50;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
async function getOwner(client){
 const result=await client.auth.getUser(),user=result?.data?.user;
 if(result?.error||!uuid(user?.id)||user.is_anonymous===true)throw Error('본인 계정 확인 실패');
 return user.id;
}
export function createWatchlistDraft({getClient,onChange=()=>{}}={}){
 let epoch=0,client=null,owner=null,tickers=[],status='inactive',message='본인 인증·서버 소유권/접근 범위 확인 대기';
 const notify=()=>onChange();
 function clear(reason='본인 임시 관심목록 해제'){
  ++epoch;client=null;owner=null;tickers=[];status='inactive';message=reason;notify();
 }
 async function open({consent=false}={}){
  if(!consent)return false;
  clear('본인 인증 확인 중');const token=epoch;status='checking';notify();
  try{
   const c=await getClient();if(token!==epoch)return false;
   const id=await getOwner(c);if(token!==epoch)return false;
   client=c;owner=id;status='ready';message='인증된 현재 탭 임시 목록 · 서버 저장 미연결';notify();return true;
  }catch{if(token===epoch)clear('본인 인증 실패 · 서버/브라우저 저장 없음');return false;}
 }
 async function edit({type,ticker,direction}={}){
  if(status!=='ready'||!owner||!client)return false;
  const normalized=typeof ticker==='string'?ticker.trim().toUpperCase():'';
  const index=tickers.indexOf(normalized);let next;
  if(!validWatchTicker(normalized)){message='종목 형식 확인 · VIX는 시장 지표에서 조회 / VXN 오프라인 한정';notify();return false;}
  if(type==='add'&&index===-1&&tickers.length<DRAFT_LIMIT)next=[...tickers,normalized];
  if(type==='remove'&&index>=0)next=tickers.filter(x=>x!==normalized);
  if(type==='move'&&index>=0&&[1,-1].includes(direction)&&index+direction>=0&&index+direction<tickers.length){next=[...tickers];[next[index],next[index+direction]]=[next[index+direction],next[index]];}
  if(!next){message='중복 종목·편집 범위·임시 목록 최대 '+DRAFT_LIMIT+'개를 확인하세요.';notify();return false;}
  const token=++epoch,c=client,id=owner;status='checking';message='본인 계정 재확인 중';notify();
  try{
   const still=await getOwner(c);if(token!==epoch)return false;
   if(still!==id){clear('계정 변경 감지 · 임시 관심목록 삭제');return false;}
   tickers=next;status='ready';message='임시 편집 완료 · 저장되지 않음';notify();return true;
  }catch{if(token===epoch)clear('계정 재확인 실패 · 임시 관심목록 삭제');return false;}
 }
 function view(priceOptions={}){
  if(status!=='ready')return {status,message,items:[]};
  try{return {status,message,items:projectWatchlistTickers(tickers,priceOptions),count:tickers.length};}
  catch{return {status,message:'가격 자료 확인 실패 · 목록은 유지되나 가격 미표시',items:tickers.map(ticker=>({ticker,latest:null,change:null,source:null,status:'가격 확인 대기'})),count:tickers.length};}
 }
 return {open,edit,clear,view};
}
