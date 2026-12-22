import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewShockAnchorWindows} from '../scripts/review-shock-anchor-windows.mjs';
const days=Array.from({length:160},(_,i)=>new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10));
const date=days[75],cases=[{id:'fixture',periodStart:days[0],periodEnd:days.at(-1),anchor:{kind:'official-announcement-candidate',date,publicationDate:date,sourceUrl:'https://fixture.invalid'}}];
const series=(ticker,ds)=>({status:'ok',ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',priceBasis:'index_close',count:ds.length,rows:ds.map(date=>({date,close:100}))});
const history=(ndx,spx)=>({format:'INVESTLAB_PATTERN_RESEARCH_V1',series:{NDX:series('NDX',ndx),SPX:series('SPX',spx)}});
test('901 matching paired windows compare full sequences, not an official session calendar',()=>{
 const h=history(days,days),before=JSON.stringify(h),r=reviewShockAnchorWindows(h,cases);
 for(const n of [5,20,60])assert.deepEqual(r.rows[0].pairedWindows[n],{status:'observed-dates-match',datesCompared:2*n+1,calendarVerified:false});
 assert.equal(r.finalDdayVerified,false);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(h),before);
});
test('901 differing internal dates, absent anchor and incomplete history fail closed',()=>{
 const r=reviewShockAnchorWindows(history(days,days.filter(d=>d!==days[72])),cases);
 assert.equal(r.rows[0].pairedWindows[5].status,'observed-dates-differ');
 const missing=reviewShockAnchorWindows(history(days,days.filter(d=>d!==date)),cases).rows[0];
 assert.equal(missing.pairedWindows[5].status,'anchor-unavailable');assert.equal(missing.windows.SPX.anchorObservedDate,null);
 const short=reviewShockAnchorWindows(history(days,days.slice(10,100)),cases).rows[0];
 assert.equal(short.pairedWindows[5].status,'observed-dates-match');assert.equal(short.pairedWindows[60].status,'window-incomplete');assert.equal(short.pairedWindows[60].datesCompared,0);
});
test('901 existing 17-case evidence inventory preserves candidate-only distinctions',()=>{
 const m=JSON.parse(readFileSync(new URL('../docs/phase2/financial-shock-anchor-evidence-v2-20261215.json',import.meta.url),'utf8'));
 assert.equal(m.cases.length,17);assert.equal(new Set(m.cases.map(c=>c.id)).size,17);
 const states={};for(const c of m.cases){const a=c.anchor;states[a.alignmentStatus]=(states[a.alignmentStatus]??0)+1;assert.equal(c.finalDday,null);assert.equal(c.empiricalReady,false);assert.equal(a.preEventEvidenceEligible,false);if(a.alignmentStatus==='candidate-observed'){assert.equal(a.anchorObservedDate,a.date);assert.ok(a.previousObservedDate<a.date&&a.date<a.nextObservedDate);assert.ok(a.nextObservedDate<=a.afterAnchorObservedDates[5]&&a.afterAnchorObservedDates[5]<a.afterAnchorObservedDates[20]&&a.afterAnchorObservedDates[20]<a.afterAnchorObservedDates[60]);}else{assert.equal(a.anchorObservedDate,null);assert.ok(Object.values(a.afterAnchorObservedDates).every(x=>x===null));}}
 assert.deepEqual(states,{'outside-history':3,'candidate-observed':13,'anchor-not-observed':1});
});

import {replayShockPaths} from '../scripts/phase2-replay-shock-paths.mjs';
test('separate candidate close from both paths and use only supplied matching dates',()=>{
 const h=history(days,days);
 for(const s of Object.values(h.series))for(let i=75;i<s.rows.length;i++)s.rows[i].close=80;
 h.series.NDX.rows[76].close=72;
 const r=replayShockPaths(h,cases);
 const x=r.periods[0],v=x.rows[0].paths;
 assert.equal(v.NDX.before.intervals,4);assert.equal(v.NDX.before.to,days[74]);
 assert.equal(v.NDX.before.anchorLossPct,0);assert.ok(Math.abs(v.NDX.candidateReturnPct+20)<1e-8);
 assert.equal(v.NDX.after.intervals,5);assert.equal(v.NDX.after.from,date);
 assert.equal(v.NDX.after.paths[1].firstDate,days[76]);assert.equal(v.NDX.after.paths[1].recoveryDate,days[77]);
 assert.deepEqual(x.counts[1].after,{both:0,ndxOnly:1,spxOnly:0,neither:0});
 assert.equal(x.counts[3].after.neither,1);assert.equal(r.preEventEvidenceEligible,false);
 assert.equal(r.actualAlertEvaluations,0);
});
test('do not move an absent candidate, mix periods, or treat incomplete data as no decline',()=>{
 const h=history(days,days.filter(d=>d!==days[95]));
 const r=replayShockPaths(h,cases);
 assert.deepEqual(r.periods.map(p=>p.matched),[1,0,0]);
 const x=r.periods[1];assert.equal(x.rows[0].paths,null);assert.equal(x.counts[0].after.neither,0);
 const missing=replayShockPaths(history(days,days.filter(d=>d!==date)),cases);
 assert.ok(missing.periods.every(p=>p.matched===0&&p.rows[0].status==='anchor-unavailable'));
 const unset=replayShockPaths(h,[{...cases[0],anchor:null}]);
 assert.ok(unset.periods.every(p=>p.rows[0].status==='anchor-unconfirmed'));
});
test('candidate day and later prices cannot affect the preceding observations',()=>{
 const h=history(days,days);
 const before=()=>replayShockPaths(h,cases).periods.map(p=>p.rows[0].paths.NDX.before);
 const prior=before();
 h.series.NDX.rows[75].close=50;h.series.NDX.rows[76].close=40;
 assert.deepEqual(before(),prior);
});

import {shockThresholdTiming,shockPublicationTiming} from '../src/analysis/phase2-shock-timing.mjs';
test('a single reference distinguishes earlier, same-day and later hits without resetting the base',()=>{
 for(const [offset,phase] of [[-2,'before'],[0,'same-day'],[1,'after']]){
  const rows=series('NDX',days).rows;
  rows[75+offset].close=95;rows[80].close=80;
  const t=shockThresholdTiming(rows,date,5,5,days[81]);
  assert.equal(t.phase,phase);assert.equal(t.offset,offset);assert.equal(t.firstDate,days[75+offset]);
  assert.equal(shockThresholdTiming(rows,date,5,5,days[80]).phase,null);
  rows[77].close=null;assert.equal(shockThresholdTiming(rows,date,5,5,days[81]).status,'gap');
 }
});
test('cutoff and retrospective evidence do not enter lead statistics',()=>{
 const h=history(days,days);
 assert.equal(replayShockPaths(h,cases,days[80]).periods[0].matched,0);
 const a=cases[0].anchor;
 assert.equal(shockPublicationTiming(a),'announcement-date');
 assert.equal(shockPublicationTiming({...a,kind:'retrospective-event-candidate',publicationDate:null}),'retrospective-undated');
 assert.equal(shockPublicationTiming({...a,publicationInstantVerified:true,publicationInstant:date+'T12:00:00Z'}),'announcement-instant');
 const r=replayShockPaths(h,cases);
 assert.equal(r.periods[0].counts[0].timing.NDX.none,1);
 assert.equal(r.preEventEvidenceEligible,false);
});

test('fixed threshold, exit below initial close, exact re-entry, open tail and censored window',()=>{
 const rows=series('NDX',days).rows;
 [95,94,96,95,99,90,91,92].forEach((v,i)=>rows[73+i].close=v);
 const r=shockThresholdTiming(rows,date,5,5,days[81]);
 assert.equal(r.phase,'before');
 const {episodes,...summary}=r.exposure;
 assert.deepEqual(summary,{observations:6,longest:3,reentries:2,open:true});
 assert.equal(episodes[0].exit,days[75]);assert.equal(episodes[1].start,days[76]);
 assert.equal(episodes[2].exit,null);
 assert.equal(shockThresholdTiming(rows,date,5,5,days[80]).exposure,undefined);
});
test('disjoint exposure counts use the earliest window once even at a shared boundary',()=>{
 const candidates=[11,10,0].map(n=>({...cases[0],id:'x'+n,anchor:{...cases[0].anchor,date:days[75+n],publicationDate:days[75+n]}}));
 const h=history(days,days);h.series.NDX.rows[74].close=90;h.series.NDX.rows[76].close=90;
 const r=replayShockPaths(h,candidates).periods[0];
 assert.deepEqual(r.disjointIds,['x0','x11']);
 assert.equal(r.matched,3);
 assert.deepEqual(r.counts[0].exposure.NDX,{cases:2,reached:1,reentered:1,open:0,longest:1});
 assert.equal(r.counts[0].exposure.SPX.reached,0);
 assert.equal(replayShockPaths(h,candidates,days[70]).periods[0].counts[0].exposure.NDX.longest,null);
});
