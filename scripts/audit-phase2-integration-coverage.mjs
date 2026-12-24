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
 if(typeof label!=='string')return [];
 for(const m of label.matchAll(/\b(0[89]|1[0-5])(?:~(0[89]|1[0-5]))?(?:\((?:신|구\d+)\))?/g)){
  const from=Number(m[1]),to=Number(m[2]??m[1]);
  if(to<from)continue;
  for(let i=from;i<=to;i++)ids.add(String(i).padStart(2,'0'));
 }
 return [...ids].sort();
}
// The approved trace is immutable. Its legacy numbers are interpreted by the
// existing 839 responsibility table, not the numeric prefix of the requirement ID.
const SERVICE_REFS=new Set(['common','weekly']);
const VALID_ROLES=new Set(['08','09','10','11','12','13','14',...SERVICE_REFS]);
const TRANSFER_IDS=['17-12','21-7','23-33','25-47','25-48','25-49','25-70','25-77','25-78'];
const BODY_IDS=['17','26','25-15','26-1','26-7','26-8','26-9'];
function responsibilityIndex(rows,table){
 const issues=[],byId=new Map(rows.map(r=>[r[0],r[4]])),mapped=new Map(),body=new Map();
 const validRefs=refs=>Array.isArray(refs)&&refs.length>0&&new Set(refs).size===refs.length&&refs.every(x=>VALID_ROLES.has(x));
 const equal=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
 if(table?.format!=='INVESTLAB_PHASE2_CURRENT_BRIEFING_RESPONSIBILITY_V1'||!Array.isArray(table.legacyModuleFields)||!Array.isArray(table.currentInstitutionModuleFields)){
  return {mapped,body,issues:['briefing responsibility missing or invalid']};
 }
 for(const [group,kind] of [[table.legacyModuleFields,'legacy'],[table.currentInstitutionModuleFields,'current']]){
  for(const x of group){
   const raw=explicitModuleReferences(x?.originalModule??''),refs=kind==='legacy'?x?.responsibility:[...raw,...(/공통/.test(x?.originalModule??'')?['common']:[])];
   if(!byId.has(x?.id)||byId.get(x.id)!==x.originalModule||mapped.has(x.id)||!raw.some(k=>k==='14'||k==='15')||!validRefs(refs)||kind==='current'&&(!raw.includes('14')||raw.includes('15')||!x.interpretation?.startsWith('신14=기관 전망'))){
    issues.push('briefing responsibility invalid field '+(x?.id??'?'));continue;
   }
   mapped.set(x.id,{kind,refs:[...refs]});
  }
 }
 // All explicit 14/15 screen-field references, not just the historical ID family.
 for(const [id,label] of byId)if(explicitModuleReferences(label).some(x=>x==='14'||x==='15')&&!mapped.has(id))issues.push('briefing responsibility reference omitted '+id);
 function extra(tablePart,expected,kind){
  if(!tablePart||!equal(Object.keys(tablePart),expected)){issues.push('briefing responsibility '+kind+' IDs mismatch');return;}
  for(const [id,refs] of Object.entries(tablePart)){
   if(!byId.has(id)||!validRefs(refs)){issues.push('briefing responsibility invalid '+kind+' '+id);continue;}
   if(kind==='transfer'){
    const prior=mapped.get(id);
    if(prior&&!equal(prior.refs,refs)){issues.push('briefing responsibility conflicting transfer '+id);continue;}
    mapped.set(id,{kind:prior?.kind??'transfer',refs:[...refs]});
   }else body.set(id,[...refs]);
  }
 }
 extra(table.explicitTransfer,TRANSFER_IDS,'transfer');extra(table.otherExplicitTextReferences,BODY_IDS,'body');
 // Never trust a partial or inconsistent responsibility table as a routing result.
 return issues.length?{mapped:new Map(),body:new Map(),issues}:{mapped,body,issues};
}
export function residualTriage(items,rows,responsibility){
 const names=['시장 종합현황','과거 유사패턴 연구','시장 구조·중장기 전망','시장 주요 이벤트 연구','예측성과·자료 관리','공동 투자 지식센터','기관 전망·투자동향'];
 const modules=Object.fromEntries(names.map((name,i)=>[String(i+8).padStart(2,'0'),{name,ids:[],partial:0,unconfirmed:0,superseded:0,other:0}]));
 const unassigned=[],commonOnly=[],unresolved=[],legacyBriefing=[],work=[];
 const by=new Map(rows.map(r=>[r[0],r])),index=responsibilityIndex(rows,responsibility),services={common:[],weekly:[]},unresolvedBriefing=[];
 for(const item of items){
  const label=by.get(item.id)[4],rawRefs=explicitModuleReferences(label),entry=index.mapped.get(item.id),body=index.body.get(item.id)??[];
  const ambiguous=!entry&&rawRefs.some(id=>id==='14'||id==='15');
  const roles=[...new Set([...(entry?.refs??rawRefs.filter(id=>id!=='14'&&id!=='15')),...body])];
  const refs=roles.filter(id=>Object.hasOwn(modules,id)).sort(),serviceRefs=roles.filter(id=>SERVICE_REFS.has(id)).sort();
  const legacy=entry?.kind==='legacy'&&rawRefs.includes('14');
  if(legacy||ambiguous)legacyBriefing.push(item.id);
  if(ambiguous)unresolvedBriefing.push(item.id);
  for(const id of serviceRefs)services[id].push(item.id);
  if(!refs.length&&!ambiguous){if(serviceRefs.length)commonOnly.push(item.id);else if(/원문 대조/.test(label))unresolved.push(item.id);else if(/공통|전체/.test(label))commonOnly.push(item.id);else unassigned.push(item.id);}
  for(const id of refs){const m=modules[id];m.ids.push(item.id);m[item.status==='부분 구현'?'partial':item.status==='미확인'?'unconfirmed':item.status==='대체됨'?'superseded':'other']++;}
  if(item.accepted||item.lane==='superseded')continue;
  // These are separate work signals, not new requirements or estimates of completion.
  const signals=[];
  if(item.status==='부분 구현'&&!item.testPaths.length)signals.push('missing-test-reference');
  else if(item.status==='부분 구현'&&!item.directCiTestPaths.length)signals.push('missing-direct-ci-reference');
  if(generic(item.criterion))signals.push('generic-criterion');
  if(!refs.length&&!serviceRefs.length&&/원문 대조/.test(label))signals.push('module-mapping-unresolved');
  if(legacy)signals.push('legacy-briefing-transfer-review');
  if(ambiguous)signals.push('briefing-responsibility-unresolved');
  if(item.status==='미확인')signals.push('unconfirmed');
  if(item.package?.lane==='DATA')signals.push('data-acceptance-gate');
  if(item.package?.lane==='GATE')signals.push('external-acceptance-gate');
  work.push({id:item.id,stage:item.stage,moduleRefs:refs,serviceRefs,responsibilitySource:entry?.kind??(body.length?'body':ambiguous?'unresolved':'explicit-field'),signals,packageId:item.package?.id??null});
 }
 const counts={};for(const x of work)for(const k of x.signals)counts[k]=(counts[k]??0)+1;
 return {modules,services,unresolved,commonOnly,unassigned,legacyBriefing,unresolvedBriefing,responsibilityIssues:index.issues,work,signalCounts:counts,remainingCount:work.length,countsAreNonExclusive:true,actualCompletionVerified:false,opStartApproved:false};
}
export function integrationCoverage(trace,mapping,plan,workflows,{exists=()=>true,responsibility=null}={}){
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
 const triage=residualTriage(items,parseQuotedCsv(trace).slice(1),responsibility);issues.push(...triage.responsibilityIssues);
 return {total:items.length,counts,stageCounts,triage,noTestReference,noDirectCiReference,testOnly,directCommandTestCount:direct.size,issues,items,actualCompletionVerified:false,opStartApproved:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url)),read=p=>readFileSync(resolve(root,p),'utf8'),base='docs/phase2/';
 const r=integrationCoverage(read(base+'requirements-traceability.csv'),read(base+'integrated-execution-mapping.csv'),JSON.parse(read(base+'acceptance-workpackages-20261215.json')),Object.fromEntries(WORKFLOWS.map(p=>[p,read(p)])),{exists:p=>!p.startsWith('/')&&!p.split('/').includes('..')&&existsSync(resolve(root,p)),responsibility:JSON.parse(read(base+'current-briefing-responsibility-20261220.json'))});
 const {items,triage,...summary}=r;const {work,modules,...t}=triage;summary.triage={...t,modules:Object.fromEntries(Object.entries(modules).map(([id,{ids,...m}])=>[id,{...m,total:ids.length}]))};console.log(JSON.stringify(process.argv.includes('--full')?r:summary,null,2));if(r.issues.length)process.exitCode=1;
}
