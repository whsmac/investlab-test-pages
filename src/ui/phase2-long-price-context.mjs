
 // Same-page, in-memory reuse of the user-selected long-history CSV only.
let snapshot=null;const listeners=new Set();
export function readLongResearchPriceContext(){return snapshot;}
export function subscribeLongResearchPriceContext(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
export function updateLongResearchPriceContext(data){
 snapshot=data?Object.freeze({ticker:data.ticker,source:data.source,baseDate:data.baseDate,rows:Object.freeze(data.rows.map(r=>Object.freeze({date:r.date,close:r.close})))}):null;
 for(const l of listeners)l();
}
