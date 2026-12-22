// Unconfirmed requirement routing, using existing evidence only; never authorizes execution.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {reconcileEmpiricalQueue} from './audit-phase2-empirical-queue.mjs';
import {auditExistingAiStudies} from './audit-phase2-ai-study-dependencies.mjs';
import {auditExisting} from './audit-phase2-stored-policy-consensus.mjs';
const need=(v,m)=>{if(!v)throw Error(m)};
const groups={
 'source-and-empirical': ['recover-existing-permitted-source','verify-rights-and-vintage','freeze-sample-before-empirical-review'],
 'collection-approval-blocked':['confirm-exact-missing-source','obtain-scope-approval-if-needed','no-automatic-collection'],
 'local-integration-review':['check-existing-code-and-local-regression','retain-real-evidence-gate'],
 'approval-blocked':['separate-explicit-approval-required','do-not-execute'],
 'device-followup':['actual-device-and-permission-check','no-device-action-without-approval']
};
export function routeRemaining(queue,routing,ai,policy,credit,sector){
 need(queue.total===587&&queue.unconfirmed===51&&queue.actualAcceptanceVerified===false&&queue.modelEligible===false,'canonical queue');
 need(routing.total===587&&routing.unconfirmed===51&&routing.accepted===0&&routing.operationalDeferred===57,'routing boundary');
 need(ai.summary.blocked===ai.summary.studies&&ai.actualEmpiricalResults===null&&ai.modelEligible===false&&policy.blockers.matchedThreeSourcePolicyWindows===0&&policy.actualEmpiricalResults===null&&policy.modelEligible===false,'study gates');
 need(credit.actualEmpiricalResults===null&&credit.modelEligible===false&&sector.actualCompletionVerified===false,'credit/sector gates');
 const by=new Map(routing.items.map(x=>[x.id,x]));
 need(by.size===51&&queue.items.length===51&&new Set(queue.items.map(x=>x.id)).size===51&&queue.items.every(x=>by.has(x.id)),'same current IDs');
 const items=queue.items.map(x=>{
  const route=by.get(x.id);need(Object.hasOwn(groups,route.route)&&route.actualComplete===false,'route status');
  const evidence=[];
  if(x.priorIndexGaps.length)evidence.push({kind:'index',missing:x.priorIndexGaps});
  const ss=sector.requirements.find(y=>y.id===x.id);if(ss)evidence.push({kind:'sector',missing:[ss.gap]});
  const as=ai.studies.filter(y=>y.requirement===x.id);if(as.length)evidence.push({kind:'ai',blockedStudies:as.map(y=>y.id),missingRoles:[...new Set(as.flatMap(y=>y.dependencies.map(d=>d.id)))]});
  if(policy.requirements.includes(x.id))evidence.push({kind:'policy-consensus',matchedThreeSourceWindows:0});
  if(credit.requirements.includes(x.id))evidence.push({kind:'credit',missing:credit.sources.filter(y=>y.series===0).map(y=>y.kind)});
  return {id:x.id,packageId:x.packageId,lane:x.lane,route:route.route,criterion:x.criterion,recordedRemaining:route.remaining,actions:groups[route.route],evidence,actualComplete:false,executionAuthorized:false};
 });
 const counts=Object.fromEntries(Object.keys(groups).map(k=>[k,items.filter(x=>x.route===k).length]));
 need(Object.keys(counts).every(k=>counts[k]===routing.routeCounts[k]),'route counts');
 return {format:'INVESTLAB_REMAINING_EVIDENCE_ACTION_QUEUE_V1',classification:'development-routing-only',totalRequirements:587,unconfirmed:51,counts,lanes:queue.lanes,items,localReviewIds:items.filter(x=>x.route==='local-integration-review').map(x=>x.id),explicitApprovalOrDeviceIds:items.filter(x=>['collection-approval-blocked','approval-blocked','device-followup'].includes(x.route)).map(x=>x.id),actualAcceptanceVerified:false,actualEmpiricalResults:null,modelEligible:false,operationalDeferred:57,newProviderRequests:0,databaseWrites:0};
}
export function attachLocalIntegrationCheckpoint(queue,handoff,checkpoint,readBytes){
 need(checkpoint?.format==='INVESTLAB_LOCAL_INTEGRATION_CHECKPOINT_V1'&&((checkpoint.reviewDate==='2026-12-15'&&['af922f3beb428a3c9af8d450501acb8325fe0b7e','d13d4489b87b84bdf489f12e0f847a3f8d746518','7aab5a5bf5af9624aebd3972aa36114fa2a397a7','f70da2eee81e351cbf887ebcccfd16be5326bbb0','1bdf0b92a18e4eafbb32e7e4531f71272b4f0834','5509b4974c0635eb0e257e42897248eef89086d6'].includes(checkpoint.sourceCommit))||
  (checkpoint.reviewDate==='2026-12-22'&&checkpoint.sourceCommit==='324152a39dbac65b1b744885a7959e3a9b9e9286'))&&checkpoint.priorHandoff==='docs/phase2/local-integration-handoff-20261215.json','local checkpoint identity');
 need(checkpoint.actualAcceptanceVerified===false&&checkpoint.executionAuthorized===false&&checkpoint.modelEligible===false&&handoff.actualAcceptanceVerified===false&&handoff.modelEligible===false,'local checkpoint gates');
 const ids=queue.localReviewIds,by=new Map(handoff.requirements.map(x=>[x.id,x])),recorded=new Map(checkpoint.requirements.map(x=>[x.id,x]));
 need(ids.length===5&&new Set(ids).size===5&&by.size===5&&recorded.size===5&&checkpoint.requirements.length===5&&handoff.requirements.length===5&&ids.every(id=>by.has(id)&&recorded.has(id)),'local requirement scope');
 const files=[...new Set(handoff.requirements.flatMap(x=>x.files))];
 need(files.length===23&&Object.keys(checkpoint.files).length===23&&files.every(x=>/^(src|tests)\/[a-zA-Z0-9._/-]+\.mjs$/.test(x)&&!x.split('/').includes('..')&&Object.hasOwn(checkpoint.files,x)),'local files scope');
 const driftedFiles=files.filter(path=>{const sha=checkpoint.files[path];need(/^[0-9a-f]{40}$/.test(sha),'blob identity');try{const bytes=readBytes(path);return createHash('sha1').update('blob '+bytes.length+String.fromCharCode(0)).update(bytes).digest('hex')!==sha;}catch{return true;}});
 const evidence=ids.map(id=>{
  const h=by.get(id),r=recorded.get(id);
  need(h.localImplementationPresent===true&&h.actualAcceptanceVerified===false&&h.executionAuthorized===false&&JSON.stringify(h.gaps)===JSON.stringify(r.remainingGaps),'local requirement gates');
  const changed=h.files.filter(x=>driftedFiles.includes(x));
  return {id,recordedFiles:h.files.length,matchingFiles:h.files.length-changed.length,changedOrMissingFiles:changed,remainingGaps:[...h.gaps],nextStep:changed.length?'recheck-changed-local-files':'resolve-remaining-source-or-acceptance-gates',actualComplete:false,executionAuthorized:false};
 });
 return {...queue,localIntegrationCheckpoint:{asOf:checkpoint.reviewDate,sourceCommit:checkpoint.sourceCommit,uniqueFiles:files.length,matchingFiles:files.length-driftedFiles.length,driftedFiles,requirements:evidence,actualAcceptanceVerified:false,executionAuthorized:false,modelEligible:false}};
}
export function auditExistingRemaining(){
 const dir=new URL('../docs/phase2/',import.meta.url),read=n=>readFileSync(new URL(n,dir),'utf8'),load=n=>JSON.parse(read(n+'-20261215.json'));
 const q=reconcileEmpiricalQueue(read('requirements-traceability.csv'),read('integrated-execution-mapping.csv'),load('acceptance-workpackages'),load('real-data-inventory'),load('recovered-index-scope'),load('macro-edition-study-readiness-checkpoint'),load('macro-release-samples'));
 const queue=routeRemaining(q,load('residual-work-routing'),auditExistingAiStudies(),auditExisting(),load('credit-definition-gap'),load('sector-requirement-gap-audit'));
 return attachLocalIntegrationCheckpoint(queue,load('local-integration-handoff'),JSON.parse(read('local-integration-checkpoint-1117-20261222.json')),path=>readFileSync(new URL('../'+path,import.meta.url)));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(auditExistingRemaining(),null,2));
