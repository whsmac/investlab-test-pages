import test from 'node:test';import assert from 'node:assert/strict';import {saveDraft} from '../src/analysis/knowledge-drafts.mjs';import {buildBriefing} from '../src/analysis/knowledge-briefing.mjs';import {annotate,recurringSignals} from '../src/analysis/briefing-evidence.mjs';import {emptyArchive,makeBatch,appendBatch,importArchive,exportArchive,comparePrior,validateArchive,fingerprint} from '../src/analysis/briefing-review-archive.mjs';
const d={kind:'news',topic:'credit',tickers:['NDX'],title:'연구',body:'원문',sourceUrl:'https://example.org/a',author:'',publishedDate:'',observedDate:'',expiresDate:'',evidence:'',counterargument:''};
let records=saveDraft([],d,{id:'old',now:'2026-12-01T01:00:00.000Z'});records=saveDraft(records,{...d,title:'신규'},{id:'new',now:'2026-12-10T01:00:00.000Z'});
const old=buildBriefing(records,{end:'2026-12-01'}),current=buildBriefing(records,{end:'2026-12-10'});
const annotation=(r,id,direction='risk_increase')=>annotate(r,{}, {key:id+'|1',signal:'lending_standards',claim:'reported_fact',direction});
async function archive(){return appendBatch(emptyArchive(),await makeBatch(old,annotation(old,'old'),'2026-12-10T03:00:00.000Z'),records);}
test('exact source content and version bound round trip, no raw text in archive',async()=>{const a=await archive(),raw=exportArchive(a,{consent:true});assert.equal(raw.includes('원문'),false);assert.deepEqual(await importArchive(raw,records,{consent:true}),a);assert.equal((await validateArchive(a,records)).length,1);assert.equal(a.modelEligible,false);});
test('tamper, missing original, changed source and forged privileges rejected',async()=>{const a=await archive();const raw=JSON.stringify(a);await assert.rejects(importArchive(raw,records));await assert.rejects(importArchive(raw,records.slice(1),{consent:true}));await assert.rejects(importArchive(raw,[{...records[0],body:'changed'},records[1]],{consent:true}));await assert.rejects(validateArchive({...a,modelEligible:true},records));const bad=structuredClone(a);bad.batches[0].items[0].direction='risk_ease';await assert.rejects(validateArchive(bad,records));await assert.rejects(appendBatch(a,a.batches[0],records));});
test('past exact source versions remain valid after later revision',async()=>{const a=await archive(),r=saveDraft(records,{...d,title:'수정'},{id:'old',revisionOf:'old',now:'2026-12-11T01:00:00.000Z'});assert.equal((await validateArchive(a,r)).length,1);});
test('prior matching signal, no overlapping window, preserves opposed reviews',async()=>{let a=await archive();a=await appendBatch(a,await makeBatch(old,annotation(old,'old','risk_ease'),'2026-12-10T04:00:00.000Z'),records);const x=await comparePrior(a,records,current,annotation(current,'new'));assert.equal(x[0].prior.length,1);assert.equal(x[0].prior[0].labels.length,2);assert.equal(x[0].independentSourcesVerified,false);const overlap=buildBriefing(records,{end:'2026-12-10',period:'monthly'});assert.equal((await comparePrior(a,records,overlap,annotation(overlap,'new')))[0].prior.length,0);});
test('different explicit tickers excluded and no automatic model input',async()=>{const a=await archive(),r=saveDraft(records,{...d,tickers:['SPX']},{id:'spx',now:'2026-12-10T01:00:00.000Z'}),c=buildBriefing(r,{end:'2026-12-10',ticker:'SPX'});const x=await comparePrior(a,r,c,annotation(c,'spx'));assert.equal(x[0].prior.length,0);assert.equal(x[0].modelEligible,false);});

test('manual origin survives archive and historical same-source candidate detected, legacy remains valid',async()=>{const a=annotate(old,{}, {key:'old|1',signal:'lending_standards',claim:'reported_fact',direction:'risk_increase',originUrl:'https://official.example/release?utm_source=x'});const packet=await appendBatch(emptyArchive(),await makeBatch(old,a,'2026-12-10T03:00:00.000Z'),records);assert.equal(packet.batches[0].items[0].originUrl,'https://official.example/release');await validateArchive(packet,records);const x=await comparePrior(packet,records,current,annotation(current,'new'));assert.ok(x[0].prior[0].relationshipCandidates.includes('same_url'));assert.equal(x[0].prior[0].labels[0].originUrl,'https://official.example/release');assert.equal((await validateArchive(await archive(),records)).length,1);});

