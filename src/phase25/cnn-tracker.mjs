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
