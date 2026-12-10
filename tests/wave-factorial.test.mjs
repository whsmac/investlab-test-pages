import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {attachCausalWaveVectors,prepareFactorialFeatures,matchFactorial} from '../src/analysis/wave-factorial.mjs';
import {reviewWaveFactorial} from '../scripts/review-wave-factorial.mjs';import {planAnchors} from '../scripts/plan-short-profile-anchors.mjs';
const sessions=[];for(let i=0;sessions.length<1600;i++){const d=new Date(Date.UTC(2018,0,1+i));if(![0,6].includes(d.getUTCDay()))sessions.push(d.toISOString().slice(0,10));}
const values=sessions.map((_,i)=>100*(1+i*.0002)*[1,1.08,1.16,1.10,1.02,.96,.89,.98][i%8]);
const rows=values.map((close,i)=>({date:sessions[i],close}));const input=(n=rows.length,rs=rows)=>({ticker:'NDX',calendarSessions:sessions,rows:rs.slice(0,n),asOf:sessions[n-1]});
const h='a'.repeat(64),daily=sessions.map(date=>({date,vix:20,yieldPct:4,vixEvidenceHash:h,yieldEvidenceHash:h}));
const m2=[];for(let m=0;m<75;m++){const doc=new Date(Date.UTC(2018,m,10)),period=new Date(Date.UTC(2018,m,0));m2.push({documentDate:doc.toISOString().slice(0,10),periodEnd:period.toISOString().slice(0,10),yoyPct:4,evidenceHash:h,definitionHash:h,firstAvailableVerified:false,modelEligible:false});}
const calendar={format:'INVESTLAB_INDEX_CALENDAR_CANDIDATE_V1',start:sessions[0],end:sessions.at(-1),timezone:'America/New_York',calendar:'XNYS_PROXY',sourceRef:'synthetic weekdays',sessions,calendarVerified:false};
const source=(ticker,rs=rows)=>{const csv='date,close\n'+rs.map(r=>r.date+','+(r.close??'.')).join('\n')+'\n';return {csv,metadata:{ticker,priceBasis:'index_close',currency:'USD',sourceUrl:'https://example.invalid/history',sourceName:'synthetic fixture',acquiredDate:'2026-12-10',rightsScope:'LOCAL_RESEARCH_DECLARED',rightsEvidenceRef:'fixture',fileSha256:createHash('sha256').update(csv).digest('hex')}}};
const cfg={ticker:'NDX',window:5,horizon:5,startDate:sessions[1400],endDate:sessions[1412],thresholdPct:5},plan=planAnchors(calendar,cfg);
test('causal vector equals independently recomputed prefixes and resets at gaps',()=>{
 const full=attachCausalWaveVectors(input());
 for(const n of [20,50,200,1401])assert.deepEqual(attachCausalWaveVectors(input(n)),new Map([...full].filter(([d])=>d<=sessions[n-1])));
 const rs=rows.map((r,i)=>i===1400?{...r,close:null}:r);const g=attachCausalWaveVectors(input(1405,rs));assert.ok(!g.has(sessions[1404]));
});
test('four models use one eligible pool, only prior outcomes and identical query',()=>{
 const f=prepareFactorialFeatures(input(),daily,m2),r=matchFactorial(f,{...cfg,asOf:sessions[1400]});
 assert.equal(r.status,'RESEARCH_ONLY');assert.ok(r.candidateCount>=20);
 assert.deepEqual(Object.keys(r.models),['A','B','C','D']);
 for(const m of Object.values(r.models)){assert.ok(m.matchCount>=20);assert.ok(m.matches.every(x=>x.outcomeEnd<sessions[1396]));}
 const prefix=prepareFactorialFeatures(input(1401),daily,m2);
 assert.deepEqual(matchFactorial(prefix,{...cfg,asOf:sessions[1400]}),r);
});
test('paired evaluation and contrasts have identical denominators, no promotion',()=>{
 const r=reviewWaveFactorial(calendar,{NDX:source('NDX'),SPX:source('SPX')},plan,{daily,m2,localResearchConfirmed:true});
 assert.equal(r.paired,3);assert.equal(r.planned,3);assert.ok(r.metrics.every(m=>m.n===r.paired));assert.equal(r.contrasts.length,4);assert.equal(r.modelPromotionAllowed,false);
});
test('missing macro never silently falls back to A or substitutes anchor',()=>{
 const r=reviewWaveFactorial(calendar,{NDX:source('NDX'),SPX:source('SPX')},plan,{daily:[],m2,localResearchConfirmed:true});
 assert.equal(r.paired,0);assert.ok(r.audit.every(a=>a.status==='MISSING_QUERY_ENVIRONMENT'));assert.ok(r.metrics.every(m=>m.n===0&&m.pathMAE===null));
});
test('missing outcome and changed plan rejected or audited',()=>{
 const rs=rows.map((r,i)=>i===1402?{...r,close:null}:r),sources={NDX:source('NDX',rs),SPX:source('SPX')};
 const r=reviewWaveFactorial(calendar,sources,plan,{daily,m2,localResearchConfirmed:true});assert.equal(r.audit[0].status,'MISSING_OUTCOME_SESSIONS');
 const bad=structuredClone(plan);bad.slots[0].anchor=sessions[1401];assert.throws(()=>reviewWaveFactorial(calendar,sources,bad,{daily,m2,localResearchConfirmed:true}));
});

