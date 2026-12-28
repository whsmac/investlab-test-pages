// Derived solely from successfully restored owner supplemental receipts.
// Descriptive multi-point groups are NOT an official time series or acceptance.
import {CUMULATIVE_PRIORITY_IDS} from './phase15-local-cumulative-compare.mjs';
import {reportTimelines} from './phase15-report-timelines.mjs';
import {publicTableEvidence} from './phase15-contract-public-editions.mjs';
import {DAILY_REPORT_RECEIPTS} from './phase15-daily-report-facts.mjs';

export function referenceCoverage({facts,failed}){
 const timelines=reportTimelines(facts),priority=new Map();
 for(const id of CUMULATIVE_PRIORITY_IDS){
  const groups=timelines.filter(t=>t.id===id),multi=groups.filter(t=>t.points.length>=2);
  priority.set(id,{
   rows:facts.filter(f=>f.id===id).length,
   observation:multi.filter(t=>t.axis==='observation-reference').length,
   edition:multi.filter(t=>t.axis==='report-edition').length,
   conflicts:groups.reduce((n,t)=>n+t.conflicts.length,0)
  });
 }
 return {rows:facts.length,restored:DAILY_REPORT_RECEIPTS.length-failed,expected:DAILY_REPORT_RECEIPTS.length,
  connected:[...priority.values()].filter(r=>r.observation+r.edition>0).length,total:priority.size,priority,
  contracts:publicTableEvidence(facts).coverage};
}

export function referenceIndicatorSummary(entry){
 if(!entry)return '';
 const parts=['보조 이력 '+entry.rows+'건'];
 if(entry.observation||entry.edition){
  if(entry.observation)parts.push('원천 기준일 다점 '+entry.observation+'묶음');
  if(entry.edition)parts.push('발표판 다점 '+entry.edition+'묶음');
 }else parts.push('비교 가능한 다점 묶음 미확인');
 if(entry.conflicts)parts.push('동일 날짜 충돌 '+entry.conflicts+'건 제외');
 return parts.join(' · ')+' · 연속 장기 그래프와 별도';
}

export function referenceCoverageSummary(coverage){
 if(!coverage)return '';
 const {rows,restored,expected,connected,total,contracts}=coverage;
 return '개별 보도 보관판 '+restored+'/'+expected+' 복원 · '+rows+'건 · 우선 지표 다점 보조 이력 '+connected+'/'+total+
  ' · 공개 발표표 '+contracts.connected+'/11 (보고 '+contracts.reported+' / 추정·전망 '+contracts.forecast+')'+
  (restored<expected?' · 일부 보관판 미복원: 현재 복원분만 집계':'')+' · 동일 트래커 원표·정식 장기 그래프·수용 판정과 별도';
}
