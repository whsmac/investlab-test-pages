import {pairedReports} from './paired-reports.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {indexGap,isKnownIndexSession} from './index-sessions.mjs';

// Public projection of phase15-tracker-layout.mjs CNN_TRACKER_SNAPSHOT.
// The link identifies the saved source record, not a CNN close or a data feed.
export const cnnTracker=Object.freeze({
 date:'2026-12-30',value:49,prior:49,week:51,month:30,year:46,
 source:'형님 트래커 · 사용자 제공 화면',
 url:'https://github.com/whsmac/investlab-test-pages/blob/b0ed126f99e0ec19c947e2bcd8f1517816b49d6c/src/ui/phase15-tracker-layout.mjs#L302',
 kind:'보고/트래커 화면 · 종가 미확정'
});

// A later article's "previous close" belongs only to the preceding session.
// Keep publication dates separate so a later report cannot backfill a signal.
export function priorCnnReport(points,latest){
 const matches=points.filter(p=>p.date===latest.asOf);
 const current=matches[0];
 if(matches.length!==1||current.breakBefore||current.url!==latest.url||
    current.published!==latest.published||current.value!==latest.value||
    !isKnownIndexSession(current.date)||!validDay(current.published)||current.published<current.date)return;
 const earlier=points.filter(p=>p.date<current.date);
 const prior=earlier.at(-1);
 if(!prior||!isKnownIndexSession(prior.date)||!validDay(prior.published)||prior.published<prior.date||
    prior.published>=current.published||!prior.url||prior.url===current.url||
    earlier.slice(0,-1).some(p=>p.date>=prior.date)||indexGap(prior.date,current.date)||
    ![prior.value,current.value,latest.prior].every(v=>Number.isFinite(v)&&v>=0&&v<=100))return;
 return prior;
}

// Retrospective source reconciliation only. Compare the original articles,
// never substitute a later article's previous-close field for a dated report.
export function cnnClosePairs(points,other){
 if(!validDay(other.checked)||!validDay(other.asOf)||other.checked<other.asOf||
    !other.url?.startsWith('https://'))return [];
 const pairs=pairedReports(points,other.points,other.asOf).filter(({date,first,second})=>
  isKnownIndexSession(date)&&validDay(first.published)&&first.published>=date&&
  first.published<=other.checked&&first.url?.startsWith('https://')&&
  [first.value,second.value].every(v=>Number.isInteger(v)&&v>=0&&v<=100));
 const direction=(a,b)=>a===b?'보합':a<b?'상승':'하락';
 for(const [i,p] of pairs.entries()){
  const prev=pairs[i-1];
  if(!prev||p.first.breakBefore||p.second.breakBefore||indexGap(prev.date,p.date)||
     prev.first.published>p.first.published)continue;
  const left=direction(prev.first.value,p.first.value);
  const right=direction(prev.second.value,p.second.value);
  p.interval={from:prev.date,left,right};
 }
 return pairs;
}

// The session is the join key. The clipping's publication day and the
// retrospective cross-check date are separate availability boundaries.
export function cnnPublicationSummary(pairs,asOf,checked){
 if(!validDay(asOf)||!validDay(checked))return;
 const rows=pairs.filter(p=>p.date<=asOf);
 if(!rows.length||new Set(rows.map(p=>p.date)).size!==rows.length||
    rows.some(p=>!validDay(p.date)||!validDay(p.first.published)||
     p.first.published<p.date||p.first.published>checked))return;
 const prior=rows.filter(p=>p.first.published<asOf);
 const same=rows.filter(p=>p.first.published===asOf);
 const later=rows.filter(p=>p.first.published>asOf);
 const equal=prior.filter(p=>p.difference===0).length;
 return 'Benzinga 보도일 기준 · '+asOf+' 전 '+prior.length+'건 (두 출처 표시값 일치 '+equal+
  '건) · 당일 '+same.length+'건 (장 마감 전 여부 미확인) · 이후 '+later.length+'건'+
  (later.length===1?' ('+later[0].date+' 마감 → '+later[0].first.published+' 보도)':'')+
  ' · 보도일별 집계는 사후 대조용';
}
