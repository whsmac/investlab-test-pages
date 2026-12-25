// Only the already approved private receipt metadata is used. No document is fetched,
// and neither a matching URL nor a matching hash grants rights or verifies forecast values.
import {HANSUK_REPORT_COMPLETE} from './phase2-hansuk-report-complete-20261225.mjs';
import {HANSUK_REPORT_MUSE} from './phase2-hansuk-report-muse-20261225.mjs';

const documents=new Map();
for(const f of HANSUK_REPORT_COMPLETE.files){
 documents.set(f.sha256,{number:f.number,part:f.part,
  edition:f.number===13?'historical-summary':'current',urls:[...new Set([f.url,f.effectiveUrl].filter(Boolean))],receipts:1});
}
for(const f of HANSUK_REPORT_MUSE.files){
 const prior=documents.get(f.sha256);
 if(prior)prior.receipts++;
 else documents.set(f.sha256,{number:f.number,part:f.part,edition:'current',urls:[],receipts:1});
}
const publicIdentity=d=>({number:d.number,part:d.part,edition:d.edition,receipts:d.receipts});
export function retainedReportIdentity(sha256){
 const d=typeof sha256==='string'&&/^[a-f0-9]{64}$/.test(sha256)&&documents.get(sha256);
 return d?publicIdentity(d):null;
}
export function retainedReportUrlCandidates(url){
 if(typeof url!=='string'||!url)return [];
 return [...documents.values()].filter(d=>d.urls.includes(url)).map(publicIdentity);
}
export function retainedReportIdentitySummary(){
 const values=[...documents.values()],receipts=values.reduce((n,d)=>n+d.receipts,0);
 return {receipts,uniqueFiles:values.length,duplicateReceipts:receipts-values.length,
  originalListNumbers:new Set(values.map(d=>d.number)).size,rightsVerified:false,modelEligible:false};
}
