import {readFixedReview,reportReader} from './fixed-review-read.mjs';
import {researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';
import {validateOperations,evaluationBacklog,readiness} from '../analysis/index-operations.mjs';
const $=id=>document.getElementById(id);
const names={historical:'단순 과거 통계',price:'가격형',technical:'기술형',joint:'두 지수 연계형',jointRestricted:'연계형 공통후보',jointMacro:'시장환경형'};
const state={success:'성공',failure:'실패',skipped:'미실행',cancelled:'취소',unknown:'미확인',ok:'확보',unavailable:'미확보'};
const coverage={VERIFIED:'동일 거래일 자료 확인',SOURCE_UNAVAILABLE:'양 지수 시세 미확보/불일치',ARCHIVE_OUTSIDE_CHART:'기록이 시세 조회 범위를 벗어남',NO_RECORDS:'연구 기록 없음',DATE_MISMATCH:'기록 날짜 불일치'};
const row=(root,vals)=>{const tr=document.createElement('tr');for(const v of vals){const td=document.createElement('td');td.textContent=v??'—';tr.append(td);}root.append(tr);};
export async function initIndexOperations(report=()=>{}){
 const status=$('opsStatus');
 return reportReader(status,'운영 상태',async()=>{
 const d=validateOperations(await readFixedReview('./research/index-operations.json'));
 report('operations',d);

 status.textContent='게시용 점검 '+d.snapshotAt.slice(0,16).replace('T',' ')+' UTC · '+coverage[d.coverage]+' · 실제 경보 비활성';
 const counts=$('opsCounts');for(const [label,value] of [['최신 공개 종가일',d.chartSession],['최초 기록일',d.archiveFirst],['최근 기록일',d.archiveLast],['과거 미기록 거래일',d.coverage==='VERIFIED'?d.missingTotal+'일':'미확인']]){const box=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');box.className='metric';a.textContent=label;b.textContent=value??'—';box.append(a,b);counts.append(box);}
 $('opsGaps').textContent=d.coverage!=='VERIFIED'?'누락 여부 확인 보류':d.missingTotal?'미기록 날짜 (최근 최대 30일): '+d.missingDates.join(', '):'확인된 과거 미기록 거래일 없음';
 const a=d.latestAttempt;$('opsRun').textContent=a?'최근 실행 점검 '+a.checkedAt.slice(0,16).replace('T',' ')+' UTC · 본 작업 '+state[a.jobStatus]+' · 실행 '+a.runId+' / 시도 '+a.attempt:'실행별 상태 기록 아직 없음 · 과거 성공을 추정하지 않음';
 for(const k of ['NDX','SPX','VIX','TNX'])row($('opsRows'),[researchIndexLabel(k),state[a?.sources[k].status??'unknown'],a?.sources[k].last??'—']);
 for(const [k,label] of [['prices','주가 수집'],['legacy','기존 연구 저장'],['pattern','패턴 연구 저장'],['macro','시장환경 수집'],['indexFreeze','핵심지수 연구 계산'],['indexAppend','핵심지수 기록 저장']])row($('opsRows'),[label,state[a?.steps[k]??'unknown'],'—']);
 const backlog=evaluationBacklog(d);
 const labels={unknown:'도래 여부 미확인',conflict:'집계 불일치 · 분류 보류',overdue:'도래 후 미평가 있음',waiting:'기한 도래 전',complete:'평가 완료',empty:'기록 없음'};
 const output=$('opsEvaluation');
 const head=output.closest('table').tHead.rows[0];
 if(!head.querySelector('[data-waiting]')){
  for(const title of ['도래 전 미완료','평가 상태']){
   const cell=document.createElement('th');cell.dataset.waiting='';cell.textContent=title;head.append(cell);
  }
 }
 for(const x of backlog){
  const due=x.overdue===null?null:d.evaluation[x.h].due;
  row(output,[researchObservationPeriod(x.h),due,x.completed,x.pending,x.overdue,x.waiting,labels[x.state]]);
  output.lastElementChild.dataset.backlog=x.state;
 }
 },()=>{
  for(const id of ['opsCounts','opsGaps','opsRun','opsRows','opsEvaluation'])$(id).replaceChildren();
 })();

}
export function renderReadiness(summary,k,w,h,t,macro){
 const root=$('forwardReadiness');root.replaceChildren();
 for(const r of readiness(summary,k,w,h,t,macro)){const c=r.criteria,pass=v=>v?'충족':'미충족',sample=r.state==='INSUFFICIENT',base=r.state==='BASELINE';
 row(root,[names[r.method],r.n+' / '+r.events,base?'기준':r.n<30?'보류':pass(c.mae),base?'기준':sample?'보류':pass(c.brier),base?'기준':sample?'보류':pass(c.recall&&c.precision&&c.fpr),({BASELINE:'비교 기준',INSUFFICIENT:'표본 부족',REVIEW_ONLY:'검토 가능 · 미승인',NOT_MET:'위험 기준 미달'})[r.state]]);}
}
