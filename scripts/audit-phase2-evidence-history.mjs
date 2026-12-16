// 23-192 / 23-186: read-only Git file/blob linkage audit; not CI or source-rights certification.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {auditCompletionLedger} from './audit-phase2-requirements.mjs';
const require=(ok,m)=>{if(!ok)throw Error(m);};
const sha=s=>typeof s==='string'&&/^[0-9a-f]{40}$/.test(s);
const safePath=s=>typeof s==='string'&&s.length>0&&!s.startsWith('/')&&!s.includes('\\')&&!/[\x00-\x1f]/.test(s)&&s.split('/').every(x=>x&&x!=='.'&&x!=='..');
const key=(path,blob)=>JSON.stringify([path,blob]);
export function evidencePairs(ledger){
 require(ledger?.format==='INVESTLAB_COMPLETION_FIRST_VERIFIED_LOCAL_V1'&&sha(ledger.verifiedDevHead)&&Array.isArray(ledger.verified)&&Array.isArray(ledger.verifiedSubcriteria),'ledger or anchor schema');
 const unique=new Map();let references=0;
 for(const [type,records] of [['verified',ledger.verified],['partial',ledger.verifiedSubcriteria]])for(const e of records){
  const ids=type==='verified'?[e.id]:e.ids;
  require(Array.isArray(ids)&&ids.length>0&&ids.every(x=>typeof x==='string'&&x.length>0)&&Array.isArray(e.evidence)&&e.evidence.length>0,'record evidence schema');
  for(const v of e.evidence){
   require(safePath(v?.path)&&sha(v.blob),'invalid evidence path/blob');
   const k=key(v.path,v.blob);if(!unique.has(k))unique.set(k,{path:v.path,blob:v.blob,ids:new Set(),references:0});
   const pair=unique.get(k);ids.forEach(id=>pair.ids.add(id));pair.references++;references++;
  }
 }
 return {pairs:[...unique.values()].map(v=>({path:v.path,blob:v.blob,requirementIds:[...v.ids].sort(),references:v.references})),references};
}
// git log --format=%H --raw --no-abbrev -z --no-renames --root --full-history -m <anchor>
// A path is consumed separately: spaces, Korean filenames and newlines cannot be mistaken for headers.
export function matchEvidenceHistory(ledger,raw,{historyComplete=false,anchorReachable=false}={}){
 require(typeof raw==='string','raw git history');
 const {pairs,references}=evidencePairs(ledger),wanted=new Map(pairs.map(p=>[key(p.path,p.blob),p])),found=new Map();let commit=null;
 if(raw){
  require(raw.endsWith('\0'),'unterminated raw history');
  const tokens=raw.split('\0');tokens.pop();
  for(let i=0;i<tokens.length;i++){
   const token=tokens[i].trim();if(!token)continue;
   if(sha(token)){commit=token;continue;}
   const m=token.match(/^:(\d{6}) (\d{6}) ([0-9a-f]{40}) ([0-9a-f]{40}) ([AMDTUXB])$/);
   require(commit&&m&&i+1<tokens.length,'unexpected git raw history record');
   const path=tokens[++i],k=key(path,m[4]);if(wanted.has(k)&&['100644','100755'].includes(m[2])&&!found.has(k))found.set(k,commit);
  }
 }
 const rows=pairs.map(p=>{const commit=found.get(key(p.path,p.blob))??null;return {...p,locatedAtCommit:commit,status:commit?'located-at-path':historyComplete&&anchorReachable?'not-located-in-anchor-history':'history-incomplete'};});
 const counts={located:rows.filter(x=>x.status==='located-at-path').length,unresolved:rows.filter(x=>x.status==='not-located-in-anchor-history').length,incomplete:rows.filter(x=>x.status==='history-incomplete').length};
 return {anchor:ledger.verifiedDevHead,historyComplete,anchorReachable,pairs:pairs.length,references,counts,rows,sourceAuthenticityVerified:false,ciCommitAssociationVerified:false,actualCompletionVerified:false,operationalAcceptanceInferred:false};
}
export function auditEvidenceHistoryFromGit(root,ledger){
 const run=(args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});
 evidencePairs(ledger);
 const shallow=run(['rev-parse','--is-shallow-repository']).trim()==='true';
 let reachable=false;
 try{run(['merge-base','--is-ancestor',ledger.verifiedDevHead,'HEAD']);reachable=true;}catch(e){if(!shallow)throw Error('ledger anchor is not an ancestor of checked-out HEAD');}
 if(!reachable)return matchEvidenceHistory(ledger,'',{historyComplete:false,anchorReachable:false});
 const raw=run(['log','--format=%H','--raw','--no-abbrev','-z','--no-renames','--root','--full-history','-m',ledger.verifiedDevHead]);
 return matchEvidenceHistory(ledger,raw,{historyComplete:!shallow,anchorReachable:true});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);require(!args.length||args.length===2&&args[0]==='--id','usage: node scripts/audit-phase2-evidence-history.mjs [--id requirement-id]');
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim(),read=p=>readFileSync(resolve(root,'docs/phase2',p),'utf8');
 const ledger=JSON.parse(read('completion-first-verified-local-20261215.json')),check=auditCompletionLedger(read('requirements-traceability.csv'),read('completion-first-initial-triage-20261215.csv'),ledger);
 require(!check.issues.length,'structural ledger check failed');
 const {rows,...summary}=auditEvidenceHistoryFromGit(root,ledger);
 // Unresolved references are findings, not silently promoted; no automatic ledger changes.
 const selected=args.length?rows.filter(r=>r.requirementIds.includes(args[1])):rows.filter(r=>r.status!=='located-at-path');
 console.log(JSON.stringify({...summary,selectedRequirement:args[1]??null,selectedPairs:selected},null,2));
}
