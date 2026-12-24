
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

// Same-page reuse of the already-consented 11 event anchors. Consumers must
// supply their own exact observed index rows and cutoff; no price source is fetched.
let historicalEventReader=null,historicalEventOpener=null;
const historicalEventListeners=new Set();
export function registerLongHistoricalEvents(read,open){historicalEventReader=read;historicalEventOpener=open;}
export function readLongHistoricalEvents(ticker,rows,cutoff){
 return historicalEventReader?historicalEventReader(ticker,rows,cutoff):{events:[],markers:[],total:0,packetCount:0};
}
export function openLongHistoricalEvent(event,group=[event]){historicalEventOpener?.(event,group);}
export function subscribeLongHistoricalEvents(listener){historicalEventListeners.add(listener);return ()=>historicalEventListeners.delete(listener);}
export function notifyLongHistoricalEvents(){for(const listener of historicalEventListeners)listener();}
