import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {planAnchors} from '../scripts/plan-short-profile-anchors.mjs';
import {reviewFixedWaveConditions,WAVE_CONDITIONS} from '../scripts/review-fixed-wave-conditions.mjs';
const sessions=Array.from({length:300},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10)).filter(d=>![0,6].includes(new Date(d).getUTCDay())).slice(0,180);
const calendar={format:'INVESTLAB_INDEX_CALENDAR_CANDIDATE_V1',start:sessions[0],end:sessions.at(-1),timezone:'America/New_York',calendar:'XNYS_PROXY',sourceRef:'synthetic weekdays',sessions,calendarVerified:false};
const v=sessions.map((_,i)=>100+Math.floor(i/8)+[0,6,12,8,3,-3,0,4][i%8]);
const input=(ticker,values=v)=>{const csv='date,close\n'+sessions.map((date,i)=>date+','+(values[i]??'.')).join('\n')+'\n';return {csv,metadata:{ticker,priceBasis:'index_close',currency:'USD',sourceUrl:'https://example.invalid/history',sourceName:'synthetic fixture',acquiredDate:'2026-12-10',rightsScope:'LOCAL_RESEARCH_DECLARED',rightsEvidenceRef:'synthetic',fileSha256:createHash('sha256').update(csv).digest('hex')}}};
const cfg={ticker:'NDX',window:5,horizon:5,startDate:sessions[100],endDate:sessions[118],thresholdPct:5},plan=planAnchors(calendar,cfg);
const run=(values=v,p=plan)=>reviewFixedWaveConditions(calendar,{NDX:input('NDX',values),SPX:input('SPX')},p,{localResearchConfirmed:true});
test('fixed date cohort retains events and non-events and reconciles unknown states',()=>{
 const a=run();assert.equal(a.planned,4);assert.equal(a.outcomesObserved,4);assert.deepEqual(a.windows.map(w=>w.anchor),plan.plan.anchors);
 for(const m of a.metrics){assert.equal(m.event+m.nonEvent,4);assert.equal(m.known+m.unknownEvent+m.unknownNonEvent,4);assert.equal(m.sampleGate,false);}
 assert.equal(a.modelPromotionAllowed,false);assert.equal(a.metrics.length,WAVE_CONDITIONS.length);
});
test('future changes affect outcome but never anchor conditions',()=>{
 const values=v.slice();values[101]=v[100]*.5;
 const a=run(),b=run(values);assert.deepEqual(a.windows[0].conditions,b.windows[0].conditions);assert.equal(b.windows[0].outcome,true);
});
test('missing anchor, missing outcome and calendar tail do not become non-events',()=>{
 const values=v.slice();values[100]=null;values[108]=null;
 const a=run(values);assert.equal(a.windows[0].status,'MISSING_ANCHOR');assert.equal(a.windows[0].outcome,null);assert.ok(Object.values(a.windows[0].conditions).every(x=>x===null));assert.equal(a.windows[1].status,'MISSING_OUTCOME_SESSIONS');assert.equal(a.windows[1].outcome,null);
 const p=planAnchors(calendar,{...cfg,startDate:sessions.at(-2),endDate:sessions.at(-1)});assert.equal(run(v,p).windows[0].status,'PENDING_CALENDAR_TAIL');
});
test('tampered plan and missing local permission rejected',()=>{
 const p=structuredClone(plan);p.slots[0].expectedOutcomeSessions[0]=sessions[102];assert.throws(()=>run(v,p));
 assert.throws(()=>reviewFixedWaveConditions(calendar,{NDX:input('NDX'),SPX:input('SPX')},plan));
});
