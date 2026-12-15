// Read-only triage of explicitly supplied process revisions; never auto-apply.
import {reviewStructuralWorkflow} from './phase2-structural-workflow-review.mjs';
import {reviewNotebook} from './phase2-event-notebook.mjs';
import {reviewEventProcess,compareEventProcessRevisions} from './phase2-event-process.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(x);
const priority=['blocked','counterevidence-review','substantive-review','record-quality-review','no-change'];
export async function reviewEventRereviewQueue(p,{consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(p,['format','workflow','proposals'])&&p.format==='INVESTLAB_EVENT_REREVIEW_QUEUE_LOCAL_V1'&&Array.isArray(p.proposals)&&p.proposals.length<=100,'local consent/schema');
 req(new TextEncoder().encode(JSON.stringify(p)).length<=16000000,'local packet bound');
 const workflow=await reviewStructuralWorkflow(p.workflow,{consent,asOf}),view=reviewNotebook(p.workflow.notebook,{consent,asOf});
 const records=new Map(view.records.map(r=>[r.id,r])),tasks=new Map(workflow.tasks.filter(t=>t.researchId).map(t=>[t.researchId,t]));
 const seen=new Set(),counts=new Map();
 for(const a of p.proposals){
  req(exact(a,['id','researchId','eventId','baseProcessNotebookVersion','receivedAt','proposedAsOf','packet'])&&[a.id,a.researchId,a.eventId].every(tok)&&!seen.has(a.id)&&Number.isInteger(a.baseProcessNotebookVersion)&&a.baseProcessNotebookVersion>=1&&instant(a.receivedAt)!==null&&instant(a.proposedAsOf)!==null&&instant(a.proposedAsOf)<=instant(a.receivedAt)&&instant(a.receivedAt)<=now,'proposal identity and chronology');
  seen.add(a.id);counts.set(a.researchId,(counts.get(a.researchId)??0)+1)
 }
 const queue=[];
 for(const a of p.proposals){
  const r=records.get(a.researchId),task=tasks.get(a.researchId),base=r?.versions.filter(v=>v.processRef).at(-1);
  const out={id:a.id,researchId:a.researchId,eventId:a.eventId,receivedAt:a.receivedAt,proposedAsOf:a.proposedAsOf,baseProcessNotebookVersion:a.baseProcessNotebookVersion,currentProcessNotebookVersion:base?.version??null,currentNotebookVersion:r?.versions.at(-1)?.version??null,status:null,priority:null,reasons:[],added:[],changedStages:[],reopenRequired:r?.status==='completed',priorResultsPreserved:true};
  const block=reason=>{out.status=reason;out.priority='blocked';out.reasons=[reason]};
  if(!r||r.event.id!==a.eventId)block('event-mismatch');
  else if(!base||base.version!==a.baseProcessNotebookVersion)block('missing-or-stale-base');
  else if(instant(base.recordedAt)>=instant(a.proposedAsOf)||instant(r.versions.at(-1).recordedAt)>instant(a.receivedAt))block('proposal-chronology-mismatch');
  else if(counts.get(a.researchId)>1)block('competing-proposals');
  else if(!task||!task.current||['identity-or-chronology-mismatch','process-before-discovery','followup-source-or-vintage-mismatch'].includes(task.status))block('workflow-link-review');
  else{
   try{
    reviewEventProcess(a.packet,{event:r.event,consent,asOf:a.proposedAsOf});
    const x=compareEventProcessRevisions(base.processRef.packet,a.packet,{event:r.event,consent,previousAsOf:base.processRef.asOf,asOf:a.proposedAsOf}),c=x.reviewCandidate;
    out.status=c.status;out.reasons=c.reasons;out.changedStages=x.changedStages;
    out.added=c.addedRows.map(e=>({...e,receivedAt:a.receivedAt,previouslyKnown:false,eligibleAsOriginalForecastEvidence:false}));
    out.priority=c.newlyLinkedContrary.length||c.removedCounterRefs.length?'counterevidence-review':c.status==='research-review-candidate'?'substantive-review':c.status==='record-quality-review'?'record-quality-review':'no-change';
    out.newlyLinkedContrary=c.newlyLinkedContrary;out.removedCounterRefs=c.removedCounterRefs;
   }catch{block('invalid-revision-or-original-changed')}
  }
  out.nextAction=out.priority==='blocked'?'resolve-link-or-input':out.priority==='no-change'?'retain-original':out.reopenRequired?'explicit-reopen-and-review':'explicit-review';
  queue.push(out)
 }
 queue.sort((a,b)=>priority.indexOf(a.priority)-priority.indexOf(b.priority)||instant(a.receivedAt)-instant(b.receivedAt)||a.id.localeCompare(b.id));
 return {format:'INVESTLAB_EVENT_REREVIEW_QUEUE_REVIEW_V1',classification:workflow.classification,visibility:'private-local-only',asOf,workflowCutoff:workflow.cutoff,counts:Object.fromEntries(priority.map(k=>[k,queue.filter(x=>x.priority===k).length])),queue,priorityIsWorkflowNotMarketRisk:true,notebookUnchanged:true,sourceVerified:false,actualFirstAvailabilityVerified:false,automaticReanalysis:false,automaticResearchUpdate:false,actualEvaluatedWindows:0,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}
