
 // Same-page, in-memory reuse of the user-selected long-history CSV only.
let snapshot=null;const listeners=new Set();
export function readLongResearchPriceContext(){return snapshot;}
export function subscribeLongResearchPriceContext(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
export function updateLongResearchPriceContext(data){
 if(caseInput)setCaseInput(null);
 snapshot=data?Object.freeze({ticker:data.ticker,source:data.source,baseDate:data.baseDate,rows:Object.freeze(data.rows.map(r=>Object.freeze({date:r.date,close:r.close})))}):null;
 for(const l of listeners)l();
}

// A case packet lives no longer than the price input and separate case consent.
let caseInput=null;
const caseListeners=new Set();
export function readCaseInput(){return caseInput;}
export function onCaseInput(listener){caseListeners.add(listener);return ()=>caseListeners.delete(listener);}
export function setCaseInput(value){
 caseInput=value;
 for(const listener of caseListeners)listener();
}
