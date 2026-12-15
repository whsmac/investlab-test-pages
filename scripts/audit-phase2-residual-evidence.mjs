// Read-only audit of dated evidence metadata. Does not query GitHub or promote acceptance.
import {auditRequirements,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from './audit-phase2-requirements.mjs';
import {buildResidualQueue} from './build-phase2-residual-queue.mjs';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
export function auditResidualEvidence(trace,mapping,manifest,{exists=()=>false,ancestor=()=>false}={}){
 const a=auditRequirements(trace,mapping,{exists});
 req(a.issues.length===0&&a.rows===587&&a.mappingRows===587&&requirementTextFingerprint(trace)===APPROVED_BASELINE_SHA256,'canonical requirement audit failed');
 const q=buildResidualQueue(trace,mapping),by=new Map(q.items.map(x=>[x.id,x]));
 req(exact(manifest,['format','recordedDate','verifiedHead','scope','actualAcceptanceVerified','items'])&&manifest.format==='INVESTLAB_RESIDUAL_EVIDENCE_SNAPSHOT_V1'&&manifest.recordedDate==='2026-12-15'&&sha(manifest.verifiedHead)&&manifest.scope==='203-209'&&manifest.actualAcceptanceVerified===false&&Array.isArray(manifest.items)&&manifest.items.length===7,'evidence snapshot schema');
 const seen=new Set(),commits=new Set(),runs=new Set(),groups=new Map();
 let last=null,pending=false,linked=0;
 for(const [i,x] of manifest.items.entries()){
  req(exact(x,['round','requirementId','commit','implementation','test','evidence','runId','status'])&&x.round===203+i&&by.has(x.requirementId)&&sha(x.commit)&&!commits.has(x.commit)&&['verified-development-linked','ci-pending','candidate-only'].includes(x.status),'evidence identity');
  req(last===null||ancestor(last,x.commit),'candidate ancestry');last=x.commit;commits.add(x.commit);
  const prefix='docs/phase2-d10-residual-'+x.round+'-';
  req(/^src\/analysis\/phase2-[a-z0-9-]+\.mjs$/.test(x.implementation)&&/^tests\/phase2-[a-z0-9-]+\.test\.mjs$/.test(x.test)&&x.evidence.startsWith(prefix)&&/^[a-z0-9-]+\.md$/.test(x.evidence.slice(prefix.length))&&[x.implementation,x.test,x.evidence].every(p=>exists(p)),'missing or unsafe evidence path');
  req(!seen.has(x.evidence),'duplicate evidence');seen.add(x.evidence);
  if(x.status==='candidate-only')req(x.runId===null,'candidate has CI claim');else{req(Number.isSafeInteger(x.runId)&&x.runId>0&&!runs.has(x.runId),'CI run identity');runs.add(x.runId)}
  if(x.status==='verified-development-linked'){req(!pending&&ancestor(x.commit,manifest.verifiedHead),'linked prefix conflict');linked++}else pending=true;
  const row=by.get(x.requirementId),g=groups.get(x.requirementId)??{id:row.id,stage:row.stage,canonicalImplementationStatus:row.implementationStatus,canonicalAcceptanceStatus:row.acceptanceStatus,evidence:[]};
  g.evidence.push({round:x.round,commit:x.commit,status:x.status,runId:x.runId});groups.set(g.id,g);
 }
 req(linked>0&&manifest.items[linked-1].commit===manifest.verifiedHead,'verified head mismatch');
 return {total:q.total,remaining:q.remaining,unconfirmed:q.unconfirmed,superseded:q.superseded.length,accepted:q.completed.length,stageCounts:q.stageCounts,evidenceRounds:manifest.items.length,linkedAtSnapshot:linked,pendingAtSnapshot:manifest.items.length-linked,requirementsWithEvidence:groups.size,groups:[...groups.values()],actualAcceptanceVerified:false,liveCiChecked:false,canonicalRegisterChanged:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim(),read=p=>readFileSync(resolve(root,'docs/phase2',p),'utf8');
 const result=auditResidualEvidence(read('requirements-traceability.csv'),read('integrated-execution-mapping.csv'),JSON.parse(read('residual-evidence-203-209-20261215.json')),{exists:p=>existsSync(resolve(root,p)),ancestor:(a,b)=>{try{execFileSync('git',['merge-base','--is-ancestor',a,b],{cwd:root,stdio:'ignore'});return true}catch{return false}}});
 console.log(JSON.stringify(result,null,2));
}
