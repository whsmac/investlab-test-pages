// Readiness audit: metadata completeness only, never final functional acceptance.
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {parseQuotedCsv,auditRequirements,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from './audit-phase2-requirements.mjs';
const generic=s=>/^(원문 확보|요구사항별)/.test(s);
export function acceptanceReadiness(trace,mapping,plan,{exists=()=>true}={}){
 const structural=auditRequirements(trace,mapping,{exists});
 const rows=parseQuotedCsv(trace).slice(1),by=new Map(rows.map(r=>[r[0],r]));
 const issues=[...structural.issues];
 if(plan?.format!=='INVESTLAB_ACCEPTANCE_WORKPACKAGES_V1'||plan.acceptanceApproved!==false||plan.op?.startApproved!==false||plan.op?.state!=='deferred'||plan.op?.count!==57||!Array.isArray(plan.packages))throw Error('invalid workpackage contract');
 const assigned=new Set(),packIds=new Set(),summary=[];
 for(const p of plan.packages){
  if(packIds.has(p.id)||!['DATA','GATE'].includes(p.lane)||!p.gate?.trim()||!Array.isArray(p.requirements))throw Error('invalid package');
  packIds.add(p.id);
  let pending=0;
  for(const r of p.requirements){
   if(assigned.has(r.id)||!by.has(r.id)||typeof r.criterion!=='string'||r.criterion.trim().length<12)issues.push('invalid workpackage assignment '+r.id);
   assigned.add(r.id);if(by.get(r.id)?.[7]==='미확인')pending++;
  }
  summary.push({id:p.id,lane:p.lane,assigned:p.requirements.length,currentlyUnconfirmed:pending});
 }
 const unconfirmed=rows.filter(r=>r[7]==='미확인');
 for(const r of unconfirmed)if(!assigned.has(r[0]))issues.push('unassigned unconfirmed '+r[0]);
 const partial=rows.filter(r=>r[7]==='부분 구현');
 const genericPartial=partial.filter(r=>generic(r[8])).map(r=>r[0]);
 const genericUnconfirmed=unconfirmed.filter(r=>generic(r[8])).map(r=>r[0]);
 return {rows:structural.rows,stage:structural.stage,status:structural.status,implementationPaths:structural.implementationPaths,
  partialWithoutImplementation:partial.filter(r=>!r[6].trim()).map(r=>r[0]),genericPartialCriteriaIds:genericPartial,genericUnconfirmedCriteriaIds:genericUnconfirmed,
  workpackages:summary,assignedCount:assigned.size,unconfirmedCount:unconfirmed.length,
  acceptedInTrace:rows.filter(r=>r[13]==='완료').length,issues,actualCompletionVerified:false,opStartApproved:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
 const read=p=>readFileSync(resolve(root,'docs/phase2',p),'utf8');
 const trace=read('requirements-traceability.csv');
 const result=acceptanceReadiness(trace,read('integrated-execution-mapping.csv'),JSON.parse(read('acceptance-workpackages-20261215.json')),{exists:p=>!p.startsWith('/')&&!p.split('/').includes('..')&&existsSync(resolve(root,p))});
 if(result.rows!==587||requirementTextFingerprint(trace)!==APPROVED_BASELINE_SHA256)result.issues.push('approved baseline mismatch');
 console.log(JSON.stringify(result,null,2));if(result.issues.length)process.exitCode=1;
}
