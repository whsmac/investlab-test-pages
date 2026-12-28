// Local, post-real-review ledger. An explicit human record only; never verifies
// authenticity of evidence or generates acceptances from offline proof.
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {loadCurrentReviewPlan} from './phase15-review-plan.mjs';
import {priorityBatch} from './phase15-priority-batch.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
export const SESSION_FORMAT='INVESTLAB_PHASE15_ACCEPTANCE_SESSION_V1';
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const str=s=>typeof s==='string'&&s.trim().length>0&&s.length<=2000;
const date=s=>typeof s==='string'&&validDay(s);
const token=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,100}$/.test(s);
const exact=(list,size)=>Array.isArray(list)&&list.length===size&&new Set(list).size===size;
const key=c=>c.itemId+'@'+c.criterion;
const allowedEvidence=new Set(['tracker-observed','investlab-observed','source-reviewed','independent-reviewed','account-reviewed']);
const statuses=[null,'pass','fail','blocked'];
const check=(condition,message)=>{if(!condition)throw Error(message);};
function canonical(batch){
 check(batch?.format==='INVESTLAB_PHASE15_PRIORITY_BATCH_V1'&&batch?.summary?.items===59&&batch?.matrix?.length===354&&batch.matrix.every(c=>c.formalResult===null)&&exact(batch.matrix.map(key),354),'354개 공식 좌표 오류');
 return new Map(batch.matrix.map(c=>[key(c),c]));
}
export function acceptanceTemplate(batch,expectedSha){
 check(sha(expectedSha),'실행 예정 최종 SHA(40자리) 필요');canonical(batch);
 return {format:SESSION_FORMAT,expectedSha,session:{actualSha:null,nonDeployed:null,environment:null,from:null,through:null,reviewer:null},approval:null,evidence:[],
  cells:batch.matrix.map(c=>({itemId:c.itemId,criterion:c.criterion,required:c.required,priorBlockers:c.blockers,decision:null,evidenceRefs:[],note:null,blockerResolutions:[],trackerDisposition:null}))};
}
export function checkAcceptanceSession(batch,record,expectedSha){
 const known=canonical(batch);
 check(sha(expectedSha)&&record?.format===SESSION_FORMAT&&record.expectedSha===expectedSha,'다른 개발판/형식의 검증 기록');
 check(Array.isArray(record.cells)&&exact(record.cells.map(key),354)&&record.cells.every(c=>known.has(key(c))),'검증칸 누락·중복·변조');
 check(Array.isArray(record.evidence)&&record.evidence.length<=10000,'실제 근거 목록 오류');
 const s=record.session,hasDecision=record.cells.some(c=>c.decision!==null),started=hasDecision||record.evidence.length>0||record.approval!==null;
 if(started)check(s?.actualSha===expectedSha&&s.nonDeployed===true&&str(s.environment)&&date(s.from)&&date(s.through)&&s.from<=s.through&&str(s.reviewer),'실제 비배포 검증판/기간/환경/검토자 기록 필요');
 const during=d=>date(d)&&d>=s.from&&d<=s.through;
 const evidence=new Map();
 for(const e of record.evidence){
  check(token(e?.id)&&!evidence.has(e.id)&&allowedEvidence.has(e.kind)&&e.sessionSha===expectedSha&&during(e.observedOn)&&str(e.localRef)&&Array.isArray(e.covers)&&e.covers.length>0&&exact(e.covers,e.covers.length)&&e.covers.every(c=>known.has(c)),'실제 근거 식별자·판본·날짜·좌표 오류');
  evidence.set(e.id,e);
 }
 const byItem=new Map(),counts={pending:0,pass:0,fail:0,blocked:0};
 const unresolved=[];
 for(const c of record.cells){
  const coordinate=key(c),prior=known.get(coordinate);
  check(statuses.includes(c.decision)&&Array.isArray(c.evidenceRefs)&&exact(c.evidenceRefs,c.evidenceRefs.length)&&Array.isArray(c.blockerResolutions),'판정 형식 오류: '+coordinate);
  const refs=c.evidenceRefs.map(id=>evidence.get(id));
  check(refs.every(e=>e?.covers.includes(coordinate)),'실제 근거 좌표/참조 불일치: '+coordinate);
  if(c.decision===null){
   check(!c.evidenceRefs.length&&!c.blockerResolutions.length&&c.note===null&&c.trackerDisposition===null,'미판정칸에 판정 근거 기록: '+coordinate);
  }else{
   check(str(c.note),'실제 판단/보류 사유 미기록: '+coordinate);
   check(c.trackerDisposition===null||['provided','not-provided'].includes(c.trackerDisposition),'트래커 제공 상태 오류: '+coordinate);
  }
  if(c.decision==='pass'){
   const kinds=new Set(refs.map(e=>e.kind));
   check(kinds.has('investlab-observed'),'실제 화면 근거 누락: '+coordinate);
   // Other levels of evidence are explicit and scoped. Prior offline receipts
   // alone are never admissible as actual-screen evidence.
   if(c.criterion!=='storage'){
    check(kinds.has('tracker-observed')&&c.trackerDisposition!==null,'실제 트래커 대조/미제공 확인 누락: '+coordinate);
    if(c.criterion==='presence')check(c.trackerDisposition==='provided','존재 검사 미제공 통과 금지: '+coordinate);
    if(['value_source','history_reference'].includes(c.criterion))check(kinds.has('source-reviewed'),'원천/이력 근거 누락: '+coordinate);
    if(['interpretation','update'].includes(c.criterion)||c.trackerDisposition==='not-provided')check(kinds.has('independent-reviewed'),'독립 해석/갱신 또는 미제공 기준 검증 누락: '+coordinate);
   }else check(kinds.has('account-reviewed'),'실제 본인 저장/복원 및 계정 분리 근거 누락: '+coordinate);
   check(c.blockerResolutions.length===prior.blockers.length&&c.blockerResolutions.every(str),'기존 수용 차단 사유 해소 기록 누락: '+coordinate);
  }else if(c.decision==='fail'){
   check(refs.length&&refs.some(e=>['tracker-observed','investlab-observed','account-reviewed','source-reviewed','independent-reviewed'].includes(e.kind)),'실제 불합격 근거 누락: '+coordinate);
  }
  if(c.decision!=='pass')unresolved.push({itemId:c.itemId,criterion:c.criterion,state:c.decision||'pending'});
  counts[c.decision||'pending']++;
  const list=byItem.get(c.itemId)||[];list.push(c.decision);byItem.set(c.itemId,list);
 }
 const candidates=[...byItem].filter(([,a])=>a.length===6&&a.every(x=>x==='pass')).map(([id])=>id);
 let accepted=[];
 if(record.approval!==null){
  const a=record.approval;
  check(a?.confirmedBy==='Hansuk'&&during(a.confirmedOn)&&str(a.localRef)&&Array.isArray(a.itemIds)&&a.itemIds.length>0&&exact(a.itemIds,a.itemIds.length)&&a.itemIds.every(id=>candidates.includes(id)),'Hansuk 명시 수용 기록 또는 6개 기준 판정 미충족');
  accepted=[...a.itemIds];
 }
 return {format:'INVESTLAB_PHASE15_ACCEPTANCE_RECORDED_SUMMARY_V1',expectedSha,items:59,slots:354,counts,allSixPass:candidates.length,eligibleForReview:candidates,recordedAccepted:accepted.length,acceptedItemIds:accepted,unresolved,warning:'입력된 실제 검증 및 Hansuk의 명시 판단 기록을 형식 검증·집계하는 도구. 근거 진위/실환경/권한을 자동 검증하지 않으며, 합성 시험 또는 기존 부분 근거만으로 수용하지 않음.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [mode,expectedSha,path]=process.argv.slice(2),batch=priorityBatch(loadCurrentReviewPlan());
 let output;
 if(mode==='--template')output=acceptanceTemplate(batch,expectedSha);
 else if(mode==='--check'&&path){
  check(statSync(path).size<=20_000_000,'검증 파일 20 MB 한도');
  output=checkAcceptanceSession(batch,JSON.parse(readFileSync(path,'utf8')),expectedSha);
 }else throw Error('Usage: node tools/phase15-acceptance-session.mjs --template FULL_SHA | --check FULL_SHA LOCAL_JSON');
 process.stdout.write(JSON.stringify(output,null,2)+'\n');
}
