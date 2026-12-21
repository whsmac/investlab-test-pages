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
