// Current queue from existing approved register, historical inventory and work packages.
// Prior source evidence is not a current raw-byte audit or empirical acceptance.
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from './audit-phase2-requirements.mjs';
import {buildResidualQueue} from './build-phase2-residual-queue.mjs';
import {acceptanceReadiness} from './audit-phase2-acceptance-readiness.mjs';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const req=(ok,msg)=>{if(!ok)throw Error(msg)};
export function reconcileEmpiricalQueue(trace,mapping,plan,inventory,index,macro,samples){
 const queue=buildResidualQueue(trace,mapping),readiness=acceptanceReadiness(trace,mapping,plan);
 req(queue.total===587&&requirementTextFingerprint(trace)===APPROVED_BASELINE_SHA256&&!readiness.issues.length,'approved queue');
 const rows=new Map(parseQuotedCsv(trace).slice(1).map(x=>[x[0],x]));
 req(inventory?.format==='INVESTLAB_REAL_DATA_INVENTORY_V1'&&inventory.fixturePolicy?.actualLabelAllowed===false&&inventory.fixturePolicy?.modelEligible===false&&Object.values(inventory.authorization??{}).length===8&&Object.values(inventory.authorization).every(x=>x===false),'inventory safeguards');
 const data=inventory.requirements.data,ops=inventory.requirements.operations,all=[...data,...ops];
 req(data.length===42&&ops.length===10&&new Set(all).size===52&&all.every(x=>rows.has(x)),'historical inventory scope');
 const current=queue.items.filter(x=>x.implementationStatus==='미확인'),by=new Map(current.map(x=>[x.id,x]));
 req(current.every(x=>all.includes(x.id)),'new unconfirmed ID requires explicit mapping');
 const assignment=new Map(plan.packages.flatMap(p=>p.requirements.map(q=>[q.id,{packageId:p.id,lane:p.lane,criterion:q.criterion,gate:p.gate}])));
 req(all.every(id=>assignment.has(id)&&assignment.get(id).lane===(data.includes(id)?'DATA':'GATE')),'inventory and package lane mismatch');
 const transitioned=all.filter(id=>!by.has(id)).map(id=>({id,status:rows.get(id)[7],acceptance:rows.get(id)[13]}));
 req(index?.format==='INVESTLAB_RECOVERED_INDEX_SCOPE_V1'&&index.source==='Yahoo Finance unofficial chart endpoint'&&index.gates?.officialCalendarVerified===false&&index.gates?.publisherOriginalVerified===false&&index.gates?.rightsVerified===false&&index.gates?.firstAvailableVerified===false&&index.gates?.actualBacktestPerformed===false&&index.gates?.actualStudyResults===null&&index.gates?.modelEligible===false&&index.gates?.sharedPublicationAllowed===false,'index evidence boundary');
 req(index.series.filter(x=>['NDX','SPX'].includes(x.id)).length===2&&index.series.filter(x=>['NDX','SPX'].includes(x.id)).every(x=>x.priceBasis==='index_close'&&x.rows===index.commonDates&&x.first===index.first&&x.last===index.last)&&Object.values(index.yearCounts).reduce((a,b)=>a+b,0)===index.commonDates,'index coverage');
 req(macro?.format==='INVESTLAB_MACRO_EDITION_STUDY_CHECKPOINT_V1'&&macro.currentRawReaudit===false&&macro.originalReleaseInstantsVerified===false&&macro.rightsVerified===false&&macro.backtestEligible===false&&macro.actualResults===null,'macro evidence boundary');
 req(samples?.format==='INVESTLAB_MACRO_RELEASE_SAMPLES_V1'&&samples.historyComplete===false&&samples.firstAvailableVerified===false&&samples.modelEligible===false&&new Set(samples.records.map(x=>x.id)).size===samples.records.length,'release sample boundary');
 const items=current.map(x=>({id:x.id,stage:x.stage,...assignment.get(x.id),status:x.implementationStatus,acceptance:x.acceptanceStatus,remaining:x.remaining,priorIndexEvidence:index.requirements.find(y=>y.id===x.id)?.available??null,priorIndexGaps:index.requirements.find(y=>y.id===x.id)?.missing??[],actualAcceptanceVerified:false}));
 return {total:queue.total,remaining:queue.remaining,unconfirmed:items.length,lanes:{DATA:items.filter(x=>x.lane==='DATA').length,GATE:items.filter(x=>x.lane==='GATE').length},packages:plan.packages.map(p=>({id:p.id,lane:p.lane,label:p.label,unconfirmed:items.filter(x=>x.packageId===p.id).length})),transitioned,items,priorEvidence:{index:{source:index.source,first:index.first,last:index.last,commonDates:index.commonDates,recent3Years:index.recent3Years,officialCalendarVerified:false},treasury:{...macro.priorEvidence.treasury,currentRawReaudit:false},macroReleaseMetadataCount:samples.records.length,originalFilesPreviouslyAudited:inventory.priorAudit.files,originalFilesCurrentlyReaudited:0},actualAcceptanceVerified:false,actualEmpiricalResults:null,sourceRequests:0,databaseWrites:0,modelEligible:false,opStartApproved:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=new URL('../docs/phase2/',import.meta.url),read=p=>readFileSync(new URL(p,dir),'utf8'),json=p=>JSON.parse(read(p));
 const r=reconcileEmpiricalQueue(read('requirements-traceability.csv'),read('integrated-execution-mapping.csv'),json('acceptance-workpackages-20261215.json'),json('real-data-inventory-20261215.json'),json('recovered-index-scope-20261215.json'),json('macro-edition-study-readiness-checkpoint-20261215.json'),json('macro-release-samples-20261215.json'));
 console.log(JSON.stringify(r,null,2));
}
