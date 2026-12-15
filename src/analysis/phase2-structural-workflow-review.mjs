// Read-only workflow routing from recomputed vintage snapshots and existing notebook.
import {replayStructuralVintages} from './phase2-structural-vintage-replay.mjs';
import {reviewNotebook,reviewNotebookLineage} from './phase2-event-notebook.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export async function reviewStructuralWorkflow(p,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','replay','notebook'])&&p.format==='INVESTLAB_STRUCTURAL_WORKFLOW_LOCAL_V1','local consent/schema');
 const replay=await replayStructuralVintages(p.replay,{consent,asOf}),view=reviewNotebook(p.notebook,{consent,asOf});
 const last=replay.snapshots.at(-1),history=new Map(),current=new Map(last.candidates.map(c=>[c.identityId,c]));
 for(const s of replay.snapshots)for(const c of s.candidates){if(!history.has(c.identityId))history.set(c.identityId,{firstSeen:s.cutoff,lastSeen:s.cutoff,candidate:c});else history.get(c.identityId).lastSeen=s.cutoff}
 const byId=new Map(view.records.map(r=>[r.event.id,r])),selected=new Map(last.selected.map(r=>[r.date,r])),tasks=[];
 for(const [id,h] of history){
  const c=h.candidate,r=byId.get(id),active=current.has(id);
  const item={identityId:id,candidateId:c.candidateId,ticker:replay.ticker,qualificationDate:c.qualificationDate,firstSeen:h.firstSeen,lastSeen:h.lastSeen,current:active,researchId:r?.id??null,notebookVersion:r?.versions.at(-1)?.version??null,notebookStatus:r?.status??null,status:null,nextAction:null,observedOutcomeCount:0,forecastEvaluationStatus:'not-a-frozen-forecast'};
  const finish=(status,nextAction)=>{item.status=status;item.nextAction=nextAction;tasks.push(item)};
  if(r&&(r.event.ticker!==replay.ticker||r.event.date!==c.qualificationDate||instant(r.versions[0].recordedAt)<instant(h.firstSeen))){finish('identity-or-chronology-mismatch','review-link');continue}
  if(!active){finish('historical-identity-only','review-revision-without-overwrite');continue}
  if(!r){finish('unregistered','offer-local-research-draft');continue}
  const lineage=reviewNotebookLineage(p.notebook,{researchId:r.id,consent,asOf}),latest=lineage.rows.at(-1);
  const completed=r.status==='completed';
  if(!latest){finish('process-missing',completed?'manual-reopen-and-review-process':'select-six-stage-research');continue}
  const entry=r.versions.find(v=>v.version===latest.notebookVersion);
  if(instant(entry.processRef.asOf)<instant(h.firstSeen)){finish('process-before-discovery','review-chronology');continue}
  const f=r.versions.filter(v=>v.followRef?.processNotebookVersion===latest.notebookVersion).at(-1);
  if(f){
   const source=p.replay.design.providerId+' '+p.replay.design.sourceUrl;
   const expected=last.selected.filter(x=>x.date>=c.qualificationDate&&x.date<=f.followRef.rows.at(-1).date);
   const vintageAtRecording=replay.snapshots.filter(s=>instant(s.cutoff)<=instant(f.recordedAt)).at(-1);
   const atRecording=new Map(vintageAtRecording?.selected.map(x=>[x.date,x])??[]);
   if(f.followRef.source!==source||expected.length!==f.followRef.rows.length||f.followRef.rows.some((x,i)=>expected[i]?.date!==x.date||expected[i]?.status!=='included'||selected.get(x.date)?.close!==x.close||atRecording.get(x.date)?.status!=='included'||atRecording.get(x.date)?.close!==x.close)){finish('followup-source-or-vintage-mismatch','review-original-followup');continue}
   item.observedOutcomeCount=latest.latestFollowup.outcomes.filter(x=>x.status==='observed').length;
   if(completed){finish('completed-local',item.observedOutcomeCount===6?'manual-reopen-if-needed':'manual-reopen-and-review-followup');continue}
   finish(item.observedOutcomeCount===6?'observation-window-complete':'followup-partial',item.observedOutcomeCount===6?'review-empirical-prerequisites':'offer-followup-extension');continue
  }
  finish('followup-missing',completed?'manual-reopen-and-review-followup':'offer-followup-draft')
 }
 for(const r of view.records.filter(r=>!history.has(r.event.id)))tasks.push({identityId:r.event.id,researchId:r.id,ticker:r.event.ticker,qualificationDate:r.event.date,current:false,status:'not-in-replay',nextAction:'retain-unlinked-research',forecastEvaluationStatus:'not-a-frozen-forecast'});
 const counts={};for(const t of tasks)counts[t.status]=(counts[t.status]??0)+1;
 return {format:'INVESTLAB_STRUCTURAL_WORKFLOW_REVIEW_V1',classification:replay.classification,visibility:'private-local-only',asOf,cutoff:last.cutoff,counts,tasks,notebookUnchanged:true,actualSourceVerified:false,calendarVerified:false,firstAvailableVerified:false,actualEvaluatedWindows:0,automaticResearchCreated:false,automaticReanalysis:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}
