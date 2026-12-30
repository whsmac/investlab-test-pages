// D06: use only the existing Phase 1 owner ledger watchlist projection. No write or local persistence.
import {validWatchTicker,projectWatchlistTickers} from './phase15-section-editions.mjs';
import {readIdentity,readPage} from './phase15-account-read.mjs';
import {WatchQuoteIdentityError,watchQuoteTicker,reportedWatchClose} from './phase15-watchlist-quotes.mjs';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
async function owner(client,current){
 const {data,error}=await readIdentity(client,current);
 if(error||!uuid(data?.user?.id)||data.user.is_anonymous===true)throw Error('identity');
 return data.user.id;
}
export function createWatchlistRead({getClient,onChange=()=>{},getMissingQuotes=null,quoteView=null}={}){
 let epoch=0,status='inactive',message='본인 인증 후 기존 통합원장 관심종목 조회',tickers=[],updatedAt=null,omitted=0;
 let quoteContext=null,quoteAbort=null,quotes=new Map(),attempted=new Set(),quoteChecks=new Map(),quotePending=false,quoteStopped=false;
 function clear(reason='본인 관심종목 조회 해제'){++epoch;quoteAbort?.abort();quoteAbort=null;quoteContext=null;quotes=new Map();attempted=new Set();quoteChecks=new Map();quotePending=false;quoteStopped=false;status='inactive';message=reason;tickers=[];updatedAt=null;omitted=0;onChange();}
 async function open({consent=false}={}){
  if(!consent)return false;
  // Explicit refresh of the current list should not re-request quotes that
  // are still valid. Hold only the current-tab snapshot until a new owner
  // verification and list read both succeed; clear/cancel never exposes it.
  const prior=status==='ready'&&quoteContext?{userId:quoteContext.userId,quotes:new Map(quotes),checks:new Map(quoteChecks)}:null;
  clear('본인 인증 확인 중');const token=epoch;status='checking';onChange();
  try{
   const c=await getClient();if(token!==epoch)return false;
   const current=()=>token===epoch;
   const id=await owner(c,current);if(token!==epoch)return false;
   const {data,error}=await readPage(()=>c.from('investlab_pilot_ledger_documents').select('user_id,watchlist:payload->watchlist,updated_at').eq('user_id',id).maybeSingle(),current);
   if(token!==epoch)return false;
   if(error)throw Error('read');
   if(await owner(c,current)!==id)throw Error('identity changed');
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
   if(prior?.userId===id&&quoteView){
    for(const t of tickers){
     const q=prior.quotes.get(t);
     if(q&&quoteView(t,q)){quotes.set(t,q);attempted.add(t);quoteChecks.set(t,prior.checks.get(t)??'cache-reused');}
    }
   }
   quoteContext={client:c,userId:id};status='ready';message=data===null?'본인 서버 원장 기록 없음':data.watchlist===null?'기존 원장에 관심종목 항목 없음':'본인 기존 서버 원장 관심종목 · 읽기 전용';
   if(omitted)message+=' · 형식/중복/오프라인 제한 '+omitted+'건 표시 제외';
   onChange();return true;
  }catch{if(token===epoch)clear('본인 인증 실패 또는 기존 원장 조회 확인 실패 · 목록 해제');return false;}
 }
 // Called only after the existing Phase-1 history readers have settled.
 async function resolveMissingPrices(options={}){
  if(status!=='ready'||!quoteContext||!getMissingQuotes||!quoteView||quotePending||quoteStopped)return;
  let projected;try{projected=projectWatchlistTickers(tickers,options);}catch{return;}
  const missing=projected.filter(x=>!x.latest&&!attempted.has(x.ticker)&&watchQuoteTicker(x.ticker)).map(x=>x.ticker).slice(0,10);
  if(!missing.length)return;
  const token=epoch;missing.forEach(t=>{attempted.add(t);quoteChecks.set(t,'pending');});
  quotePending=true;quoteAbort=new AbortController();
  try{
   const result=await getMissingQuotes({...quoteContext,tickers:missing,signal:quoteAbort.signal});
   if(token!==epoch)return;
   const found=result instanceof Map?result:result?.quotes,checks=result?.checks;
   for(const t of missing){
    if(found instanceof Map&&found.has(t))quotes.set(t,found.get(t));
    quoteChecks.set(t,checks instanceof Map&&checks.has(t)?checks.get(t):'unconfirmed');
   }
   if(result?.limited===true)quoteStopped=true;
  }catch(error){
   if(token===epoch){
    // Provider errors leave the verified list intact, but a failed owner
    // check cannot leave a prior owner's symbols or prices in the view.
    if(error instanceof WatchQuoteIdentityError)clear('본인 인증 확인 실패 · 기존 관심종목 해제');
    else for(const t of missing)quoteChecks.set(t,'request-failed');
   }
  }
  finally{if(token===epoch){quotePending=false;quoteAbort=null;onChange();}}
 }
 function view(options={}){
  const meta={status,message,updatedAt,count:tickers.length,omitted};
  if(status!=='ready')return {...meta,items:[]};
  try{return {...meta,quotePending,items:projectWatchlistTickers(tickers,options).map(x=>{
   if(x.latest||!quoteView)return x;
   const quote=quoteView(x.ticker,quotes.get(x.ticker));
   return {...x,quote,reportedClose:quote?null:reportedWatchClose(x.ticker),quoteChecked:attempted.has(x.ticker),quoteCheck:!watchQuoteTicker(x.ticker)?'unsupported-symbol':!quote&&quotes.has(x.ticker)?'expired':quoteChecks.get(x.ticker)??(quoteStopped?'not-checked-rate-limit':null)};
  })};}
  catch{return {...meta,message:'시세 표시 확인 대기 · 본인 기존 목록',items:tickers.map(ticker=>({ticker,latest:null,change:null,source:null,status:'가격 확인 대기'}))};}
 }
 return {open,clear,view,resolveMissingPrices};
}