import {planLongWaveAnchors} from '../scripts/plan-long-wave-anchors.mjs';
test('long horizon keeps fixed dates and 63-session / 15% protocol separate from short plan',()=>{
 const config={ticker:'NDX',window:60,horizon:63,startDate:sessions[1300],endDate:sessions[1492],thresholdPct:15};
 const p=planLongWaveAnchors(calendar,config);
 assert.deepEqual(p.plan.anchors,[1300,1364,1428,1492].map(i=>sessions[i]));
 assert.equal(p.slots[0].expectedOutcomeSessions.length,63);
 assert.equal(p.slots[0].expectedOutcomeSessions.at(-1),sessions[1363]);
 assert.throws(()=>planAnchors(calendar,config));
 const r=reviewWaveFactorial(calendar,{NDX:source('NDX'),SPX:source('SPX')},p,{daily,m2,localResearchConfirmed:true});
 assert.equal(r.planFormat,p.format);assert.equal(r.paired,0);
 assert.ok(r.audit.every(x=>x.status==='INSUFFICIENT_NONOVERLAP_CAPACITY'&&x.maxNonoverlapCandidates<20&&x.candidateCount>=x.maxNonoverlapCandidates));
 assert.ok(r.metrics.every(x=>x.n===0&&x.pathMAE===null));
});
test('long plans retain incomplete final outcome and reject mixed scopes or altered checkpoint',()=>{
 const cfg={ticker:'NDX',window:120,horizon:252,startDate:sessions[1500],endDate:sessions.at(-1),thresholdPct:30};
 const p=planLongWaveAnchors(calendar,cfg);
 assert.equal(p.slots[0].pendingCalendarTail,true);
 assert.throws(()=>planLongWaveAnchors(calendar,{...cfg,horizon:20}));
 const opts={daily,m2,localResearchConfirmed:true},sources={NDX:source('NDX'),SPX:source('SPX')};
 assert.equal(reviewWaveFactorial(calendar,sources,p,opts).audit[0].status,'PENDING_CALENDAR_TAIL');
 const bad=structuredClone(p);bad.plan.thresholdPct=40;
 assert.throws(()=>reviewWaveFactorial(calendar,sources,bad,opts));
});
test('long candidate capacity respects complete-case eligibility and cannot become a forecast',()=>{
 const f=prepareFactorialFeatures(input(),daily,m2),r=matchFactorial(f,{ticker:'NDX',asOf:sessions[1400],window:252,horizon:252,thresholdPct:20});
 assert.equal(r.status,'INSUFFICIENT_NONOVERLAP_CAPACITY');assert.equal(r.models,null);assert.ok(r.maxNonoverlapCandidates<=Math.floor( (1400-252+1)/(252+252) ));assert.equal(r.modelEligible,false);
});
