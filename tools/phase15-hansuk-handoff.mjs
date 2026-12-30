import {parsePublicResearchHistory,publicResearchHistoryDayStatus} from '../src/market/phase15-public-research-history.mjs';
import {trackerSourceGap} from '../src/market/phase15-tracker-source-gap-register.mjs';
import {preparePublicSourceQueue,sourceQueueTargetAction} from '../src/market/phase15-public-source-queue.mjs';
// Read-only real-environment handoff: preserve the 354-cell historical baseline.
// This is not a session acceptance file and cannot create formal decisions.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {parseCumulativeReviewSummary} from '../src/market/phase15-cumulative-review-summary.mjs';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
import {reconcilePhase15Status} from './phase15-status-reconciliation.mjs';
const criteria=['presence','value_source','history_reference','interpretation','update','storage'];
const expected=new Set([...INDICATORS.filter(d=>d.tracker),...SECTIONS].flatMap(r=>criteria.map(c=>r.id+'@'+c)));
const check=x=>{if(!x)throw Error('review-handoff baseline mismatch');};
export function buildReviewHandoff(formal,overlay,{targetSha=null}={}){
 check(targetSha===null||typeof targetSha==='string'&&/^[a-f0-9]{40}$/.test(targetSha));
 check(formal?.format==='INVESTLAB_PHASE15_ACCEPTANCE_SESSION_V1'&&formal.approval===null&&formal.cells.length===354&&expected.size===354);
 const cells=new Map(formal.cells.map(c=>[c.itemId+'@'+c.criterion,c]));
 check(cells.size===354&&[...expected].every(k=>cells.has(k)));
 const counts={pass:0,fail:0,blocked:0};
 for(const c of cells.values()){check(Object.hasOwn(counts,c.decision));counts[c.decision]++;}
 check(counts.pass===75&&counts.fail===26&&counts.blocked===253&&overlay.formalResult===null&&overlay.liveValidation===false&&overlay.accepted===0&&overlay.rows.length===61);
 const covered=new Set(),groups={priority18:[],provisional10:[],otherFailures:[],otherValueHolds:[]};
 const group={'18-source-priority':'priority18','provisional-10-source-priority':'provisional10','other-existing-failure':'otherFailures','other-existing-value-hold':'otherValueHolds'};
 for(const r of overlay.rows){
  const cell=cells.get(r.key),g=group[r.workGroup];
  check(cell&&cell.decision===r.formalDecision&&!covered.has(r.key)&&g&&Array.isArray(r.refs));
  check(g==='priority18'||g==='otherFailures'?cell.decision==='fail':cell.decision==='blocked'&&cell.criterion==='value_source');
  covered.add(r.key);groups[g].push({coordinate:r.key,historicalDecision:cell.decision,cause:r.originalCause,next:r.next,referencePointers:r.refs,requiresRealComparison:true});
 }
 check(groups.priority18.length===18&&groups.provisional10.length===10&&groups.otherFailures.length===8&&groups.otherValueHolds.length===25);
 const remainingBlocked=Object.fromEntries(criteria.map(k=>[k,0]));for(const [k,c] of cells)if(c.decision==='blocked'&&!covered.has(k))remainingBlocked[c.criterion]++;
 check(Object.values(remainingBlocked).reduce((a,b)=>a+b,0)===218);
 return {format:'P15_HANSUK_REVIEW_HANDOFF_1',targetSha,actualSha:null,realExecution:false,formalResult:null,baseline:{sha:formal.session.actualSha,counts,indicators:47,sections:12,slots:354,accepted:0},
  focus10:'기존 작업용 임시 10개. 감독 지정 좌표와 대조 후 확정 필요; 판정 변경 없음.',
  groups,remainingBlockedByCriterion:remainingBlocked,
  decisions:[
   {id:'server-replacement',status:'Hansuk 대기',need:'실행할 개발 SHA 및 서버 교체 시점 확인',action:'동일 SHA로 비배포 서버 실제 교체 후 화면 확인'},
   {id:'tracker-reference',status:'Hansuk/Muse 자료 대기',need:'원 트래커 URL 또는 지표별 출처·기준일·추정/보고와 실제 우선 10개 좌표',action:'우선 18개 및 확정 10개 원행 대조. 참고 대안은 동일 관측으로 대체하지 않음'},
   {id:'phone',status:'Hansuk 대기',need:'실제 휴대전화 화면 접근',action:'47 카드, 12 구역, 6 기간 및 읽기/표시 상태 확인'},
   {id:'account-restore',status:'Hansuk 대기',need:'본인 인증 세션 및 기기 보관 자료',action:'기존 실제 59항목 보관/복원 대조, 계정 식별정보 비기록'},
   {id:'scheduled-run',status:'Hansuk 대기',need:'실제 정기수집 환경 및 기존 비공개 체크포인트 경로 사용 여부',action:'1단계 재사용 및 실제 결과/영수증 확인. 일일 점검 초안·갱신진단은 정식 실행 기록과 구분; 미실행 준비 진단을 성공 처리하지 않음'}
  ],restrictions:['TEST 배포 금지','main 병합 금지','2.5단계 금지','실제 발송 금지','유료 구매 금지']};
}
// Attach only structured counts/date spans, never change a baseline cell or infer
// a coordinate match. A saved summary is user-supplied and unverified by itself.
export function attachCumulativeReviewSummary(handoff,raw,{knownOn}={}){
 check(handoff?.format==='P15_HANSUK_REVIEW_HANDOFF_1'&&handoff.realExecution===false&&handoff.formalResult===null&&handoff.actualSha===null);
 const summary=parseCumulativeReviewSummary(raw,knownOn),byId=new Map([...summary.items,...summary.sections].map(x=>[x.id,x]));
 const groups=Object.fromEntries(Object.entries(handoff.groups).map(([k,rows])=>[k,rows.map(r=>({...r,cumulativeReview:byId.get(r.coordinate.split('@')[0])??null}))]));
 return {...handoff,groups,cumulativeReview:{checkedOn:summary.checkedOn,selectedFiles:summary.selectedFiles,trackerTotal:summary.trackerTotal,
  inputIndicators:summary.items.filter(r=>r.inputRows>0).length,formalResult:null,verifiedAgainstOriginal:false,scope:'지표별 검토 참고 요약 · 개별 검증칸 일치 아님'}};
}
// Link archive/source context by existing indicator ID only. A source note
// never supplies a verified coordinate or changes a historical decision.
export function attachPublicSourceReview(handoff,raw,{knownAt=new Date().toISOString()}={}){
 check(handoff?.format==='P15_HANSUK_REVIEW_HANDOFF_1'&&handoff.realExecution===false&&handoff.formalResult===null&&handoff.actualSha===null);
 check(typeof knownAt==='string'&&Number.isFinite(Date.parse(knownAt))&&new Date(knownAt).toISOString()===knownAt);
 const history=parsePublicResearchHistory(raw,Date.parse(knownAt)),queue=preparePublicSourceQueue({knownAt,publicHistory:history}),day=queue.checkedOn;
 const ids=new Set(Object.values(handoff.groups).flatMap(rows=>rows.map(r=>r.coordinate.split('@')[0])));
 const contexts=[];
 for(const id of ids){
  const gap=trackerSourceGap(id),refs=history.references.filter(r=>r.id===id);
  if(!gap&&!refs.length)continue;
  const recent=refs.slice().sort((a,b)=>{
   const last=x=>[x.lastArchiveAt??'',x.lastPublicAt??''].sort().at(-1);
   return last(b).localeCompare(last(a))||(b.asOf??'').localeCompare(a.asOf??'')||a.sourceUrl.localeCompare(b.sourceUrl);
  }).slice(0,5);
  const actions={},targetActions={};let split=false;
  for(const t of queue.tasks){
   const target=t.targets.find(x=>x.id===id);if(!target)continue;
   const a=sourceQueueTargetAction(t,target);if(a!==t.action)split=true;
   actions[t.action]=(actions[t.action]??0)+1;targetActions[a]=(targetActions[a]??0)+1;
  }
  contexts.push({id,gap:gap?{availability:gap.availability,required:gap.required,reason:gap.reason,reference:gap.reference}:null,
   status:publicResearchHistoryDayStatus(history,id,day),sourceActions:actions,...(split?{targetSourceActions:targetActions}:{}),recentReferences:recent.map(r=>({sourceUrl:r.sourceUrl,asOf:r.asOf,kind:r.kind,outcome:r.outcome,reason:r.reason,lastArchiveAt:r.lastArchiveAt,lastPublicAt:r.lastPublicAt})),
   omittedReferences:refs.length-recent.length,verifiedAgainstOriginal:false});
 }
 const matched=new Set(contexts.map(x=>x.id));
 const groups=Object.fromEntries(Object.entries(handoff.groups).map(([k,rows])=>[k,rows.map(r=>({...r,publicSourceContextId:matched.has(r.coordinate.split('@')[0])?r.coordinate.split('@')[0]:null}))]));
 return {...handoff,groups,publicSourceReview:{checkedOn:day,historyKnownAt:history.knownAt,uniqueReferences:history.uniqueReferences,
  targetsWithContext:contexts.length,indicatorsWithContext:contexts.filter(x=>INDICATORS.some(d=>d.tracker&&d.id===x.id)).length,linkedCells:Object.values(groups).flat().filter(r=>r.publicSourceContextId!==null).length,
  uniqueSourceTasks:queue.uniqueSourceTasks,contexts,formalResult:null,verifiedAgainstOriginal:false,scope:'지표별 공개 참고/미확보 사유 연결 · 기존 검증칸 판정 및 원본 대조와 별도'}};
}
// Apply the newly reported discrepancy only to a current handoff; historical
// handoff objects are unchanged and neither aggregate is promoted.
export function attachStatusReconciliation(handoff,ledger){
 check(handoff?.format==='P15_HANSUK_REVIEW_HANDOFF_1'&&handoff.realExecution===false&&handoff.formalResult===null&&handoff.actualSha===null);
 const r=reconcilePhase15Status(ledger);
 check(handoff.baseline?.sha===r.historicalLedger.sha&&Object.keys(r.historicalLedger.counts).every(k=>handoff.baseline.counts[k]===r.historicalLedger.counts[k]));
 return {...handoff,statusReconciliation:r};
}
// Optional execution-preparation envelope. This never runs the commands.
export function buildOperationalPrep(handoff){
 check(handoff?.format==='P15_HANSUK_REVIEW_HANDOFF_1'&&handoff.realExecution===false&&handoff.actualSha===null&&handoff.formalResult===null&&handoff.baseline?.slots===354);
 return {format:'P15_HANSUK_OPERATIONAL_PREP_1',readOnly:true,executed:false,formalResult:null,
  handoff,
  checks:[
   {id:'server-replacement',needsDecision:true,ready:handoff.targetSha!==null,what:'Hansuk 실행예정 SHA 선택 후 실제 서버 SHA와 대조; TEST/main 변경 금지'},
   {id:'phone',needsDecision:true,what:'실폰에서 47지표·12구역·6기간 및 계정 해제 후 개인자료 표시 여부 확인'},
   {id:'account-restore',needsDecision:true,what:'실계정 37경로/기준 41파일(이전 판본 2 제외) 대조; 일부 미복원 시 같은 탭에서 미복원 경로만 재시도; 탭 이탈/계정 변경 해제 확인'},
   {id:'scheduled-run',needsDecision:true,what:'운영 비공개 체크포인트 경로 및 권한 확정 후 사용자 환경에서 실제 실행 전 읽기 전용 상태 확인; 잠금 자동삭제 금지; 기존 자료 재사용 여부와 실제 저장 영수증 대조. 기존 누적 JSON·당일 메모 경로는 선택 입력, 기존 출처별 진단 작업표는 정식 판정 아님',
    plannedCommand:'node scripts/phase15-account-collect.mjs --review-state-status',
    preflightCommand:'node scripts/phase15-account-collect.mjs --prepare-status',
    result:null},
   {id:'tracker-reference',needsDecision:true,what:'실제 트래커 출처/기준일/보고·추정/단위 및 감독 지정 10좌표 확정. 공개 비교 후보를 정식 값으로 대체하지 않음'}
  ],
  limitations:['같은 날짜/세션 복수 후보는 미대조 상태이며 과거 run 폴더 보존 필요','계정 실환경/정기수집은 아직 검증하지 않음','준비 진단 및 일일 초안은 공식 검증 판정이나 저장 영수증 아님']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=f=>JSON.parse(readFileSync(new URL('../docs/'+f,import.meta.url),'utf8'));
 const args=process.argv.slice(2);let prep=false,targetSha=null,summaryPath=null,publicHistoryPath=null;
 for(let i=0;i<args.length;i++){
  if(args[i]==='--operational-prep'&&!prep)prep=true;
  else if(args[i]==='--target-sha'&&targetSha===null&&args[i+1]&&!args[i+1].startsWith('--'))targetSha=args[++i];
  else if(args[i]==='--cumulative-summary'&&summaryPath===null&&args[i+1]&&!args[i+1].startsWith('--'))summaryPath=args[++i];
  else if(args[i]==='--public-history'&&publicHistoryPath===null&&args[i+1]&&!args[i+1].startsWith('--'))publicHistoryPath=args[++i];
  else throw Error('usage: [--target-sha <development SHA>] [--operational-prep] [--cumulative-summary <local metadata JSON>] [--public-history <local cumulative JSON>]');
 }
 const ledger=read('phase15-b192-live-acceptance-20261229.json');
 let handoff=attachStatusReconciliation(buildReviewHandoff(ledger,read('phase15-b285-evidence-overlay-20261229.json'),{targetSha}),ledger);
 if(summaryPath!==null)handoff=attachCumulativeReviewSummary(handoff,JSON.parse(readFileSync(summaryPath,'utf8')));
 if(publicHistoryPath!==null)handoff=attachPublicSourceReview(handoff,JSON.parse(readFileSync(publicHistoryPath,'utf8')));
 console.log(JSON.stringify(prep?buildOperationalPrep(handoff):handoff,null,2));
}
