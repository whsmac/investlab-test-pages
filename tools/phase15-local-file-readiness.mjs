// B167: same reader adapters as the browser, on explicit named local files.
// No HTTP, DB, persistence, source values or acceptance output.
import {constants,lstatSync,openSync,closeSync,fstatSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validDay} from '../src/market/phase15-model.mjs';
import {LOCAL_FILE_PLAN} from '../src/market/phase15-local-file-plan.mjs';
import {createLocalFileBatch,LOCAL_BATCH_LIMITS} from '../src/market/phase15-local-file-batch.mjs';
import {createPhase15LocalReaders} from '../src/market/phase15-local-readers.mjs';
const kstDay=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const regular=s=>s.isFile()&&!s.isSymbolicLink();
function candidate(root,spec){
 const path=join(root,spec.name);let stat;
 try{stat=lstatSync(path);}catch(e){return {state:e.code==='ENOENT'?'missing':'unreadable'};}
 if(!regular(stat))return {state:'not-regular-file'};
 if(!stat.size||stat.size>4_000_000)return {state:'size-rejected'};
 // Lazy read: batch selects permissible exact or opt-in names/sizes before opening.
 return {file:{name:spec.name,size:stat.size,async arrayBuffer(){
  const fd=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
  try{
   const s=fstatSync(fd);
   if(!regular(s)||s.size!==stat.size||s.ino!==stat.ino||s.dev!==stat.dev||s.mtimeMs!==stat.mtimeMs)throw Error('file changed');
   const b=readFileSync(fd),after=fstatSync(fd);
   if(b.length!==s.size||after.size!==s.size||after.mtimeMs!==s.mtimeMs)throw Error('file changed');
   return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  }finally{closeSync(fd);}
 }}};
}
// Group by affected indicator, not by file count. A ready report reference
// is NOT proof of a long graph or same-definition data. Retain every source
// disposition so missing alternatives and incomplete required pairs stay visible.
function byIndicator(files){
 const ids=[...new Set(files.flatMap(f=>f.ids))];
 return ids.map(id=>{
  const relevant=files.filter(f=>f.ids.includes(id));
  const names=state=>relevant.filter(f=>f.state===state).map(f=>f.name);
  const sheetOpened=names('sheet-opened'),exactOpened=names('exact-opened'),pairOpened=names('pair-opened'),newEditionOpened=names('new-edition-opened');
  const opened=new Set([...sheetOpened,...exactOpened,...pairOpened,...newEditionOpened]);
  return {id,hasOpenedReference:opened.size>0,sheetOpened,exactOpened,pairOpened,newEditionOpened,
   alternatesNotOpened:names('alternate-not-opened'),
   otherNotOpened:relevant.filter(f=>!opened.has(f.name)&&f.state!=='alternate-not-opened').map(f=>({name:f.name,state:f.state}))};
 });
}
export async function fileReadiness(directory,{asOf=kstDay(),allowNewEditions=false}={}){
 if(typeof directory!=='string'||!directory.trim()||!validDay(asOf)||typeof allowNewEditions!=='boolean')throw Error('개인 폴더·기준일·판본 선택 확인 필요');
 const root=resolve(directory);let rootStat;
 try{rootStat=lstatSync(root);}catch{throw Error('개인 자료 폴더를 찾을 수 없습니다');}
 if(!rootStat.isDirectory()||rootStat.isSymbolicLink())throw Error('개인 일반 폴더를 선택해 주세요');
 const entries=LOCAL_FILE_PLAN.map(spec=>({spec,...candidate(root,spec)})),selection=entries.flatMap(e=>e.file?[e.file]:[]);
 const {readers}=createPhase15LocalReaders({now:()=>new Date(asOf+'T12:00:00Z'),fetcher:()=>{throw Error('offline only');}});
 const batch=createLocalFileBatch({readers});
 try{
  if(selection.length)await batch.open(selection,{allowNewEditions});
  const result=batch.view(),states=new Map(result.files.map(f=>[f.name,f.state]));
  const files=entries.map(({spec,state})=>({name:spec.name,ids:spec.ids,storage:spec.storage,state:state??states.get(spec.name)??'batch-not-processed'}));
  const indicators=byIndicator(files);
  const counts=Object.fromEntries([...new Set(files.map(f=>f.state))].sort().map(s=>[s,files.filter(f=>f.state===s).length]));
  return {format:'INVESTLAB_PHASE15_LOCAL_READER_READINESS_V1',asOf,allowNewEditions,status:selection.length?result.status:'no-files',expectedFiles:LOCAL_FILE_PLAN.length,selectedFiles:selection.length,openedFiles:result.openedFiles,openedGroups:result.openedGroups,counts,files,selectionLimit:LOCAL_BATCH_LIMITS.maxCount,indicators,indicatorCounts:{listed:indicators.length,withOpenedReference:indicators.filter(i=>i.hasOpenedReference).length,withoutOpenedReference:indicators.filter(i=>!i.hasOpenedReference).length},
    warning:'개인 선택 폴더의 권장 파일명만 실제 브라우저와 동일 reader로 확인. 새 판본·VIX 쌍은 원천 미대조; 대체 판본은 중복 열지 않음. 지표별 열린 참고 자료는 장기 이력·동일 정의·필수 자료 충족을 보장하지 않음. 서버·실제 화면·트래커·수용 판정 아님. 원값·파일 경로·저장 없음.'};
 }finally{batch.clear();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [directory,...args]=process.argv.slice(2),days=args.filter(x=>x!=='--allow-new-editions');
 if(!directory||days.length>1||args.length!==days.length+Number(args.includes('--allow-new-editions'))||days.some(x=>!validDay(x)))throw Error('Usage: node tools/phase15-local-file-readiness.mjs DIRECTORY [YYYY-MM-DD] [--allow-new-editions]');
 const r=await fileReadiness(directory,{...(days.length?{asOf:days[0]}:{}),allowNewEditions:args.includes('--allow-new-editions')});
 process.stdout.write(JSON.stringify(r,null,2)+'\n');
}
