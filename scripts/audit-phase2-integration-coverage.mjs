// D10 integration coverage inventory: links and CI command references, not test results.
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from './audit-phase2-requirements.mjs';
import {acceptanceReadiness} from './audit-phase2-acceptance-readiness.mjs';
export const WORKFLOWS=Object.freeze(['test-phase2-ui-revision','test-phase2-pilot-regression','test-wave-research','phase2-long-scenarios','phase2-ma-structure-research'].map(n=>'.github/workflows/'+n+'.yml'));
const generic=s=>/^(원문 확보|요구사항별)/.test(s);
const paths=s=>s.split(';').map(p=>p.trim()).filter(Boolean);

// Residual 88: explicit module references only; keep unresolved mapping visible.
export function explicitModuleReferences(label){
 const ids=new Set();
 for(const m of label.matchAll(/\b(0[89]|1[0-5])(?:~(0[89]|1[0-5]))?(?:\((?:신|구\d+)\))?/g)){
  const from=Number(m[1]),to=Number(m[2]??m[1]);
  if(to<from)continue;
  for(let i=from;i<=to;i++)ids.add(String(i).padStart(2,'0'));
 }
 return [...ids].sort();
}
export function residualTriage(items,rows){
 const names=['시장 종합현황','과거 유사패턴 연구','시장 구조·중장기 전망','시장 주요 이벤트 연구','예측성과·자료 관리','공동 투자 지식센터','기관 전망·투자동향'];
 const modules=Object.fromEntries(names.map((name,i)=>[String(i+8).padStart(2,'0'),{name,ids:[],partial:0,unconfirmed:0,superseded:0,other:0}]));
 const unassigned=[],commonOnly=[],unresolved=[],legacyBriefing=[],work=[];
 const by=new Map(rows.map(r=>[r[0],r]));
 for(const item of items){
  const label=by.get(item.id)[4],rawRefs=explicitModuleReferences(label),old=Number(item.id.split('-')[0])<26;
  // Requirement 26 transfers old briefing to overview/knowledge center; old 15 becomes current 14.
  // Do not infer the specific destination of individual old briefing requirements.
  const refs=[...new Set(rawRefs.flatMap(id=>old&&id==='14'?[]:old&&id==='15'?['14']:id==='15'?[]:[id]))].sort();
  if(old&&rawRefs.includes('14'))legacyBriefing.push(item.id);
  if(!refs.length&&!(old&&rawRefs.includes('14'))){if(/원문 대조/.test(label))unresolved.push(item.id);else if(/공통|전체/.test(label))commonOnly.push(item.id);else unassigned.push(item.id);}
  for(const id of refs){const m=modules[id];m.ids.push(item.id);m[item.status==='부분 구현'?'partial':item.status==='미확인'?'unconfirmed':item.status==='대체됨'?'superseded':'other']++;}
  if(item.accepted||item.lane==='superseded')continue;
  // These are separate work signals, not new requirements or estimates of completion.
  const signals=[];
  if(item.status==='부분 구현'&&!item.testPaths.length)signals.push('missing-test-reference');
  else if(item.status==='부분 구현'&&!item.directCiTestPaths.length)signals.push('missing-direct-ci-reference');
  if(generic(item.criterion))signals.push('generic-criterion');
  if(!refs.length&&/원문 대조/.test(label))signals.push('module-mapping-unresolved');
  if(old&&rawRefs.includes('14'))signals.push('legacy-briefing-transfer-review');
  if(item.status==='미확인')signals.push('unconfirmed');
  if(item.package?.lane==='DATA')signals.push('data-acceptance-gate');
  if(item.package?.lane==='GATE')signals.push('external-acceptance-gate');
  work.push({id:item.id,stage:item.stage,moduleRefs:refs,signals,packageId:item.package?.id??null});
 }
 const counts={};for(const x of work)for(const k of x.signals)counts[k]=(counts[k]??0)+1;
 return {modules,unresolved,commonOnly,unassigned,legacyBriefing,work,signalCounts:counts,remainingCount:work.length,countsAreNonExclusive:true,actualCompletionVerified:false,opStartApproved:false};
}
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
 const triage=residualTriage(items,parseQuotedCsv(trace).slice(1));
 return {total:items.length,counts,stageCounts,triage,noTestReference,noDirectCiReference,testOnly,directCommandTestCount:direct.size,issues,items,actualCompletionVerified:false,opStartApproved:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url)),read=p=>readFileSync(resolve(root,p),'utf8'),base='docs/phase2/';
 const r=integrationCoverage(read(base+'requirements-traceability.csv'),read(base+'integrated-execution-mapping.csv'),JSON.parse(read(base+'acceptance-workpackages-20261215.json')),Object.fromEntries(WORKFLOWS.map(p=>[p,read(p)])),{exists:p=>!p.startsWith('/')&&!p.split('/').includes('..')&&existsSync(resolve(root,p))});
 const {items,triage,...summary}=r;const {work,modules,...t}=triage;summary.triage={...t,modules:Object.fromEntries(Object.entries(modules).map(([id,{ids,...m}])=>[id,{...m,total:ids.length}]))};console.log(JSON.stringify(process.argv.includes('--full')?r:summary,null,2));if(r.issues.length)process.exitCode=1;
}
