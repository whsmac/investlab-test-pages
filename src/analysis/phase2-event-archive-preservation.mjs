// 23-47. Independently recorded checkpoint of the already approved TEST archive.
// The known 12-entry prefix must remain present even after a fresh browser session.
import {reviewNotebook,buildNotebookHistoricalArchive} from './phase2-event-notebook.mjs';
export const APPROVED_EXISTING_RESEARCH_ARCHIVE='policy-alternatives-20261223';
export const EXISTING_RESEARCH_CHECKPOINT=Object.freeze({count:12,headHash:'90c52dc8444db4395f99ead67feae9728f645cb8a021713189e74356dc8e41e9'});
export function existingResearchCheckpoint(id){
 return id===APPROVED_EXISTING_RESEARCH_ARCHIVE?EXISTING_RESEARCH_CHECKPOINT:undefined;
}
export function summarizeStoredResearchCoverage(packet,anchors,{consent=false,asOf}={}){
 const {records}=reviewNotebook(packet,{consent,asOf});
 // The server packet remains unchanged; historical classification is a view and never a restore filter.
 const history=anchors?.length?buildNotebookHistoricalArchive(packet,anchors,{consent,asOf}):null;
 const old=new Set(history?.archive.historicalIds??[]),cutoffs=new Set(history?.bounds.map(b=>b.ticker)??[]);
 const items=records.map(r=>({id:r.id,number:r.eventResearchNumber,ticker:r.event.ticker,date:r.event.date,versions:r.versions.length,classification:!cutoffs.has(r.event.ticker)?'unclassified':old.has(r.id)?'historical':'recent'}));
 return {items,caseCount:items.length,revisionCount:items.reduce((n,r)=>n+r.versions,0),historicalCount:items.filter(r=>r.classification==='historical').length,recentCount:items.filter(r=>r.classification==='recent').length,unclassifiedCount:items.filter(r=>r.classification==='unclassified').length,bounds:history?.bounds??[],restoreIncludesAll:true,modelEligible:false,operationalAccepted:false};
}
