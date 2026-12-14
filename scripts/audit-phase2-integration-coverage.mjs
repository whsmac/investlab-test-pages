// D10 integration coverage inventory: links and CI command references, not test results.
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from './audit-phase2-requirements.mjs';
import {acceptanceReadiness} from './audit-phase2-acceptance-readiness.mjs';
export const WORKFLOWS=Object.freeze(['test-phase2-ui-revision','test-phase2-pilot-regression','test-wave-research','phase2-long-scenarios','phase2-ma-structure-research'].map(n=>'.github/workflows/'+n+'.yml'));
const generic=s=>/^(원문 확보|요구사항별)/.test(s);
const paths=s=>s.split(';').map(p=>p.trim()).filter(Boolean);
export function integrationCoverage(trace,mapping,plan,workflows,{exists=()=>true}={}){
 const r=acceptanceReadiness(trace,mapping,plan,{exists});
 const issues=[...r.issues];
 if(r.rows!==587||requirementTextFingerprint(trace)!==APPROVED_BASELINE_SHA256)issues.push('approved baseline mismatch');
 if(WORKFLOWS.some(p=>typeof workflows[p]!=='string'||!workflows[p].includes('feature/phase2-integrated-implementation-20261213')))issues.push('isolated workflow source missing');
 const direct=new Set();
 for(const p of WORKFLOWS){
  // Only explicit node command lines; path filters and indirect imports do not count.
  for(const line of (workflows[p]??'').split(/\r?\n/))if(/\bnode\s+(?:--test\b|tests\/)/.test(line)){
   for(const m of line.matchAll(/(?:^|\s)(tests\/[A-Za-z0-9_./-]+\.mjs)(?=\s|$)/g))direct.add(m[1]);
  }
 }
 const stages=new Map(parseQuotedCsv(mapping).slice(1).map(x=>[x[0],x[1]]));
 const assigned=new Map(plan.packages.flatMap(p=>p.requirements.map(q=>[q.id,{id:p.id,lane:p.lane,criterion:q.criterion}])));
 const items=parseQuotedCsv(trace).slice(1).map(x=>{
  const [id,,, , , ,impl,status,criterion]=x,p=paths(impl),tests=p.filter(v=>v.startsWith('tests/')),source=p.filter(v=>!v.startsWith('tests/')&&!v.startsWith('docs/'));
  const pack=assigned.get(id)??null;
  let lane=status==='대체됨'?'superseded':x[13]==='완료'?'accepted':status==='미확인'?(pack?.lane==='DATA'?'unconfirmed-data':'unconfirmed-gate'):status==='부분 구현'?(generic(criterion)?'partial-generic':'partial-specific'):'other-pending';
  return {id,stage:stages.get(id),lane,status,criterion,remaining:x[12],package:pack,testPaths:tests,directCiTestPaths:tests.filter(t=>direct.has(t)),nonTestImplementationPaths:source,testOnly:p.length>0&&p.every(t=>t.startsWith('tests/')),accepted:x[13]==='완료'};
 });
 const counts={},stageCounts={};
 for(const item of items){counts[item.lane]=(counts[item.lane]??0)+1;const s=stageCounts[item.stage]??={total:0,lanes:{}};s.total++;s.lanes[item.lane]=(s.lanes[item.lane]??0)+1;}
 const partial=items.filter(x=>x.status==='부분 구현');
 const noTestReference=partial.filter(x=>!x.testPaths.length).map(x=>x.id),noDirectCiReference=partial.filter(x=>!x.directCiTestPaths.length).map(x=>x.id),testOnly=partial.filter(x=>x.testOnly).map(x=>x.id);
 return {total:items.length,counts,stageCounts,noTestReference,noDirectCiReference,testOnly,directCommandTestCount:direct.size,issues,items,actualCompletionVerified:false,opStartApproved:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url)),read=p=>readFileSync(resolve(root,p),'utf8'),base='docs/phase2/';
 const r=integrationCoverage(read(base+'requirements-traceability.csv'),read(base+'integrated-execution-mapping.csv'),JSON.parse(read(base+'acceptance-workpackages-20261215.json')),Object.fromEntries(WORKFLOWS.map(p=>[p,read(p)])),{exists:p=>!p.startsWith('/')&&!p.split('/').includes('..')&&existsSync(resolve(root,p))});
 const {items,...summary}=r;console.log(JSON.stringify(process.argv.includes('--full')?r:summary,null,2));if(r.issues.length)process.exitCode=1;
}
