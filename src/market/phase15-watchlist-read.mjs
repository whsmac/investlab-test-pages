// D06: use only the existing Phase 1 owner ledger watchlist projection. No write or local persistence.
import {validWatchTicker,projectWatchlistTickers} from './phase15-section-editions.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
async function owner(client){
 const {data,error}=await client.auth.getUser();
 if(error||!uuid(data?.user?.id)||data.user.is_anonymous===true)throw Error('identity');
 return data.user.id;
}
export function createWatchlistRead({getClient,onChange=()=>{}}={}){
 let epoch=0,status='inactive',message='본인 인증 후 기존 통합원장 관심종목 조회',tickers=[],updatedAt=null,omitted=0;
 function clear(reason='본인 관심종목 조회 해제'){++epoch;status='inactive';message=reason;tickers=[];updatedAt=null;omitted=0;onChange();}
 async function open({consent=false}={}){
  if(!consent)return false;
  clear('본인 인증 확인 중');const token=epoch;status='checking';onChange();
  try{
   const c=await getClient();if(token!==epoch)return false;
   const id=await owner(c);if(token!==epoch)return false;
   const {data,error}=await c.from('investlab_pilot_ledger_documents').select('user_id,watchlist:payload->watchlist,updated_at').eq('user_id',id).maybeSingle();
   if(token!==epoch)return false;
   if(error)throw Error('read');
   if(await owner(c)!==id)throw Error('identity changed');
   if(token!==epoch)return false;
   if(data!==null){
    if(data?.user_id!==id||typeof data.updated_at!=='string'||!Number.isFinite(Date.parse(data.updated_at))||Date.parse(data.updated_at)>Date.now()||!(data.watchlist===null||Array.isArray(data.watchlist)))throw Error('scope or shape');
    updatedAt=data.updated_at;
    const seen=new Set();
    for(const ticker of data.watchlist||[]){
     if(!validWatchTicker(ticker)||seen.has(ticker)){omitted++;continue;}
     seen.add(ticker);tickers.push(ticker);
    }
   }
   status='ready';message=data===null?'본인 서버 원장 기록 없음':data.watchlist===null?'기존 원장에 관심종목 항목 없음':'본인 기존 서버 원장 관심종목 · 읽기 전용';
   if(omitted)message+=' · 형식/중복/오프라인 제한 '+omitted+'건 표시 제외';
   onChange();return true;
  }catch{if(token===epoch)clear('본인 인증 실패 또는 기존 원장 조회 확인 실패 · 목록 해제');return false;}
 }
 function view(options={}){
  const meta={status,message,updatedAt,count:tickers.length,omitted};
  if(status!=='ready')return {...meta,items:[]};
  try{return {...meta,items:projectWatchlistTickers(tickers,options)};}
  catch{return {...meta,message:'시세 표시 확인 대기 · 본인 기존 목록',items:tickers.map(ticker=>({ticker,latest:null,change:null,source:null,status:'가격 확인 대기'}))};}
 }
 return {open,clear,view};
}
