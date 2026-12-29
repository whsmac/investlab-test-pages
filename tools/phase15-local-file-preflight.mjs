// B159: user-selected directory only. No network, DB, upload, market values,
// file writes, recursive search, or actual browser/acceptance claim.
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validDay} from '../src/market/phase15-model.mjs';
import {projectExistingVixFiles} from '../src/market/phase15-vix-local-files.mjs';
import {VIX_OFFLINE_FILE_CHECK,VIX_B185_SOURCE_AUDIT} from '../src/market/phase15-vix-policy.mjs';
import {LOCAL_FILE_PLAN,exactFileReceipts} from '../src/market/phase15-local-file-plan.mjs';
export {LOCAL_FILE_PLAN};
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const kstDay=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
function localFile(root,spec){
 // Only the named files are inspected. Symlinks/directories/oversize rejected;
 // no reading arbitrary rename candidates, no recursive listing, no path output.
 const p=join(root,spec.name);let stat;
 try{stat=lstatSync(p);}catch(e){return {state:e.code==='ENOENT'?'missing':'unreadable'};}
 if(!stat.isFile()||stat.isSymbolicLink())return {state:'not-regular-file'};
 if(stat.size===0||stat.size>12_000_000)return {state:'size-rejected'};
 if(spec.sha&&!exactFileReceipts(spec).some(r=>r.bytes===stat.size))return {state:'different-size-edition'};
 if(!spec.sha&&stat.size>2_000_000)return {state:'size-rejected'};
 try{const bytes=readFileSync(p);if(bytes.length!==stat.size)return {state:'changed-during-read'};
  if(spec.sha){const sha=createHash('sha256').update(bytes).digest('hex');return {state:exactFileReceipts(spec).some(r=>r.bytes===stat.size&&r.sha===sha)?'exact-receipt':'different-hash-edition'};}
  return {state:'pair-comparison-required',bytes};
 }catch{return {state:'unreadable'};}
}
// Aggregate resemblance must never be described as a hash-confirmed original.
export function classifyVixPair(audit){
 const o=audit.overlap,periods=Object.values(audit.periods).filter(p=>p.available).length;
 const matches=ref=>o.first===ref.first&&o.last===ref.commonThrough&&o.matchingCloses===ref.matchingCloses&&o.differentCloses===0&&periods===6;
 if(matches(VIX_OFFLINE_FILE_CHECK))return 'prior-aggregate-match-not-hash';
 if(matches(VIX_B185_SOURCE_AUDIT)&&o.cboeOnly===0&&o.fredOnly===1)return 'b185-source-aggregate-match-not-hash';
 return 'different-or-partial-pair';
}
export function filePreflight(directory,{asOf=kstDay()}={}){
 check(typeof directory==='string'&&directory.trim()&&validDay(asOf),'검사할 개인 폴더 및 기준일 필요');
 const root=resolve(directory),stat=lstatSync(root);check(stat.isDirectory()&&!stat.isSymbolicLink(),'개인 일반 폴더를 선택해 주세요');
 const results=LOCAL_FILE_PLAN.map(spec=>({spec,...localFile(root,spec)}));
 let vixPair={state:'pair-missing-or-unreadable'};
 const a=results.find(r=>r.spec.name==='VIX_History.csv'),b=results.find(r=>r.spec.name==='VIXCLS.csv');
 if(a.bytes&&b.bytes)try{
  const decode=v=>new TextDecoder('utf-8',{fatal:true}).decode(v);
  const {audit}=projectExistingVixFiles(decode(a.bytes),decode(b.bytes),asOf),o=audit.overlap;
  vixPair={state:classifyVixPair(audit),cboeLastObserved:audit.cboeFormat.lastObserved,fredLastObserved:audit.fredFormat.lastObserved,tailCboeOnly:o.tailCboeOnly,tailFredOnly:o.tailFredOnly,matchingCloses:o.matchingCloses,differentCloses:o.differentCloses,first:o.first,last:o.last,periodsAvailable:Object.values(audit.periods).filter(p=>p.available).length};
  a.state=b.state=vixPair.state;
 }catch{vixPair={state:'pair-format-or-date-failed'};a.state=b.state=vixPair.state;}
 const files=results.map(r=>({name:r.spec.name,ids:r.spec.ids,storage:r.spec.storage,state:r.state,reader:r.spec.reader}));
 const counts=Object.fromEntries([...new Set(files.map(r=>r.state))].sort().map(state=>[state,files.filter(r=>r.state===state).length]));
 return {format:'INVESTLAB_PHASE15_LOCAL_FILE_PREFLIGHT_V1',asOf,files,counts,expectedFiles:LOCAL_FILE_PLAN.length,librarySaved:LOCAL_FILE_PLAN.filter(r=>r.storage==='library-saved').length,libraryExact:files.filter(r=>r.storage==='library-saved'&&r.state==='exact-receipt').length,priorTemporary:LOCAL_FILE_PLAN.filter(r=>r.storage==='prior-temporary-read').length,existingUserFiles:2,vixPair,
 warning:'선택 폴더 파일 준비 상태만 검사. 원천 미재조회/실환경 또는 정식 수용 아님. 임시 입수 자료는 저장본 아님; 새 판본은 별도 구조 확인 및 원천 미대조 표시. 파일명은 임시 입수 자료에 대한 권장명.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [mode,directory,asOf]=process.argv.slice(2);
 const output=mode==='--plan'?{files:LOCAL_FILE_PLAN,warning:'임시 입수 자료 권장 파일명, VIX 사용자 기존 파일 2개는 SHA 미고정. 네트워크·저장·수용 없음.'}:mode==='--check'&&directory?filePreflight(directory,asOf?{asOf}:{}):null;
 if(!output)throw Error('Usage: node tools/phase15-local-file-preflight.mjs --plan | --check DIRECTORY [YYYY-MM-DD]');
 process.stdout.write(JSON.stringify(output,null,2)+'\n');
}
