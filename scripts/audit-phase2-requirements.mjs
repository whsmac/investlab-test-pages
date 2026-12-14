// Structural requirements audit; not a functional or empirical completion gate.
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
// D10-1: immutable approved ID + exact requirement text baseline; status/evidence may evolve.
export const APPROVED_BASELINE_SHA256='d8b4099846e985be05c2296fa97c7e509795ae5fa257d79c4af9e39ec5f94d04';
export const APPROVED_BASELINE_COMMIT='e9a64837146ea4385b7c68bc13b6221446610b2e';
export function requirementTextFingerprint(trace){
 const pairs=parseQuotedCsv(trace).slice(1).map(r=>[r[0],r[2]]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 return createHash('sha256').update(JSON.stringify(pairs),'utf8').digest('hex');
}
export function parseQuotedCsv(s){
 if(typeof s!=='string')throw Error('CSV required');
 const rows=[];let row=[],field='',state='start';
 const finish=()=>{row.push(field);field='';state='start';};
 for(let i=0;i<s.length;i++){const c=s[i];
  if(state==='quoted'){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else state='closed';}else field+=c;continue;}
  if(state==='start'&&c==='"'){state='quoted';continue;}
  if(state==='closed'&&c===','){finish();continue;}
  if(state==='closed'&&(c==='\r'||c==='\n')){if(c==='\r'&&s[i+1]==='\n')i++;finish();rows.push(row);row=[];continue;}
  throw Error('Invalid quoted CSV at '+i);
 }
 if(state==='closed'){finish();rows.push(row);}else if(state!=='start'||row.length)throw Error('Incomplete CSV');
 return rows;
}
export function auditRequirements(trace,mapping,{exists=()=>true}={}){
 const t=parseQuotedCsv(trace),m=parseQuotedCsv(mapping),issues=[];
 if(t[0]?.[0]!=='수정번호'||t[0]?.length!==14||m[0]?.[0]!=='수정번호'||m[0]?.length!==6)throw Error('CSV schema');
 const rows=t.slice(1),maps=m.slice(1),ids=new Set(),by=new Map(),status={},stage={};
 for(const r of maps){if(r.length!==6||!r[0]||!/^D(?:[0-9]|10)$/.test(r[1]))issues.push('mapping schema '+r[0]);if(by.has(r[0]))issues.push('mapping duplicate '+r[0]);by.set(r[0],r);}
 const implementation=new Set();
 for(const r of rows){
  if(r.length!==14||!/^\d{2}(?:-\d+)?$/.test(r[0])||!r[2]?.trim()||!r[8]?.trim())issues.push('trace schema '+r[0]);
  if(ids.has(r[0]))issues.push('trace duplicate '+r[0]);ids.add(r[0]);
  if(!by.has(r[0]))issues.push('missing assignment '+r[0]);
  status[r[7]]=(status[r[7]]??0)+1;const key=by.get(r[0])?.[1]??'unassigned';stage[key]??={total:0};stage[key].total++;stage[key][r[7]]=(stage[key][r[7]]??0)+1;
  if(!['미확인','부분 구현','대체됨','구현','구현 완료','검증 완료','완료'].includes(r[7]))issues.push('unknown status '+r[0]);
  if(r[13]==='완료'&&(!r[6]?.trim()||!r[10]?.trim()||!r[9]?.trim()||r[9]==='미검증'||['미확인','부분 구현','대체됨'].includes(r[7])))issues.push('unsupported completion '+r[0]);
  for(const p of (r[6]??'').split(';').map(x=>x.trim()).filter(Boolean)){implementation.add(p);if(!exists(p))issues.push('missing implementation '+r[0]+' '+p);}
 }
 for(const id of by.keys())if(!ids.has(id))issues.push('extra assignment '+id);
 return {rows:rows.length,mappingRows:maps.length,status,stage,implementationPaths:implementation.size,issues,actualCompletionVerified:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
 const read=p=>readFileSync(resolve(root,'docs/phase2',p),'utf8');
 const trace=read('requirements-traceability.csv');
 const r=auditRequirements(trace,read('integrated-execution-mapping.csv'),{exists:p=>!p.startsWith('/')&&!p.split('/').includes('..')&&existsSync(resolve(root,p))});
 r.approvedBaselineCommit=APPROVED_BASELINE_COMMIT;
 r.requirementTextFingerprint=requirementTextFingerprint(trace);
 r.approvedTextPreserved=r.requirementTextFingerprint===APPROVED_BASELINE_SHA256;
 if(!r.approvedTextPreserved)r.issues.push('approved requirement ID/text fingerprint mismatch; review required');
 if(r.rows!==587||r.mappingRows!==587)r.issues.push('approved baseline must contain exactly 587 mapped requirements');
 console.log(JSON.stringify(r,null,2));if(r.issues.length)process.exitCode=1;
}

// Separate archival reference coverage from actual acceptance.
export function auditRequirementSourceIndex(trace,index){
 const expected=new Map(),issues=[];
 for(const r of parseQuotedCsv(trace).slice(1))for(const p of r[10].match(/docs\/phase2\/requirements\/[A-Za-z0-9._-]+\.(?:md|txt|csv|json)/g)??[]){if(!expected.has(p))expected.set(p,new Set());expected.get(p).add(r[0]);}
 if(index?.format!=='INVESTLAB_REQUIREMENT_SOURCE_REFERENCE_INDEX_V1'||index.actualCompletionVerified!==false||!Array.isArray(index.checkedRefs)||!index.checkedRefs.length||index.checkedRefs.some(x=>!/^[0-9a-f]{40}$/.test(x))||!Array.isArray(index.references))throw Error('source reference index schema');
 const seen=new Set(),counts={};
 for(const r of index.references){
  const ids=expected.get(r.path);
  if(!ids||seen.has(r.path)||!Array.isArray(r.requirementIds)||new Set(r.requirementIds).size!==ids?.size||!r.requirementIds.every(x=>ids?.has(x))||r.requirementIds.length!==ids?.size)issues.push('source reference scope '+r.path);
  seen.add(r.path);
  const ok=r.status==='reference-located'?index.checkedRefs.includes(r.ref)&&typeof r.blobSha==='string'&&/^[0-9a-f]{40}$/.test(r.blobSha):['not-checked','lookup-incomplete','not-located-in-checked-refs'].includes(r.status)&&r.ref===null&&r.blobSha===null;
  if(!ok)issues.push('source reference status '+r.path);
  counts[r.status]=(counts[r.status]??0)+1;
 }
 for(const p of expected.keys())if(!seen.has(p))issues.push('missing source reference '+p);
 return {expected:expected.size,counts,issues,actualCompletionVerified:false,sourceContentVerified:false};
}
