import {tradeSettlement,tradeExecutionPrice,isBrokerageEntry} from './pilot-brokerage-settlement.mjs';
const stock=e=>['BUY','SELL'].includes(e.type);
const close=(a,b,t=1e-7)=>typeof a==='number'&&typeof b==='number'&&Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=t;
const proofSame=(a,b)=>{
 const ac=a.brokerage?.postCash,bc=b.brokerage?.postCash;
 if(!ac||!bc)return false;
 const keys=Object.keys(ac).sort(),other=Object.keys(bc).sort();
 return keys.length===other.length&&keys.every((k,i)=>k===other[i]&&close(ac[k],bc[k],1e-6))&&(!stock(a)||close(a.brokerage.postQty,b.brokerage.postQty));
};
function economicSame(a,b){
 if(a.accountId!==b.accountId||a.date!==b.date||a.type!==b.type||a.currency!==b.currency)return false;
 if(stock(a))return a.symbol===b.symbol&&close(Number(a.qty),Number(b.qty))&&close(tradeExecutionPrice(a),tradeExecutionPrice(b))&&close(tradeSettlement(a),tradeSettlement(b),1e-6);
 return close(Number(a.amount),Number(b.amount),1e-6)&&(a.type!=='FX'||a.toCurrency===b.toCurrency&&close(Number(a.toAmount),Number(b.toAmount),1e-6));
}
const source=e=>e.brokerage?.broker==='samsung'&&typeof e.brokerage.reference==='string'&&/^[1-9]\d*(?::KRW-TAX)?$/.test(e.brokerage.reference);
function compatible(a,b){
 if(!isBrokerageEntry(a)||!isBrokerageEntry(b)||!source(b))return false;
 if(a.brokerage.broker&&a.brokerage.broker!=='samsung')return false;
 if(a.brokerage.reference!==undefined&&String(a.brokerage.reference)!==b.brokerage.reference)return false;
 return economicSame(a,b)&&proofSame(a,b);
}
// Legacy source records may have an unrelated ID or document-global sequence.
// Exact economics + per-row source balances, uniquely matched one-to-one, are
// required. Never equate manually entered trades with source records.
export function reconcileSamsungOverlap(ledger,accountId,entries){
 const prior=ledger.entries.filter(e=>e.accountId===accountId);
 const index=new Map(),byId=new Map(prior.map(e=>[e.id,e]));
 for(const e of prior){const a=index.get(e.date)||[];a.push(e);index.set(e.date,a);}
 const lastDate=prior.reduce((d,e)=>e.date>d?e.date:d,'');
 const matched=new Map(),used=new Set(),issues=[];
 const incoming=entries.filter(source);
 for(const r of incoming){
  const exact=byId.get(r.id);
  if(exact&&!compatible(exact,r)){issues.push({id:r.id,date:r.date,kind:'conflict'});continue;}
  if(r.date>lastDate&&!exact)continue;
  const candidates=(index.get(r.date)||[]).filter(p=>compatible(p,r));
  if(candidates.length===1&&(!exact||candidates[0].id===exact.id)&&!used.has(candidates[0].id)){
   matched.set(r.id,candidates[0].id);used.add(candidates[0].id);
  }else{
   const manual=(index.get(r.date)||[]).some(p=>!isBrokerageEntry(p)&&economicSame(p,r));
   issues.push({id:r.id,date:r.date,kind:candidates.length?'ambiguous':manual?'manual':'unmatched'});
  }
 }
 // A document spanning the existing tail must not skip existing economic
 // activity inside its overlap. Opening positions are not statement trades.
 if(incoming.length===entries.length&&incoming.length){
  const first=incoming.reduce((d,e)=>e.date<d?e.date:d,incoming[0].date);
  const last=incoming.reduce((d,e)=>e.date>d?e.date:d,incoming[0].date);
  if(last>lastDate)for(const p of prior){
   if(p.date>=first&&p.date<=lastDate&&p.type!=='OPEN'&&!used.has(p.id))
    issues.push({id:p.id,date:p.date,kind:'existing-unmatched'});
  }
 }
 return {matched,issues};
}