import {compoundSignals} from '../src/analysis/briefing-compound-signals.mjs';
import {eventClaims} from '../src/analysis/event-claim-context.mjs';
const resultRows=saveDraft([], {...d,publishedDate:'2026-12-01'}, {id:'claim',now:'2026-12-02T01:00:00.000Z'});
const resultReport=buildBriefing(resultRows,{end:'2026-12-02'});
const outcome={observedDate:'2026-12-12',sourceUrl:'https://example.org/result',summary:'synthetic later observation',verificationStatus:'unverified'};
const classification={key:'claim|1',signal:'lending_standards',claim:'reported_fact',direction:'risk_increase'};
const outcomeAnnotation=(o=outcome)=>annotate(resultReport,{}, {...classification,outcome:o});
test('optional post-publication observation roundtrip, KST date boundary, no promotion or pre-event leakage',async()=>{
 const a=outcomeAnnotation(),at='2026-12-11T15:00:00.000Z';
 await assert.rejects(makeBatch(resultReport,a,'2026-12-11T14:59:59.999Z'));
 const archive=await appendBatch(emptyArchive(),await makeBatch(resultReport,a,at),resultRows);
 assert.deepEqual(archive.batches[0].items[0].outcome,outcome);
 const restored=await importArchive(exportArchive(archive,{consent:true}),resultRows,{consent:true});
 assert.deepEqual((await validateArchive(restored,resultRows))[0].rows[0].annotation.outcome,outcome);
 assert.equal(restored.sourceVerified,false);assert.equal(restored.modelEligible,false);
 assert.doesNotMatch(JSON.stringify(recurringSignals(resultReport,a)),/synthetic later observation/);
 const compounds=await compoundSignals(restored,resultRows,resultReport,a);
 assert.equal(compounds.recordVersions,1);assert.equal(compounds.reviewAfterCutoffCount,1);assert.doesNotMatch(JSON.stringify(compounds),/synthetic later observation/);
 const anchors={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2026-12-20',first_observation:'2020-01-01',last_observation:'2026-12-20',observation_count:1500,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2026-12-10',observation_date:'2026-12-10',context_cutoff_date:'2026-12-10',kind:'decline'}]};
 const claims=await eventClaims(anchors,anchors.events[0].id,restored,resultRows);
 assert.equal(claims.retrospectiveOrUnknownVersions,1);assert.equal(claims.priorDateCandidateVersions,0);assert.doesNotMatch(JSON.stringify(claims),/synthetic later observation/);
 const revised=saveDraft(resultRows,{...d,publishedDate:'2026-12-01',title:'revised'},{id:'claim',revisionOf:'claim',now:'2026-12-13T01:00:00.000Z'});
 assert.equal((await validateArchive(restored,revised))[0].rows[0].entry.version,1);
});
test('outcome rejects invalid date, source, unavailable publication, and forged or rehashed archive',async()=>{
 for(const o of [{...outcome,observedDate:'2026-12-01'},{...outcome,observedDate:'2026-02-30'},{...outcome,sourceUrl:'http://example.org/'},{...outcome,sourceUrl:'https://user:password@example.org/'},{...outcome,sourceUrl:'https://example.org/#private'},{...outcome,summary:''},{...outcome,verificationStatus:'verified'},{...outcome,modelEligible:true}])assert.throws(()=>outcomeAnnotation(o));
 assert.throws(()=>annotate(old,{}, {...classification,key:'old|1',outcome}));
 const a=await appendBatch(emptyArchive(),await makeBatch(resultReport,outcomeAnnotation(),'2026-12-12T01:00:00.000Z'),resultRows);
 for(const change of [o=>o.verificationStatus='verified',o=>o.observedDate='2026-12-13',o=>o.summary=' '+o.summary,o=>o.sourceUrl='https://example.org/#private']){
  const x=structuredClone(a),b=x.batches[0];change(b.items[0].outcome);await assert.rejects(validateArchive(x,resultRows));const {batchHash,...body}=b;b.batchHash=await fingerprint(body);await assert.rejects(validateArchive(x,resultRows));
 }
});

