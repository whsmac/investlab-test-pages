import test from 'node:test';import assert from 'node:assert/strict';
import {reviewPolicyCutCauses as review,POLICY_CAUSES} from '../src/analysis/phase2-policy-cut-cause-review.mjs';
const roles=['labor-productivity','core-inflation-yoy','unemployment-rate','high-yield-oas'];
const units=['index-points','percent','percent','basis-points'];
function packet(){
 const dates=['2024-04-01','2024-07-01','2024-10-01'];
 const sessions=dates.flatMap(date=>Array.from({length:6},(_,i)=>{const d=new Date(Date.parse(date+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);return {date:d,closeAt:d+'T20:00:00Z'}}));
 const source={sourceUrl:'https://example.org/source',sourceVersion:'v1'};
 const events=dates.map((date,i)=>{const d=new Date(Date.parse(date+'T00:00:00Z')+86400000).toISOString().slice(0,10),at=d+'T14:00:00Z';return {id:'e'+i,cause:['cut-soft-landing','cut-recession','emergency-cut-crisis'][i],productivityContext:i===0?true:null,publishedAt:at,availableAt:at,priorRangeBp:[400,425],newRangeBp:[375,400],...source,rationalePublishedAt:at,rationaleAvailableAt:at,rationaleUrl:'https://example.org/rationale'}});
 const obs=(date,value)=>({date,value,publishedAt:date+'T12:00:00Z',availableAt:date+'T12:00:00Z'});
 return {format:'INVESTLAB_POLICY_CUT_CAUSE_LOCAL_V1',classification:'synthetic',design:{horizonSessions:5,calendarId:'fixture',indexProviders:{NDX:'n',SPX:'s'},seriesIds:Object.fromEntries(roles.map(r=>[r,r]))},events,evidence:events.flatMap((e,i)=>roles.map((role,j)=>({eventId:e.id,role,seriesId:role,unit:units[j],prior:obs('2024-01-01',[100,4,4,400][j]),current:obs('2024-02-01',(i===0?[102,3,4,390]:[99,4,5,500])[j]),...source}))),sessions,prices:['NDX','SPX'].flatMap(ticker=>sessions.map((s,i)=>({id:ticker+i,ticker,providerId:ticker==='NDX'?'n':'s',date:s.date,basis:'price-index-close',publishedAt:s.closeAt,availableAt:s.closeAt,close:[[100,90,95,100,101,102],[100,95,90,85,90,92],[100,101,102,103,104,105]][Math.floor(i/6)][i%6],...source})))}
}
const run=(p=packet(),asOf='2024-12-01T00:00:00Z')=>review(p,{asOf,consent:true});
test('six original contexts retained; distinct cut cohorts, common returns, drawdown and recovery',()=>{const x=run();assert.equal(Object.keys(POLICY_CAUSES).length,6);assert.equal(x.commonCount,3);assert.equal(x.audit[0].productivityStabilityPattern,true);assert.equal(x.audit[1].employmentCreditStressPattern,true);assert.equal(x.audit[0].indices[0].recoverySessionsFromTrough,2);assert.ok(Math.abs(x.audit[0].indices[0].maxDrawdownPct+10)<1e-9);assert.equal(x.cohorts.find(c=>c.cohort==='cut-recession').indices[0].notRecoveredCount,1);assert.equal(x.cohorts.find(c=>c.cohort==='emergency-cut-crisis').indices[0].noBelowAnchorCount,1);assert.equal(x.modelEligible,false)});
test('late rationale and missing or late context never become verified evidence',()=>{const p=packet();p.events[0].rationaleAvailableAt='2024-04-03T00:00:00Z';p.evidence[4].current.availableAt='2024-12-01T00:00:00Z';const x=run(p);assert.equal(x.audit[0].status,'rationale-unavailable-at-event');assert.equal(x.audit[1].completeEvidence,false);assert.equal(x.audit[1].employmentCreditStressPattern,null);assert.equal(x.completeEvidenceCohorts.find(c=>c.cohort==='cut-recession').count,0)});
test('non-cut forecast context is not a cut and missing index excludes paired sample',()=>{const p=packet();Object.assign(p.events[2],{cause:'cut-expectation-retreat',priorRangeBp:null,newRangeBp:null});p.prices.find(r=>r.id==='SPX2').close=null;const x=run(p);assert.equal(x.audit[2].status,'non-cut-context-only');assert.equal(x.audit[0].status,'index-input-incomplete');assert.equal(x.commonCount,1)});
test('overlapping windows both excluded, unfinished outcomes not scored',()=>{const p=packet();p.events[1].publishedAt=p.events[1].availableAt=p.events[1].rationalePublishedAt=p.events[1].rationaleAvailableAt='2024-04-03T14:00:00Z';const x=run(p);assert.equal(x.audit[0].overlap,true);assert.equal(x.audit[1].overlap,true);assert.equal(x.commonCount,1);assert.equal(run(packet(),'2024-04-03T00:00:00Z').audit[0].status,'outcome-pending-or-calendar-incomplete')});
test('consent, actual cut range, evidence unit, duplicated roles and source classification guarded',()=>{for(const m of [p=>p.events[0].newRangeBp=[400,425],p=>p.evidence[0].unit='percent',p=>p.evidence.push({...p.evidence[0]}),p=>p.prices[0].basis='total-return',p=>p.events[0].sourceUrl='https://www.federalreserve.gov/newsevents/pressreleases/monetary20240402a.htm']){const p=packet();m(p);assert.throws(()=>run(p))}assert.throws(()=>review(packet(),{asOf:'2024-12-01T00:00:00Z'}))});

test('future IDs and classifications cannot change the visible event audit',()=>{
 const p=packet(),cut='2024-04-05T00:00:00Z',before=run(p,cut);
 assert.equal(before.audit[1].eventId,null);assert.equal(before.audit[1].cause,null);
 p.events[1].cause='emergency-cut-crisis';
 const old=p.events[1].id;p.events[1].id='not-yet-released';
 for(const e of p.evidence)if(e.eventId===old)e.eventId=p.events[1].id;
 assert.deepEqual(run(p,cut),before);
});
test('availability unlocks the event separately from the event-time explanation',()=>{
 const p=packet(),e=p.events[0];e.availableAt='2024-04-03T12:00:00Z';
 const before=run(p,'2024-04-03T11:59:59Z').audit[0];
 assert.equal(before.status,'event-unavailable');assert.equal(before.cause,null);assert.equal(before.eventId,null);
 assert.equal(run(p,e.availableAt).audit[0].cause,e.cause);
 e.rationaleAvailableAt='2024-04-02T14:00:01Z';
 const later=run(p).audit[0];
 assert.equal(later.eventId,e.id);assert.equal(later.cause,null);assert.equal(later.cohort,null);
 assert.deepEqual(later.indices,[]);assert.deepEqual(later.evidence,[]);
});
test('non-cut explanations also require contemporaneous availability',()=>{
 const p=packet(),e=p.events[2];
 Object.assign(e,{cause:'cut-expectation-retreat',priorRangeBp:null,newRangeBp:null,rationaleAvailableAt:null});
 assert.equal(run(p).audit[2].cause,null);assert.equal(run(p).audit[2].status,'non-cut-context-only');
 e.rationaleAvailableAt=e.publishedAt;assert.equal(run(p).audit[2].cause,e.cause);
});

test('contrary economic conditions do not relabel a cut or borrow its later returns',()=>{
 const p=packet();
 p.evidence[2].current.value=6;p.evidence[3].current.value=600;
 const r=run(p),g=r.byEvidence.find(x=>x.ids.includes('e0'));
 assert.equal(g.cohort,'productivity-soft-landing');assert.equal(g.pattern,'employment-credit-stress');
 assert.equal(r.byEvidence.reduce((n,x)=>n+x.count,0),r.commonCount);
 assert.equal(r.byEvidence.length,3);
 assert.equal(g.indices[0].recoveredCount,1);
 for(const x of p.prices)x.close=100;
 const q=run(p).byEvidence.find(x=>x.ids.includes('e0'));
 assert.equal(q.pattern,g.pattern);assert.equal(q.indices[0].noBelowAnchorCount,1);
 assert.equal(q.indices[0].meanRecoverySessionsFromTrough,null);
});
test('complete but mixed observations are separate from late observations',()=>{
 const p=packet();p.evidence[0].current.value=99;
 p.evidence[4].current.availableAt='2024-11-01T00:00:00Z';
 const r=run(p);
 assert.deepEqual(r.byEvidence.find(x=>x.pattern==='neither').ids,['e0']);
 assert.deepEqual(r.byEvidence.find(x=>x.pattern==='incomplete').ids,['e1']);
 assert.equal(r.byEvidence.find(x=>x.ids.includes('e2')).cohort,'emergency-cut-crisis');
});
test('overlap, unfinished prices and one-sided index gaps cannot enter the evidence breakdown',()=>{
 const p=packet(),e=p.events[1];
 e.publishedAt=e.availableAt=e.rationalePublishedAt=e.rationaleAvailableAt='2024-04-03T14:00:00Z';
 assert.deepEqual(run(p).byEvidence.flatMap(x=>x.ids),['e2']);
 p.prices.find(x=>x.id==='SPX14').close=null;
 assert.deepEqual(run(p).byEvidence,[]);
 assert.deepEqual(run(packet(),'2024-04-03T00:00:00Z').byEvidence,[]);
});

test('unclosed sessions do not leak a target date or change observed overlap',()=>{
 const p=packet(),cut='2024-04-03T15:00:00Z';
 const r=run(p,cut);
 assert.equal(r.audit[0].endDate,null);
 p.sessions=p.sessions.filter(x=>x.closeAt<=cut);
 p.prices=p.prices.filter(x=>x.publishedAt<=cut);
 assert.deepEqual(run(p,cut),r);
 assert.equal(r.audit[0].startDate,'2024-04-01');
 assert.equal(r.audit[0].paired,null);
});
test('pending overlapping cut reserves the observed window without double counting',()=>{
 const p=packet(),e=p.events[1];
 e.publishedAt=e.availableAt=e.rationalePublishedAt=e.rationaleAvailableAt='2024-04-03T14:00:00Z';
 const r=run(p,'2024-04-06T21:00:00Z');
 assert.equal(r.commonCount,0);
 assert.deepEqual(r.exclusions,{overlap:1,'outcome-pending-or-calendar-incomplete':1,pending:1});
 assert.equal(r.audit[0].paired,null);
 assert.equal(r.audit[1].endDate,null);
});
test('paired index swap reverses signed gaps and preserves opposite-direction counts',()=>{
 const p=packet();p.prices.find(x=>x.id==='SPX5').close=85;
 const first=run(p).cohorts[0].paired;
 for(const x of p.prices){x.ticker=x.ticker==='SPX'?'NDX':'SPX';x.providerId=p.design.indexProviders[x.ticker];}
 const second=run(p).cohorts[0].paired;
 assert.ok(first.meanReturnGapPp>0&&first.meanDrawdownGapPp>0);
 assert.equal(first.meanReturnGapPp,-second.meanReturnGapPp);
 assert.equal(first.meanDrawdownGapPp,-second.meanDrawdownGapPp);
 assert.equal(first.oppositeSigns,1);assert.equal(second.oppositeSigns,1);
 p.prices.find(x=>x.id==='SPX5').close=100;
 assert.equal(run(p).audit[0].paired.oppositeSigns,false);
});
test('one missing price exposes its date but removes both legs from paired metrics',()=>{
 const p=packet();p.prices.find(x=>x.id==='SPX2').availableAt=null;
 const r=run(p);
 assert.deepEqual(r.audit[0].indices[1].missingDates,['2024-04-03']);
 assert.equal(r.audit[0].paired,null);
 assert.equal(r.cohorts[0].paired.meanReturnGapPp,null);
 assert.equal(r.commonCount+Object.values(r.exclusions).reduce((a,b)=>a+b,0),r.plannedCount);
});
test('return at equality followed by a deeper low preserves both recovery dates',()=>{
 const p=packet();
 [100,95,100,80,90,100].forEach((v,i)=>p.prices[i].close=v);
 const x=run(p).audit[0].indices[0];
 assert.deepEqual([x.firstBelow,x.firstReturn,x.relapseDate,x.recoveryDate,x.endedBelow],
 ['2024-04-02','2024-04-03','2024-04-04','2024-04-06',false]);
 p.prices[5].close=99;
 const y=run(p).audit[0].indices[0];
 assert.equal(y.recoveryDate,null);assert.equal(y.endedBelow,true);
});
