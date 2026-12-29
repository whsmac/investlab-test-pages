// Read-only real-environment handoff: preserve the 354-cell historical baseline.
// This is not a session acceptance file and cannot create formal decisions.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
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
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=f=>JSON.parse(readFileSync(new URL('../docs/'+f,import.meta.url),'utf8'));
 if(process.argv.length!==2&&!(process.argv.length===4&&process.argv[2]==='--target-sha'))throw Error('usage: --target-sha <development SHA>');
 console.log(JSON.stringify(buildReviewHandoff(read('phase15-b192-live-acceptance-20261229.json'),read('phase15-b285-evidence-overlay-20261229.json'),{targetSha:process.argv[3]??null}),null,2));
}