test('KST review boundaries preserve opposing later interpretations without changing the prior set',async()=>{
 let a=emptyArchive();
 const add=async(t,direction)=>{a=await appendBatch(a,await makeBatch(old,annotation(old,'old',direction),t),records);};
 const timing=async()=> (await comparePrior(a,records,current,annotation(current,'new')))[0].prior[0].reviewTiming;
 await add('2026-12-09T14:59:59.999Z','risk_increase');
 const prior=(await timing()).before;
 assert.equal(prior.length,1);
 await add('2026-12-09T15:00:00.000Z','risk_ease');
 await add('2026-12-10T14:59:59.999Z','risk_ease');
 await add('2026-12-10T15:00:00.000Z','risk_increase');
 const t=await timing();assert.deepEqual(t.before,prior);
 assert.equal(t.during.length,1);assert.equal(t.during[0].occurrences,2);
 assert.equal(t.during[0].direction,'risk_ease');assert.equal(t.after[0].occurrences,1);
 a.batches.reverse();assert.deepEqual(await timing(),t);
});
test('review dated before exact registration cannot become a prior label',async()=>{
 const b=await makeBatch(old,annotation(old,'old'),'2026-12-01T00:59:59.999Z');
 const p=await appendBatch(emptyArchive(),b,records);
 const [x]=await comparePrior(p,records,current,annotation(current,'new'));
 assert.deepEqual(x.prior[0].reviewTiming.before,[]);
 assert.equal(x.prior[0].reviewTiming.inconsistent.length,1);
});

import {outcomeHistory,MAX_ARCHIVE_BYTES} from '../src/analysis/briefing-review-archive.mjs';
test('23-200 earliest prior declaration by version, not file order or same-day hindsight',async()=>{
 const a=await makeBatch(resultReport,annotation(resultReport,'claim'),'2026-12-09T01:00:00.000Z');
 const b=await makeBatch(resultReport,outcomeAnnotation(),'2026-12-12T01:00:00.000Z');
 const c=await makeBatch(resultReport,outcomeAnnotation(),'2026-12-13T01:00:00.000Z');
 const packet={...emptyArchive(),batches:[c,b,a]};
 await validateArchive(packet,resultRows);
 const [x]=outcomeHistory(packet,resultRows[0]);
 assert.equal(x.times.length,2);assert.equal(x.times[0],b.reviewedAt);
 assert.equal(x.initial.at,a.reviewedAt);assert.equal(x.sameDay,1);assert.equal(x.priorCount,1);
 assert.equal(outcomeHistory(packet,{...resultRows[0],createdAt:'2026-12-09T01:00:00.001Z'})[0].initial,null);
 assert.deepEqual(outcomeHistory(packet,{...resultRows[0],version:2}),[]);
 assert.equal(outcomeHistory({batches:[b]},resultRows[0])[0].initial,null);
 const conflict=await makeBatch(resultReport,annotation(resultReport,'claim','risk_ease'),a.reviewedAt);
 const [y]=outcomeHistory({batches:[a,b,conflict]},resultRows[0]);
 assert.equal(y.initial,null);assert.equal(y.conflict,true);
});
test('a compact review archive within its byte budget remains exportable',()=>{
 const a=emptyArchive();
 a.batches.push({text:'한'.repeat(Math.floor((MAX_ARCHIVE_BYTES-JSON.stringify(a).length-14)/3))});
 assert.equal(exportArchive(a,{consent:true}),JSON.stringify(a));
 a.batches[0].text+='초과분';
 assert.throws(()=>exportArchive(a,{consent:true}));
});

test('23-200 separate changed wording from repeated observations without changing the initial assessment',async()=>{
 const batch=(o,t)=>makeBatch(resultReport,outcomeAnnotation(o),t);
 const prior=await makeBatch(resultReport,annotation(resultReport,'claim'),'2026-12-09T01:00:00.000Z');
 const a=await batch(outcome,'2026-12-12T01:00:00.000Z');
 const repeat=await batch(outcome,'2026-12-13T02:00:00.000Z');
 const changed=await batch({...outcome,summary:'another wording'},a.reviewedAt);
 const other=await batch({...outcome,sourceUrl:'https://example.org/other'},repeat.reviewedAt);
 const later=await batch({...outcome,observedDate:'2026-12-13'},repeat.reviewedAt);
 const archive={...emptyArchive(),batches:[repeat,changed,other,later,a,prior]};
 await validateArchive(archive,resultRows);
 const read=batches=>outcomeHistory({...archive,batches},resultRows[0]);
 const history=read(archive.batches);
 assert.deepEqual(history,read([...archive.batches].reverse()));
 assert.equal(history.length,4);
 assert.ok(history.every(x=>x.initial.at===prior.reviewedAt));
 assert.equal(history.filter(x=>x.wordingCount===2).length,2);
 assert.equal(history.filter(x=>x.wordingCount===1).length,2);
 assert.deepEqual(history.find(x=>x.times.length===2).times,[a.reviewedAt,repeat.reviewedAt]);
});
