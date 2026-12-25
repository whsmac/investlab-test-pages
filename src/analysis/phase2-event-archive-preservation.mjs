// 23-47. Independently recorded checkpoint of the already approved TEST archive.
// Both the original 12 and the actual subsequently restored 18-entry prefix are independently recorded.
import {reviewNotebook,buildNotebookHistoricalArchive} from './phase2-event-notebook.mjs';
export const APPROVED_EXISTING_RESEARCH_ARCHIVE='policy-alternatives-20261223';
export const EXISTING_RESEARCH_CHECKPOINT=Object.freeze({count:12,headHash:'90c52dc8444db4395f99ead67feae9728f645cb8a021713189e74356dc8e41e9'});
export const CURRENT_RESEARCH_CHECKPOINT=Object.freeze({count:18,headHash:'9678c0066974d6cb08ffd9a23bc9058b07b80e91ede83536970801aa930e5fe5'});
export const ANALYSIS_EDITIONS_RECORDED_AT='2026-12-25T00:54:02Z';
export const SEP_EVENT_FOLLOWUP_CHECKPOINT=Object.freeze({count:3,headHash:'3ef546d4b4c519b2410986bdb06011f70e87b552bd222e37fd57531ddb70687d'});
export function existingResearchCheckpoint(id){
 return id===APPROVED_EXISTING_RESEARCH_ARCHIVE?CURRENT_RESEARCH_CHECKPOINT:id==='official-sep-event-followup-20260916'?SEP_EVENT_FOLLOWUP_CHECKPOINT:undefined;
}
export function summarizeStoredResearchCoverage(packet,anchors,{consent=false,asOf}={}){
 const {records}=reviewNotebook(packet,{consent,asOf});
 // The server packet remains unchanged; historical classification is a view and never a restore filter.
 const history=anchors?.length?buildNotebookHistoricalArchive(packet,anchors,{consent,asOf}):null;
 const old=new Set(history?.archive.historicalIds??[]),cutoffs=new Set(history?.bounds.map(b=>b.ticker)??[]);
 const items=records.map(r=>({id:r.id,number:r.eventResearchNumber,ticker:r.event.ticker,date:r.event.date,versions:r.versions.length,classification:!cutoffs.has(r.event.ticker)?'unclassified':old.has(r.id)?'historical':'recent'}));
 const claims=records.flatMap(r=>r.evidence),versions=records.flatMap(r=>r.versions),notes=versions.filter(v=>v.noteRef).map(v=>v.noteRef);
 const countClaim=kind=>claims.filter(x=>x.claimType===kind).length,countNote=kind=>notes.filter(x=>x.kind===kind).length;
 const content={evidenceEntries:claims.length,sourceEditions:new Set(claims.map(x=>JSON.stringify([x.sourceUrl,x.sourceVersion]))).size,
  declaredFacts:countClaim('fact-claim'),declaredHypotheses:countClaim('hypothesis'),declaredVerificationResults:countClaim('verification-result'),declaredOpinions:countClaim('opinion'),unclassifiedClaims:claims.filter(x=>!x.claimType).length,
  recordedAnalysisNotes:countNote('analysis-opinion'),authorHypotheses:countNote('hypothesis'),researchConclusions:countNote('research-conclusion'),aiAnalysisNotes:countNote('ai-analysis'),referenceNotes:countNote('reference'),attachmentNotes:countNote('attachment'),
  processEditions:versions.filter(v=>v.processRef).length,followupEditions:versions.filter(v=>v.followRef).length,sourceVerified:false,rawOriginalsVerified:false};
 return {items,content,caseCount:items.length,revisionCount:items.reduce((n,r)=>n+r.versions,0),historicalCount:items.filter(r=>r.classification==='historical').length,recentCount:items.filter(r=>r.classification==='recent').length,unclassifiedCount:items.filter(r=>r.classification==='unclassified').length,bounds:history?.bounds??[],restoreIncludesAll:true,modelEligible:false,operationalAccepted:false};
}
