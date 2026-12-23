import test from 'node:test';import assert from 'node:assert/strict';
import {reviewEventProcess,PROCESS_FORMAT,PROCESS_STAGES,compareEventProcessRevisions,readEventProcessHistory,exportEventProcessHistory,PROCESS_HISTORY_FORMAT,prepareProcessStageRevision} from '../src/analysis/phase2-event-process.mjs';
const event={id:'EVT-NDX-down-2020-03-10',ticker:'NDX',date:'2020-03-10'};
const ev=(id,date,available,stance='supports')=>({id,domainId:'R04',indicatorId:'I13',observedDate:date,publishedAt:date+'T12:00:00Z',availableAt:available,sourceUrl:'https://example.org/evidence',sourceVersion:'v1',claim:'synthetic evidence '+id,stance});
const p={format:PROCESS_FORMAT,eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'gradual-hypothesis',evidence:[ev('prior','2020-02-01','2020-02-02T00:00:00Z'),ev('hindsight','2020-02-01','2020-03-11T00:00:00Z'),ev('counter','2020-01-01','2020-01-01T13:00:00Z','contradicts'),ev('same-day','2020-03-10','2020-03-10T12:00:00Z'),ev('no-availability','2020-01-01',null)],stages:Object.fromEntries(PROCESS_STAGES.map(([k])=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
p.stages.structure={status:'hypothesis',note:'structural hypothesis',evidenceIds:['prior','counter','hindsight']};p.stages.early={status:'hypothesis',note:'early hypothesis',evidenceIds:['prior','no-availability','same-day']};p.stages.trigger={status:'hypothesis',note:'trigger hypothesis',evidenceIds:['same-day']};
const opt={event,consent:true,asOf:'2020-04-01T00:00:00Z'};
test('six stages and conservative availability lead; no hindsight, counterevidence or duplicate count',()=>{const r=reviewEventProcess(p,opt);assert.equal(r.stages.length,6);assert.equal(r.earliest.id,'prior');assert.equal(r.leadCalendarDays,37);assert.equal(r.priorEvidenceCount,1);assert.equal(r.stages[0].evidence.length,3);assert.equal(r.stages[0].evidence[2].declaredPrior,false);assert.equal(r.stages[1].evidence[1].declaredPrior,false);assert.equal(r.actualFirstSignalKnown,false);assert.equal(r.modelEligible,false);assert.equal(r.causalityVerified,false);});
test('sudden cases do not require all stages; missing does not mean absent',()=>{const q={...p,caseType:'sudden-hypothesis',stages:{...p.stages,structure:{status:'not-applicable',note:'external shock hypothesis',evidenceIds:[]},early:{status:'unknown',note:null,evidenceIds:[]}}};const r=reviewEventProcess(q,opt);assert.equal(r.earliest,null);assert.equal(r.leadCalendarDays,null);assert.equal(r.stages[0].status,'not-applicable');assert.equal(r.stages[1].status,'unknown');});
test('strict event, registry, timestamp, URL and stage guards',()=>{assert.throws(()=>reviewEventProcess(p,{...opt,consent:false}));assert.throws(()=>reviewEventProcess({...p,eventId:'other'},opt));for(const changes of [{domainId:'R02'},{availableAt:'2020-01-01T00:00:00Z'},{availableAt:'2020-05-01T00:00:00Z'},{sourceUrl:'javascript:alert(1)'},{id:'bad id'}])assert.throws(()=>reviewEventProcess({...p,evidence:[{...p.evidence[0],...changes},...p.evidence.slice(1)]},opt));assert.throws(()=>reviewEventProcess({...p,stages:{...p.stages,spread:{status:'hypothesis',note:'missing',evidenceIds:[]}}},opt));assert.throws(()=>reviewEventProcess({...p,stages:{...p.stages,spread:{status:'hypothesis',note:'missing',evidenceIds:['absent']}}},opt));});

test('pre-event review separates contrary and unknown timing, deduplicates stage references, and groups exact declared URLs',()=>{
 const r=reviewEventProcess(p,opt);
 assert.deepEqual(r.priorReview,{cutoffAt:'2020-03-10T00:00:00.000Z',distinctEvidenceCount:5,supports:1,contradicts:1,context:0,missingAvailability:1,sameDayOrLater:2,declaredUrlCount:1,declaredUrlVersionCount:1,mixedStanceUrlCount:1,independentSourcesVerified:false});
 const q=structuredClone(p);
 q.evidence.push({...ev('context','2020-01-02','2020-01-02T13:00:00Z','context'),sourceVersion:'v2'}, {...ev('later-stage','2020-01-01','2020-01-01T13:00:00Z'),sourceUrl:'https://example.org/other'});
 q.stages.early.evidenceIds.push('context');q.stages.trigger.evidenceIds.push('later-stage');
 const v=reviewEventProcess(q,opt);
 assert.equal(v.earliest.id,'prior');assert.equal(v.priorReview.context,1);assert.equal(v.priorReview.declaredUrlCount,1);assert.equal(v.priorReview.declaredUrlVersionCount,2);assert.equal(v.priorReview.distinctEvidenceCount,6);
});

test('newly supplied historical evidence is a review candidate, not a previously known prediction',()=>{
 const q=structuredClone(p);
 q.evidence.push(ev('new-counter','2020-01-03','2020-01-03T13:00:00Z','contradicts'));
 q.stages.structure.evidenceIds.push('new-counter');
 const options={event,consent:true,previousAsOf:opt.asOf,asOf:'2020-04-02T00:00:00Z'};
 const r=compareEventProcessRevisions(p,q,options);
 assert.equal(r.reviewRequired,true);assert.deepEqual(r.changedStages,['structure']);assert.equal(r.added[0].declaredPreEvent,true);assert.equal(r.added[0].previouslyKnown,false);assert.equal(r.currentReview.contradicts,2);assert.equal(r.previousReview.contradicts,1);assert.equal(r.modelEligible,false);assert.equal(r.alertEligible,false);assert.equal(r.automaticReanalysis,false);
 assert.equal(compareEventProcessRevisions(p,p,options).reviewRequired,false);
 for(const mutate of [x=>x.evidence[0].claim='rewritten',x=>{x.evidence=x.evidence.filter(e=>e.id!=='counter');x.stages.structure.evidenceIds=x.stages.structure.evidenceIds.filter(id=>id!=='counter');},x=>x.evidence.push(ev('future','2020-04-03','2020-04-03T13:00:00Z'))]){const bad=structuredClone(p);mutate(bad);assert.throws(()=>compareEventProcessRevisions(p,bad,options));}
 assert.throws(()=>compareEventProcessRevisions(p,q,{...options,asOf:opt.asOf}));
});

test('portable process history round trip recalculates all versions and keeps original immutable',()=>{
 const q=structuredClone(p);q.evidence.push(ev('new-counter','2020-01-03','2020-01-03T13:00:00Z','contradicts'));q.stages.structure.evidenceIds.push('new-counter');
 const raw={format:PROCESS_HISTORY_FORMAT,event,versions:[{version:1,asOf:opt.asOf,packet:p},{version:2,asOf:'2020-04-02T00:00:00Z',packet:q}]};
 const o={...opt,asOf:'2020-04-03T00:00:00Z'},r=readEventProcessHistory(raw,o);
 assert.equal(r.history.length,2);assert.equal(r.history[1].diff.added[0].id,'new-counter');assert.equal(r.history[1].restored,true);assert.equal(r.authenticatedHistory,false);assert.equal(r.modelEligible,false);
 assert.deepEqual(exportEventProcessHistory(r.history,o),raw);
 for(const mutate of [x=>x.versions[1].packet.evidence[0].claim='altered',x=>x.versions[1].asOf=x.versions[0].asOf,x=>x.versions[1].version=3,x=>x.versions[1].packet=structuredClone(p),x=>x.versions[1].packet.evidence.shift(),x=>x.versions[1].asOf='2020-04-04T00:00:00Z',x=>x.versions[0].sourceVerified=true,x=>x.event.id='other']){const bad=structuredClone(raw);mutate(bad);assert.throws(()=>readEventProcessHistory(bad,o));}
 assert.throws(()=>readEventProcessHistory(raw,{...o,consent:false}));
 assert.throws(()=>readEventProcessHistory({...raw,versions:[]},o));
});

test('evidence quality separates exact duplicate, version variant and edition candidate without dropping contrary evidence',()=>{
 const q=structuredClone(p),original=q.evidence[0];
 q.evidence.push({...original,id:'a-duplicate'},{...original,id:'variant',stance:'contradicts',claim:'different interpretation'},{...original,id:'edition',sourceVersion:'v2',publishedAt:'2020-02-03T12:00:00Z',availableAt:'2020-02-04T00:00:00Z'});
 const o={event,consent:true,previousAsOf:opt.asOf,asOf:'2020-04-02T00:00:00Z'};
 const d=compareEventProcessRevisions(p,q,o),v=d.evidenceQuality;
 assert.equal(v.declaredCount,8);assert.equal(v.distinctDeclaredCount,7);assert.equal(v.duplicateCount,1);assert.equal(v.newDuplicateCount,1);
 assert.equal(v.rows.find(x=>x.id==='a-duplicate').canonicalId,'prior');
 assert.ok(v.rows.find(x=>x.id==='variant').sameVersionVariantIds.includes('prior'));
 assert.ok(v.rows.find(x=>x.id==='edition').otherVersionCandidateIds.includes('prior'));
 assert.equal(v.unreferencedCount,3);assert.equal(v.editionOrderVerified,false);assert.equal(v.documentIdentityVerified,false);assert.equal(d.modelEligible,false);
 assert.equal(d.currentReview.supports,d.previousReview.supports);
 const standalone=reviewEventProcess(q,{...opt,asOf:o.asOf});assert.equal(standalone.evidenceQuality.duplicateCount,1);
 assert.equal(standalone.stages[0].evidence.length,p.stages.structure.evidenceIds.length);
});

test('review triage separates material changes from duplicate-only and unlinked declarations',()=>{
 const o={event,consent:true,previousAsOf:opt.asOf,asOf:'2020-04-02T00:00:00Z'},run=q=>compareEventProcessRevisions(p,q,o).reviewCandidate;
 assert.equal(run(p).status,'no-change');
 let q=structuredClone(p);q.evidence.push({...q.evidence[0],id:'duplicate'});q.stages.structure.evidenceIds.push('duplicate');
 let v=run(q);assert.equal(v.status,'record-quality-review');assert.ok(v.reasons.includes('duplicate-declaration'));assert.equal(v.stageChanges[0].semanticChange,false);
 q=structuredClone(p);q.evidence.push(ev('new-unlinked','2020-01-03','2020-01-03T13:00:00Z','contradicts'));v=run(q);assert.equal(v.status,'record-quality-review');assert.ok(v.reasons.includes('unlinked-evidence'));
 q.stages.structure.evidenceIds.push('new-unlinked');v=run(q);assert.equal(v.status,'research-review-candidate');assert.deepEqual(v.newlyLinkedContrary,['new-unlinked']);
 q=structuredClone(p);q.stages.structure.evidenceIds=q.stages.structure.evidenceIds.filter(id=>id!=='counter');v=run(q);assert.equal(v.status,'research-review-candidate');assert.deepEqual(v.removedCounterRefs,[{stageId:'structure',evidenceId:'counter'}]);assert.ok(v.reasons.includes('counterevidence-reference-removed'));
 assert.equal(v.automaticReanalysis,false);assert.equal(v.modelEligible,false);assert.equal(v.alertEligible,false);
});

test('689 process and portable history enforce the same inclusive event and observed-date research floor',()=>{
 const make=date=>{const e={...event,date};return {e,packet:{...structuredClone(p),eventDate:date}};};
 const b=make('2000-01-01'),old=make('1999-12-31'),o={...opt,event:b.e};
 assert.equal(reviewEventProcess(b.packet,o).stages.length,6);
 assert.throws(()=>reviewEventProcess(old.packet,{...opt,event:old.e}),/2000/);
 const history={format:PROCESS_HISTORY_FORMAT,event:old.e,versions:[{version:1,asOf:opt.asOf,packet:old.packet}]},original=JSON.stringify(history);
 assert.throws(()=>readEventProcessHistory(history,{...opt,event:old.e}),/2000/);assert.equal(JSON.stringify(history),original);
 const before=structuredClone(b.packet);before.evidence.push(ev('out-of-period','1999-12-31','1999-12-31T13:00:00Z'));
 assert.throws(()=>reviewEventProcess(before,o),/2000/);
 const on=structuredClone(b.packet);on.evidence.push(ev('boundary','2000-01-01','2000-01-01T13:00:00Z'));assert.equal(reviewEventProcess(on,o).stages.length,6);
});

test('703 stage and union timing distinguishes earliest observation from earliest availability and contrary, excludes future and later-stage references',()=>{const q=structuredClone(p);q.evidence.push(ev('older-observed','2020-01-05','2020-02-15T00:00:00Z'),ev('later-stage','2020-01-01','2020-01-02T00:00:00Z'));q.stages.early.evidenceIds.push('older-observed');q.stages.structure.evidenceIds.push('older-observed');q.stages.trigger.evidenceIds.push('later-stage');const r=reviewEventProcess(q,opt),v=r.priorTiming;assert.equal(v.overall.firstObserved.id,'older-observed');assert.equal(v.overall.firstAvailable.id,'prior');assert.equal(v.overall.firstAvailable.availableLeadDays,37);assert.equal(v.overall.firstAvailable.observedLeadDays,38);assert.equal(v.overall.firstContrary.id,'counter');assert.equal(v.overall.supportCount,2);assert.equal(v.overall.contraryCount,1);assert.equal(v.overall.missingAvailability,1);assert.equal(v.overall.sameDayOrLater,2);assert.equal(v.stages[0].supportCount,2);assert.equal(v.stages[1].supportCount,2);assert.equal(v.stages[1].firstContrary,null);assert.equal(v.stages[2].firstObserved,null);assert.equal(v.actualFirstSignalKnown,false);assert.equal(v.sourceVerified,false);});

 test('704 declared factor roles preserve distinct antecedent, trigger, spread and recovery; count exact duplicates once without inferring chronology or causality',()=>{
 const q=structuredClone(p);
 q.evidence.push({...q.evidence[0],id:'copy-prior'},ev('post','2020-03-11','2020-03-12T00:00:00Z'),ev('spread-counter','2020-03-11',null,'contradicts'),ev('recovery-only','2020-03-20','2020-03-21T00:00:00Z','context'),ev('unlinked','2020-01-01','2020-01-02T00:00:00Z'));
 q.stages.trigger.evidenceIds.push('copy-prior');
 q.stages.spread={status:'hypothesis',note:'synthetic spread claim',evidenceIds:['prior','copy-prior','post','spread-counter']};
 q.stages.recovery={status:'hypothesis',note:'synthetic recovery claim',evidenceIds:['recovery-only']};
 const original=JSON.stringify(q),r=reviewEventProcess(q,opt),v=r.factorRoles;assert.equal(JSON.stringify(q),original);
 assert.equal(v.distinctLinkedDeclarations,8);assert.deepEqual(v.roles.map(x=>x.id),['antecedent','trigger','spread','recovery']);
 const [a,t,s,rec]=v.roles;assert.equal(a.evidenceCount,5);assert.deepEqual(a.stances,{supports:4,contradicts:1,context:0});assert.deepEqual(t.dateCounts,{before:1,sameDay:1,after:0});assert.deepEqual(s.dateCounts,{before:1,sameDay:0,after:2});assert.deepEqual(s.availabilityCounts,{prior:1,sameDayOrLater:1,unknown:1});assert.deepEqual(s.stances,{supports:2,contradicts:1,context:0});assert.equal(rec.stances.context,1);assert.deepEqual(s.domainIds,['R04']);
 assert.deepEqual(v.reusedAcrossRoles,[{canonicalId:'copy-prior',linkedIds:['copy-prior','prior'],roleIds:['antecedent','trigger','spread']},{canonicalId:'same-day',linkedIds:['same-day'],roleIds:['antecedent','trigger']}]);
 assert.equal(v.causalityVerified,false);assert.equal(v.independenceVerified,false);assert.equal(v.chronologicalSequenceAssumed,false);assert.equal(r.modelEligible,false);
 const restored=readEventProcessHistory({format:PROCESS_HISTORY_FORMAT,event,versions:[{version:1,asOf:opt.asOf,packet:q}]},opt);assert.deepEqual(restored.history[0].review.factorRoles,v);
 const empty=reviewEventProcess({...p,caseType:'sudden-hypothesis',stages:{...p.stages,structure:{status:'not-applicable',note:'synthetic sudden shock',evidenceIds:[]},early:{status:'unknown',note:null,evidenceIds:[]}}},opt).factorRoles.roles[0];assert.equal(empty.evidenceCount,0);assert.deepEqual(empty.stages.map(x=>x.status),['not-applicable','unknown','unknown']);
 });

test('706 direct stage revision preserves original, other stages, evidence and exact case; permits explicit unknown/not-applicable but not invented evidence or no consent',()=>{const original=JSON.stringify(p),options={...opt,previousAsOf:opt.asOf,asOf:'2020-04-02T00:00:00Z'},r=prepareProcessStageRevision(p,'recovery',{status:'hypothesis',note:'synthetic recovery question',evidenceIds:['prior','counter']},options);assert.equal(JSON.stringify(p),original);assert.deepEqual(r.packet.evidence,p.evidence);assert.deepEqual(Object.keys(r.packet.stages).filter(k=>JSON.stringify(r.packet.stages[k])!==JSON.stringify(p.stages[k])),['recovery']);assert.deepEqual(r.diff.changedStages,['recovery']);assert.equal(r.diff.added.length,0);assert.equal(r.review.stages.at(-1).status,'hypothesis');assert.equal(r.review.modelEligible,false);assert.equal(r.review.causalityVerified,false);for(const change of [{status:'hypothesis',note:'synthetic',evidenceIds:['unknown-id']},{status:'not-applicable',note:null,evidenceIds:[]},{status:'unknown',note:null,evidenceIds:['prior']},{status:'hypothesis',note:'synthetic',evidenceIds:['prior','prior']},{status:'unknown',note:null,evidenceIds:[],eventId:'edited'}])assert.throws(()=>prepareProcessStageRevision(p,'recovery',change,options));assert.throws(()=>prepareProcessStageRevision(p,'invented',{status:'unknown',note:null,evidenceIds:[]},options));assert.throws(()=>prepareProcessStageRevision(p,'recovery',{status:'unknown',note:null,evidenceIds:[]},{...options,consent:false}));assert.throws(()=>prepareProcessStageRevision(p,'recovery',{status:'unknown',note:null,evidenceIds:[]},{...options,event:{...event,id:'other'}}));const same=prepareProcessStageRevision(p,'recovery',p.stages.recovery,options);assert.equal(same.diff.reviewRequired,false);const noApply=prepareProcessStageRevision(p,'recovery',{status:'not-applicable',note:'synthetic external case',evidenceIds:[]},options);assert.equal(noApply.review.stages.at(-1).status,'not-applicable');const undo=prepareProcessStageRevision(r.packet,'recovery',{status:'unknown',note:null,evidenceIds:[]},{...options,previousAsOf:options.asOf,asOf:'2020-04-03T00:00:00Z'});assert.deepEqual(undo.packet.evidence,p.evidence);assert.deepEqual(undo.diff.reviewCandidate.removedCounterRefs,[{stageId:'recovery',evidenceId:'counter'}]);});

test('availability sequence excludes retrospective declarations and does not leak later support',()=>{
 const {timeline,unique}=reviewEventProcess(p,opt).priorSequence;
 assert.equal(unique,2);assert.equal(timeline.length,2);
 assert.deepEqual(timeline[0].supported,[]);assert.deepEqual(timeline[0].opposed,['structure']);
 assert.deepEqual(timeline[1].supported,['structure','early']);
 assert.equal(timeline[1].shared,1);assert.deepEqual(timeline[1].conflict,['structure']);
});
test('simultaneous counterevidence, exact copies and multiple stage links are order invariant',()=>{
 const q=structuredClone(p);
 q.evidence[2].availableAt='2020-02-02T09:00:00+09:00';
 q.evidence.push({...q.evidence[0],id:'copy'});
 q.stages.compound={status:'hypothesis',note:'link',evidenceIds:['copy']};
 const x=reviewEventProcess(q,opt).priorSequence;
 assert.equal(x.timeline.length,1);assert.equal(x.unique,2);
 assert.deepEqual(x.timeline[0].counts,{supports:1,contradicts:1,context:0});
 assert.deepEqual(x.timeline[0].supported,['structure','early','compound']);
 assert.equal(x.timeline[0].shared,1);
 q.evidence.reverse();assert.deepEqual(reviewEventProcess(q,opt).priorSequence,x);
});
test('no presumed stages from unlinked declarations or a later-stage link',()=>{
 const q=structuredClone(p);
 for(const id of ['structure','early'])q.stages[id]={status:'unknown',note:null,evidenceIds:[]};
 q.stages.trigger.evidenceIds.push('prior');
 assert.deepEqual(reviewEventProcess(q,opt).priorSequence.timeline,[]);
});

import {reviewRecoveryEvidence} from '../src/analysis/phase2-event-notebook.mjs';
const prices=(...values)=>values.map((close,i)=>({date:'2020-03-'+(10+i),close}));
function recovered(){
 const q=structuredClone(p);
 q.evidence.push({...q.evidence[3],id:'copy'});
 for(const d of [12,13,14,16])q.evidence.push(ev('e'+d,'2020-03-10','2020-03-'+d+'T01:00:00Z',d===12?'contradicts':'context'));
 q.stages.recovery={status:'hypothesis',note:'recovery',evidenceIds:['copy','same-day','hindsight','e12','e13','e14','e16','no-availability']};
 return reviewEventProcess(q,opt);
}
test('recovery uses first V1 crossing and keeps same-day uncertain despite relapse',()=>{
 const x=reviewRecoveryEvidence(recovered(),prices(100,97,99,100,96));
 assert.equal(x.status,'recovered-then-below');assert.equal(x.recovery,'2020-03-13');
 assert.deepEqual(x.items.map(i=>i.timing),['event','drop','between','same','after','outside','unknown']);
 assert.equal(x.items[2].stance,'contradicts');
});
test('recovery only counts exclude reused roles and group identical records',()=>{
 const x=reviewRecoveryEvidence(recovered(),prices(100,98,99));
 assert.equal(x.status,'no-threshold-decline');assert.equal(x.exclusive,4);
 assert.deepEqual(x.items[0].ids,['copy','same-day']);
 assert.deepEqual(x.items[0].otherRoles,['antecedent','trigger']);
});
test('missing path, pending recovery and invalid anchors stay distinct',()=>{
 const r=recovered();assert.equal(reviewRecoveryEvidence(r).status,'insufficient');
 assert.equal(reviewRecoveryEvidence(r,prices(100,95,98)).items[2].timing,'pending');
 assert.throws(()=>reviewRecoveryEvidence(r,prices(100,95).slice(1)));
 assert.throws(()=>reviewRecoveryEvidence(r,prices(100).concat(prices(101))));
});

const comparisonOptions={...opt,previousAsOf:opt.asOf,asOf:'2020-04-02T00:00:00Z'};
const duplicateCounter=()=>({...p.evidence.find(x=>x.id==='counter'),id:'copy'});
test('switching to an equivalent counter link preserves the argument and each uploaded ID',()=>{
 const q=structuredClone(p);q.evidence.push(duplicateCounter());
 q.stages.structure.evidenceIds=['prior','copy','hindsight'];
 const result=compareEventProcessRevisions(p,q,comparisonOptions),c=result.reviewCandidate;
 assert.equal(c.status,'record-quality-review');assert.deepEqual(c.removedCounterRefs,[]);
 assert.deepEqual(c.addedCounterRefs,[]);assert.deepEqual(c.stageChanges[0].removedReferenceIds,['counter']);
 assert.equal(result.currentReview.contradicts,1);
 const restored=readEventProcessHistory(exportEventProcessHistory([{packet:p,asOf:opt.asOf},{packet:q,asOf:comparisonOptions.asOf}],comparisonOptions),comparisonOptions);
 assert.deepEqual(restored.history[1].diff.reviewCandidate,c);
 assert.deepEqual(restored.history[1].packet,q);
});
test('counts use exact declarations across and within stages without deleting links',()=>{
 const q=structuredClone(p);q.evidence.push(duplicateCounter(),{...q.evidence[0],id:'support-copy'});
 q.stages.structure.evidenceIds.push('copy','support-copy');q.stages.early.evidenceIds.push('copy');
 const r=reviewEventProcess(q,opt);
 assert.deepEqual(r.priorReview,reviewEventProcess(p,opt).priorReview);
 assert.equal(r.priorTiming.stages[0].contraryCount,1);assert.equal(r.priorTiming.stages[0].supportCount,1);
 assert.equal(r.stages[0].evidence.length,5);
 const c=compareEventProcessRevisions(p,q,comparisonOptions).reviewCandidate;
 assert.deepEqual(c.addedCounterRefs,[{stageId:'early',evidenceId:'copy'}]);
 assert.deepEqual(c.newlyLinkedContrary,['copy']);
});
test('a new contrary version is a real change and two stage links count once',()=>{
 const q=structuredClone(p);q.evidence.push({...duplicateCounter(),sourceVersion:'v2'});
 q.stages.structure.evidenceIds=['copy'];q.stages.early.evidenceIds.push('copy');
 const c=compareEventProcessRevisions(p,q,comparisonOptions).reviewCandidate;
 assert.deepEqual(c.removedCounterRefs,[{stageId:'structure',evidenceId:'counter'}]);
 assert.equal(c.addedCounterRefs.length,2);assert.deepEqual(c.newlyLinkedContrary,['copy']);
 assert.equal(c.status,'research-review-candidate');
});

import {processHistoryRange} from '../src/analysis/phase2-event-process.mjs';
function historyOf(packets){
 const versions=packets.map((packet,i)=>({packet,version:i+1,asOf:'2020-03-'+(20+i)+'T12:00:00Z'}));
 return readEventProcessHistory({format:PROCESS_HISTORY_FORMAT,event,versions},opt).history;
}
test('range retains intermediate case and stage reversals with no later edits in earlier selection',()=>{
 const q=structuredClone(p);q.caseType='sudden-hypothesis';q.stages.early.note='intermediate';
 const late=structuredClone(p);late.stages.early.note='later-only';
 const history=historyOf([p,q,p,late]);
 const x=processHistoryRange(history,1,3);
 assert.equal(x.typeChanges,2);assert.equal(x.typeRestored,true);
 assert.deepEqual(x.stages,[{id:'early',edits:2,linkOnly:0,restored:true}]);
 assert.equal(x.steps[0].changes[0].newNote,'intermediate');
 assert.doesNotMatch(JSON.stringify(x),/later-only/);
 assert.equal(processHistoryRange(history,2,4).stages[0].restored,false);
});
test('range records alias links separately, rejects reversed, mixed and missing boundaries',()=>{
 const q=structuredClone(p);q.evidence.push(duplicateCounter());q.stages.structure.evidenceIds=['prior','hindsight','copy'];
 const h=historyOf([p,q]);
 assert.deepEqual(processHistoryRange(h,1,2).stages,[{id:'structure',edits:0,linkOnly:1,restored:false}]);
 for(const [a,b] of [[0,2],[1,1],[2,1],[1,3],[1.1,2]])assert.throws(()=>processHistoryRange(h,a,b));
 h[1].packet.eventId='other';assert.throws(()=>processHistoryRange(h,1,2));
});

test('domain timing separates availability from observation and ignores hindsight variants',()=>{
 const q=structuredClone(p);
 const extra={...ev('other','2020-01-27','2020-01-31T22:00:00-01:00'),domainId:'R16',indicatorId:'I40'};
 q.evidence.push(extra,{...extra,id:'tie',availableAt:'2020-01-31T23:00:00Z',sourceVersion:'v2'});
 q.stages.early.evidenceIds.push('other','tie');
 const rows=reviewEventProcess(q,opt).priorTiming.domains;
 assert.equal(rows.length,16);
 assert.deepEqual(rows[0].firstIds,['other','tie']);
 assert.equal(rows[0].publicationLagDays,4);
 assert.equal(rows[1].id,'R04');
 assert.equal(rows[1].firstAvailable.availableLeadDays,37);
 assert.equal(rows[1].firstContrary.id,'counter');
 assert.equal(rows[1].supportCount,1);
 assert.equal(rows[1].withheld,0);
 assert.equal(rows[2].firstAvailable,null);
});
test('same version conflict is withheld in the affected domain only',()=>{
 const q=structuredClone(p);
 q.evidence.push({...q.evidence[0],id:'duplicate'},{...q.evidence[0],id:'variant',claim:'other'});
 q.stages.early.evidenceIds.push('duplicate','variant');
 const row=reviewEventProcess(q,opt).priorTiming.domains.find(d=>d.id==='R04');
 assert.equal(row.withheld,2);
 assert.equal(row.firstAvailable,null);
 assert.equal(row.firstContrary.id,'counter');
 assert.equal(row.publicationLagDays,null);
});
