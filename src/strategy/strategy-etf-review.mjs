// Keep the original owner document key. Revision 2 stores the Phase 1 row format.
// The superseded five-day evidence stays archived and is never a second feed.
const key='etf_daily_review_20261222_v1';
const recent=new WeakMap();
export async function loadStoredHistory(client,owner){
 if(!client||!owner)return [];
 const prev=recent.get(client);
 if(prev?.owner===owner&&Date.now()<prev.until)return prev.pending;
 const pending=readOwnerHistory(client,owner);
 recent.set(client,{owner,pending,until:Date.now()+15*60*1000});
 try{
  const rows=await pending;
  if(!rows.length&&recent.get(client)?.pending===pending)recent.delete(client);
  return rows;
 }catch(error){
  if(recent.get(client)?.pending===pending)recent.delete(client);
  throw error;
 }
}
async function readOwnerHistory(client,owner){
 const {data,error}=await client.from('investlab_phase2_documents')
  .select('user_id,module,document_key,revision,format:payload->>format,rows:payload->rows')
  .eq('user_id',owner).eq('module','research_reference').eq('document_key',key).maybeSingle();
 if(error||!data)return [];
 if(data.user_id!==owner||data.document_key!==key||data.module!=='research_reference'||
    !Number.isInteger(data.revision)||data.revision<2||data.format!=='PILOT_PUBLIC_HISTORY_V1'||!Array.isArray(data.rows))throw Error('게시 이력 접근 범위 확인 필요');
 const rows=data.rows.map(r=>({...r,privateHistory:true}));
 // Retain the existing raw benchmark when the published file stops earlier.
 try{
  const {data:prices,error:failed}=await client.from('market_price_observations')
   .select('trading_date,close_price,companies!inner(ticker)').eq('companies.ticker','TSLA')
   .eq('currency','USD').eq('price_basis','raw').gte('trading_date','2026-11-27').lte('trading_date','2026-12-20');
  if(!failed)for(const r of prices||[]){
   const close=Number(r.close_price);
   rows.push({ticker:'TSLA',date:r.trading_date,close,as_traded_close:close,privateHistory:true});
  }
 }catch{/* Existing ETF history is usable without benchmark access. */}
 return rows;
}

// A new publication supersedes its database snapshot. Never overwrite a
// same-day published split factor with a previously stored raw close.
export function combineHistory(published,stored){
 const keys=new Set(published.map(r=>r.ticker+'|'+r.date));
 return [...published,...stored.filter(r=>!keys.has(r.ticker+'|'+r.date))];
}
