import test from 'node:test';import assert from 'node:assert/strict';
import {emptyNotebook,reviewNotebook,appendNotebook,compareNotebookVersions,attachNotebookProcess,reviewNotebookFollowup,attachNotebookFollowup,reviewNotebookLineage,reviewNotebookContribution,classifyObservedPath,classifyEventFollowup,FOLLOWUP_PATH_RULE_V1,notebookExistingEvent,describeFollowupExtension,summarizeNotebookClaimTypes,NOTEBOOK_CLAIM_TYPES,notebookEventReviewItems,notebookLinkedProcessReview,notebookOpposedPriorClaims,notebookOppositePriorOutcomes,notebookLinkedPriorEvents,notebookLinkedLaterEvents,notebookRelatedPriorEvents,notebookComparePriorRecord,notebookPriorRecall,notebookSearchPriorArchive,buildNotebookHistoricalArchive,reviewNotebookHistoricalArchive,NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT,notebookEventDates,notebookResearchPeriods,notebookEventResearchNumber,notebookAuthorNotes,NOTEBOOK_NOTE_KINDS,NOTEBOOK_REFERENCE_TYPES,notebookEventTimeline,notebookMeetingBrief,notebookMeetingText,notebookReferenceRecall,notebookDeclaredDomainIndex,filterNotebookEventDomains} from '../src/analysis/phase2-event-notebook.mjs';
import {createNotebookAttachment,readNotebookAttachment,NOTEBOOK_ATTACHMENT_MAX} from '../src/analysis/phase2-event-attachment.mjs';
import {discoverMoves,monthlyFiveMA} from '../src/analysis/phase2-event-discovery.mjs';
import {readEventProcessHistory,exportEventProcessHistory,PROCESS_HISTORY_FORMAT} from '../src/analysis/phase2-event-process.mjs';
import {eventContributionFixture} from './fixtures/event-contribution-local.mjs';
const opts={consent:true,asOf:'2024-05-01T00:00:00Z'};
const ev=(id,stance='supports')=>({id,domainId:'R04',sourceUrl:'https://example.org/'+id,sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic '+id,stance});
const entry=(researchId,version,action,extra={})=>({researchId,version,action,recordedAt:'2024-04-01T00:00:00Z',event:null,title:null,reason:'synthetic reason',evidence:[],relatedId:null,...extra});
const create=(id,date)=>entry(id,1,'create',{event:{id:'event-'+id,ticker:'NDX',date},title:'synthetic '+id,evidence:[ev('initial')]});
const base=()=>[create('old','2020-03-01'),entry('old',2,'complete'),create('recent','2024-03-01')].reduce((p,e)=>appendNotebook(p,e,opts),emptyNotebook());
test('complete and reopen with counterevidence, bilateral link, previous packet preserved',()=>{const p=base(),before=JSON.stringify(p),next=appendNotebook(p,entry('old',3,'reopen',{evidence:[ev('counter','contradicts')],relatedId:'recent'}),opts);assert.equal(JSON.stringify(p),before);const r=reviewNotebook(next,opts);const [a,b]=r.records;assert.equal(a.status,'active');assert.equal(a.versions[1].status,'completed');assert.deepEqual(a.relatedIds,['recent']);assert.deepEqual(b.relatedIds,['old']);assert.equal(a.evidence.length,2);assert.equal(a.evidence[1].stance,'contradicts');const d=compareNotebookVersions(a,2,3);assert.equal(d.fromStatus,'completed');assert.equal(d.toStatus,'active');assert.equal(d.addedEvidence[0].id,'counter');assert.deepEqual(d.addedRelatedIds,['recent']);assert.equal(r.immutableArchive,false);assert.equal(r.sharedPublished,false);assert.equal(r.modelEligible,false);});
test('reject overwriting, invalid transitions, duplicates and future evidence',()=>{const p=base();for(const e of [entry('old',3,'append',{evidence:[ev('new')]}),entry('old',3,'reopen'),entry('old',3,'reopen',{evidence:[ev('initial')]}),entry('old',3,'reopen',{evidence:[{...ev('initial'),id:'different'}]}),entry('old',4,'reopen',{evidence:[ev('new')]}),entry('old',3,'reopen',{evidence:[{...ev('new'),publishedAt:'2024-06-01T00:00:00Z'}]}),entry('old',3,'reopen',{evidence:[ev('new')],relatedId:'missing'}),entry('old',3,'reopen',{evidence:[ev('new')],title:'overwrite'})])assert.throws(()=>appendNotebook(p,e,opts));assert.throws(()=>appendNotebook(p,entry('recent',2,'reopen',{evidence:[ev('new')]}),opts));assert.throws(()=>reviewNotebook(p,{...opts,consent:false}));assert.throws(()=>appendNotebook(emptyNotebook(),entry('a',1,'create',{title:'no evidence',event:{id:'ev',ticker:'NDX',date:'2020-01-01'},relatedId:'x'}),opts));});
test('links are navigable both ways but only the initiating record receives an action; duplicate reciprocal link rejected',()=>{const p=appendNotebook(base(),entry('recent',2,'append',{relatedId:'old'}),opts);const r=reviewNotebook(p,opts);assert.equal(r.records[0].versions.length,2);assert.deepEqual(r.records[0].relatedIds,['recent']);assert.throws(()=>appendNotebook(p,entry('old',3,'reopen',{relatedId:'recent',evidence:[ev('new')]}),opts));assert.throws(()=>compareNotebookVersions(r.records[0],2,1));});

test('attach selected process snapshot only to active same-event notebook and retain source on replay',()=>{
 const p=base(),event=reviewNotebook(p,opts).records.find(r=>r.id==='recent').event;
 const evidence={...ev('source'),indicatorId:null,observedDate:'2023-12-31'};
 const packet={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[evidence],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 packet.stages.early={status:'hypothesis',note:'synthetic',evidenceIds:['source']};
 const ref={version:1,asOf:'2024-04-01T00:00:00Z',packet},arg={researchId:'recent',event,processRef:ref,recordedAt:'2024-04-02T00:00:00Z'};
 const next=attachNotebookProcess(p,arg,opts),r=reviewNotebook(JSON.parse(JSON.stringify(next)),opts).records.find(x=>x.id==='recent');assert.deepEqual(r.versions[1].processRef,ref);assert.equal(r.status,'active');assert.equal(r.evidence.length,1);assert.equal(p.entries.length,3);assert.equal(reviewNotebook(next,opts).modelEligible,false);
 const newer=structuredClone(ref);newer.version=2;newer.asOf='2024-04-03T00:00:00Z';newer.packet.evidence.push({...evidence,id:'counter',stance:'contradicts'});newer.packet.stages.early.evidenceIds.push('counter');
 const final=attachNotebookProcess(next,{...arg,processRef:newer,recordedAt:'2024-04-04T00:00:00Z'},opts);assert.equal(final.entries.at(-1).processRef.packet.evidence.length,2);
 assert.throws(()=>attachNotebookProcess(next,{...arg,processRef:{...ref,asOf:'2024-04-03T00:00:00Z'},recordedAt:'2024-04-04T00:00:00Z'},opts));
 assert.throws(()=>attachNotebookProcess(p,{...arg,event:{...event,date:'2020-01-01'}},opts));assert.throws(()=>attachNotebookProcess(p,{...arg,researchId:'old'},opts));assert.throws(()=>attachNotebookProcess(p,arg,{...opts,consent:false}));const bad=structuredClone(final);bad.entries.at(-1).processRef.packet.evidence[0].claim='tampered';assert.throws(()=>reviewNotebook(bad,opts));
});

test('notebook follow-up stores original closes against a specific linked research version, and rejects changed prefixes',()=>{
 const p=base(),event=reviewNotebook(p,opts).records.find(r=>r.id==='recent').event;
 const ep={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 ep.evidence=[{...ev('source','contradicts'),indicatorId:null,observedDate:'2023-12-31'}];
 ep.stages.early={status:'hypothesis',note:'declared premise',evidenceIds:['source']};
 const q=attachNotebookProcess(p,{researchId:'recent',event,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet:ep},recordedAt:'2024-04-02T00:00:00Z'},opts);
 const ref={processNotebookVersion:2,through:'2024-03-03',source:'synthetic close fixture',rows:[{date:'2024-03-01',close:100},{date:'2024-03-02',close:90},{date:'2024-03-03',close:95}]},arg={researchId:'recent',event,followRef:ref,recordedAt:'2024-04-03T00:00:00Z'};
 const n=attachNotebookFollowup(q,arg,opts),r=reviewNotebook(JSON.parse(JSON.stringify(n)),opts).records.find(x=>x.id==='recent');assert.deepEqual(r.versions[2].followRef,ref);const f=reviewNotebookFollowup(r,ref,opts);assert.ok(Math.abs(f.outcomes[0].returnPct+10)<1e-9);assert.equal(f.outcomes[1].status,'not-observed');assert.equal(f.outcomes[1].path,null);assert.equal(f.outcomes[0].path.pathType,'down-side-only');assert.equal(f.forecastEvaluationStatus,'not-a-frozen-forecast');assert.equal(f.forecastAccuracy,null);assert.equal(f.modelEligible,false);
 assert.throws(()=>attachNotebookFollowup(n,arg,opts));
 const extra={...ref,through:'2024-03-04',rows:[...ref.rows,{date:'2024-03-04',close:101}]};
 const m=attachNotebookFollowup(n,{...arg,followRef:extra,recordedAt:'2024-04-04T00:00:00Z'},opts);assert.equal(m.entries.at(-1).followRef.rows.length,4);
 const archive=reviewNotebookLineage(JSON.parse(JSON.stringify(m)),{...opts,researchId:'recent'}).rows[0].evidenceReview;
 assert.deepEqual(archive.firstOutcomes.map(x=>[x.sessions,x.notebookVersion,x.recordedBeforeOutcomeDay]),[[1,3,false],[3,4,false]]);
 assert.equal(archive.hypotheses[0].claim,'declared premise');
 assert.equal(archive.hypotheses[0].evidence[0].stance,'contradicts');
 assert.equal(archive.modelEligible,false);assert.equal(archive.verified,false);
 for(const bad of [{...extra,rows:[{...extra.rows[0],close:101},...extra.rows.slice(1)]},{...extra,source:'different source'},{...extra,processNotebookVersion:1},{...extra,rows:[extra.rows[0],{date:'2024-03-20',close:99}],through:'2024-03-20'}])assert.throws(()=>attachNotebookFollowup(n,{...arg,followRef:bad,recordedAt:'2024-04-04T00:00:00Z'},opts));
});

test('fixed descriptive path rule separates end direction from earlier rebound and lower-low sequence',()=>{
 const a=classifyObservedPath([100,97,90,94,89,105]);assert.equal(a.direction,'up');assert.equal(a.pathType,'lower-low-after-rebound');assert.equal(a.declineIndex,1);assert.equal(a.reboundIndex,3);assert.equal(a.lowerLowIndex,4);assert.equal(a.empiricallyValidated,false);assert.equal(a.forecastEligible,false);
 assert.equal(classifyObservedPath([100,102,103]).pathType,'up-side-only');
 assert.equal(classifyObservedPath([100,99,97]).pathType,'down-side-only');
 assert.equal(classifyObservedPath([100,99,101]).pathType,'within-band');
 assert.equal(classifyObservedPath([100,90,95,92]).pathType,'rebound-retreat');
 assert.equal(classifyObservedPath([100,90,95]).pathType,'rebound-observed');
 assert.equal(classifyObservedPath([100,103,99]).pathType,'mixed');
 assert.equal(FOLLOWUP_PATH_RULE_V1.thresholdPct,3);
 for(const x of [[],[100],[100,0],[100,NaN],[1e-300,1e300]])assert.throws(()=>classifyObservedPath(x));
});

test('lineage keeps earlier follow-up with its exact process version after a new research revision',()=>{
 const p=base(),event=reviewNotebook(p,opts).records.find(r=>r.id==='recent').event;
 const ep={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 const a=attachNotebookProcess(p,{researchId:'recent',event,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet:ep},recordedAt:'2024-04-02T00:00:00Z'},opts);
 const ref={processNotebookVersion:2,through:'2024-03-02',source:'synthetic fixture',rows:[{date:'2024-03-01',close:100},{date:'2024-03-02',close:90}]};
 const b=attachNotebookFollowup(a,{researchId:'recent',event,followRef:ref,recordedAt:'2024-04-03T00:00:00Z'},opts);
 const revised=structuredClone(ep);revised.caseType='gradual-hypothesis';
 const c=attachNotebookProcess(b,{researchId:'recent',event,processRef:{version:2,asOf:'2024-04-04T00:00:00Z',packet:revised},recordedAt:'2024-04-05T00:00:00Z'},opts);
 const o=reviewNotebookLineage(JSON.parse(JSON.stringify(c)),{...opts,researchId:'recent'});
 assert.equal(o.processCount,2);assert.equal(o.followupCount,1);assert.equal(o.processWithObservedOutcome,1);
 assert.equal(o.rows[0].notebookVersion,2);assert.equal(o.rows[0].latestFollowup.notebookVersion,3);assert.equal(o.rows[0].latestLinked,false);
 assert.equal(o.rows[1].notebookVersion,4);assert.equal(o.rows[1].previousLinkedNotebookVersion,2);assert.equal(o.rows[1].latestFollowup,null);assert.deepEqual(o.rows[1].evidenceReview.firstOutcomes,[]);
 assert.equal(o.rows[1].reviewCandidate.status,'research-review-candidate');assert.equal(o.actualEvaluatedWindows,0);assert.equal(o.modelEligible,false);
 assert.throws(()=>reviewNotebookLineage(c,{...opts,researchId:'missing'}));assert.throws(()=>reviewNotebookLineage(c,{...opts,researchId:'recent',consent:false}));
});

test('synthetic integrated event discovery, process restore, notebook revision and frozen evaluation lineage',()=>{
 const [initial,bundle]=eventContributionFixture(),o={consent:true,asOf:'2024-02-01T00:00:00Z'};
 const observed=[{date:'2023-12-29',close:110},...initial.entries[2].followRef.rows];
 const discovery=discoverMoves(observed,{ticker:'NDX',from:'2024-01-02',to:'2024-01-02',asOf:'2024-01-02',windows:[1],thresholds:[5],direction:'down'});
 assert.equal(discovery.events.length,1);const found=discovery.events[0],event={id:found.id,ticker:found.ticker,date:found.date};
 assert.equal(found.follow[0].status,'not-observed');assert.equal(found.modelEligible,false);
 initial.entries[0].event=event;initial.entries[1].processRef.packet.eventId=event.id;bundle.links[0].eventId=event.id;
 const original=JSON.stringify(initial),first=initial.entries[1].processRef;
 const originalResult=reviewNotebookContribution(initial,bundle,o);assert.equal(originalResult.linkedCount,1);assert.equal(originalResult.actualEvaluatedWindows,0);
 const revised=structuredClone(first.packet);revised.evidence.push({...revised.evidence[0],id:'later-counter',sourceVersion:'v2',stance:'contradicts',claim:'synthetic later counterevidence',publishedAt:'2024-01-14T10:00:00Z',availableAt:'2024-01-14T11:00:00Z'});
 revised.stages.early={status:'hypothesis',note:'synthetic revised hypothesis',evidenceIds:['later-counter']};
 const backup={format:PROCESS_HISTORY_FORMAT,event,versions:[{version:1,asOf:first.asOf,packet:first.packet},{version:2,asOf:'2024-01-14T12:00:00Z',packet:revised}]};
 const restored=readEventProcessHistory(backup,{...o,event});
 assert.equal(restored.history[1].diff.reviewCandidate.status,'research-review-candidate');assert.equal(restored.history[1].diff.added[0].declaredPreEvent,false);assert.equal(restored.authenticatedHistory,false);
 assert.deepEqual(exportEventProcessHistory(restored.history,{...o,event}),backup);
 const next=attachNotebookProcess(initial,{researchId:'a',event,processRef:backup.versions[1],recordedAt:'2024-01-14T13:00:00Z'},o);
 assert.equal(JSON.stringify(initial),original);
 let lineage=reviewNotebookLineage(next,{...o,researchId:'a'});
 assert.equal(lineage.rows[0].latestFollowup.notebookVersion,3);assert.equal(lineage.rows[1].latestFollowup,null);
 const laterFollow={...initial.entries[2].followRef,processNotebookVersion:4};
 const final=attachNotebookFollowup(next,{researchId:'a',event,followRef:laterFollow,recordedAt:'2024-01-15T00:00:00Z'},o);
 const replay=JSON.parse(JSON.stringify(final));lineage=reviewNotebookLineage(replay,{...o,researchId:'a'});
 assert.equal(lineage.rows[0].latestFollowup.notebookVersion,3);assert.equal(lineage.rows[1].latestFollowup.notebookVersion,5);assert.equal(lineage.actualEvaluatedWindows,0);assert.equal(lineage.modelEligible,false);
 assert.deepEqual(reviewNotebookContribution(replay,bundle,o),originalResult);
 const relink=structuredClone(bundle);relink.links[0].processNotebookVersion=4;relink.links[0].followNotebookVersion=5;
 const blocked=reviewNotebookContribution(replay,relink,o);assert.equal(blocked.audit[0].status,'retrospective-process');assert.equal(blocked.comparison,null);assert.equal(blocked.modelPromotionAllowed,false);assert.equal(blocked.alertEligible,false);
 const tampered=structuredClone(backup);tampered.versions[1].packet.evidence[0].claim='tampered';assert.throws(()=>readEventProcessHistory(tampered,{...o,event}));
 assert.throws(()=>reviewNotebookLineage(replay,{...o,researchId:'a',consent:false}));
});

import {followEvent} from '../src/analysis/phase2-event-discovery.mjs';
test('607 detail classification reuses exact notebook path rule, never labels missing or mismatched outcome',()=>{
 const g=[100,90,95,94,89,100,104].map((close,i)=>({date:'2024-01-0'+(i+1),close})),f=followEvent(g,0),o=f.find(x=>x.sessions===5);
 assert.deepEqual(classifyEventFollowup(g,0,o),classifyObservedPath(g.slice(0,6).map(r=>r.close)));
 assert.equal(classifyEventFollowup(g,0,o).pathType,'lower-low-after-rebound');assert.equal(classifyEventFollowup(g,0,f.find(x=>x.sessions===60)),null);
 assert.equal(classifyEventFollowup(g,0,{...o,date:'2024-01-07'}),null);assert.equal(classifyEventFollowup(g,0,{...o,returnPct:o.returnPct+1}),null);assert.equal(classifyEventFollowup(g,0,{...o,maxDrawdownPct:o.maxDrawdownPct-1}),null);assert.equal(classifyEventFollowup(g,0,{...o,status:'not-observed'}),null);assert.equal(classifyEventFollowup(g,0,{...o,sessions:undefined,months:1}),null);
 const gap=g.map((r,i)=>i>=3?{...r,date:'2024-02-0'+(i+1)}:r);assert.equal(classifyEventFollowup(gap,0,followEvent(gap,0).find(x=>x.sessions===5)),null);
});

test('615 existing exact notebook event is distinguished from same-date different candidate and older preserved record',()=>{const p=base(),before=JSON.stringify(p),v=reviewNotebook(p,opts);assert.deepEqual(notebookExistingEvent(v.records,{id:'event-recent',ticker:'NDX',date:'2024-03-01'}).exact.map(x=>x.id),['recent']);const near=notebookExistingEvent(v.records,{id:'different-candidate',ticker:'NDX',date:'2024-03-01'});assert.equal(near.exact.length,0);assert.equal(near.nearby[0].id,'recent');assert.equal(notebookExistingEvent(v.records,{id:'event-old',ticker:'NDX',date:'2020-03-01'}).exact[0].status,'completed');assert.equal(notebookExistingEvent(v.records,{id:'event-recent',ticker:'SPX',date:'2024-03-01'}).exact.length,0);assert.deepEqual(notebookExistingEvent(v.records,null),{exact:[],nearby:[]});assert.throws(()=>appendNotebook(p,create('duplicate','2024-03-01')&&{...create('duplicate','2024-03-01'),event:{id:'event-recent',ticker:'NDX',date:'2024-03-01'}},opts));assert.equal(JSON.stringify(p),before);});

test('618 follow-up preview distinguishes same data, true extension and changed source or prefix for the exact version',()=>{const p=base(),event=reviewNotebook(p,opts).records.find(r=>r.id==='recent').event;const ep={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};const a=attachNotebookProcess(p,{researchId:'recent',event,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet:ep},recordedAt:'2024-04-02T00:00:00Z'},opts);const ref={processNotebookVersion:2,through:'2024-03-02',source:'synthetic fixture',rows:[{date:'2024-03-01',close:100},{date:'2024-03-02',close:90}]};const record=q=>reviewNotebook(q,opts).records.find(r=>r.id==='recent');assert.equal(describeFollowupExtension(record(a),ref).status,'new');const b=attachNotebookFollowup(a,{researchId:'recent',event,followRef:ref,recordedAt:'2024-04-03T00:00:00Z'},opts),before=JSON.stringify(b),r=record(b);assert.equal(describeFollowupExtension(r,{...ref,through:'2024-03-03'}).status,'unchanged');const next={...ref,through:'2024-03-03',rows:[...ref.rows,{date:'2024-03-03',close:95}]};assert.deepEqual(describeFollowupExtension(r,next),{previousNotebookVersion:3,previousCount:1,currentCount:2,newObservations:1,status:'extension'});for(const f of [{...next,source:'other'},{...next,rows:[{...next.rows[0],close:101},...next.rows.slice(1)]},{...next,through:'2024-03-01'}])assert.equal(describeFollowupExtension(r,f).status,'conflict');assert.equal(describeFollowupExtension(r,{...next,processNotebookVersion:4}).status,'new');const c=attachNotebookFollowup(b,{researchId:'recent',event,followRef:next,recordedAt:'2024-04-04T00:00:00Z'},opts);assert.equal(record(c).versions.length,4);assert.equal(JSON.stringify(b),before);});

test('683 event claim types are distinct declarations; legacy evidence stays unclassified and unchanged',()=>{
 const original=base(),before=JSON.stringify(original),evidence=NOTEBOOK_CLAIM_TYPES.map((claimType,i)=>({...ev('type-'+i),claimType}));
 const next=appendNotebook(original,entry('recent',2,'append',{evidence}),opts);assert.equal(JSON.stringify(original),before);
 const r=reviewNotebook(next,opts).records.find(r=>r.id==='recent');assert.equal(r.evidence[0].claimType,undefined);
 assert.deepEqual(summarizeNotebookClaimTypes(r),{counts:{'fact-claim':1,opinion:1,hypothesis:1,'verification-result':1,unclassified:1},verifiedFacts:0,verifiedResults:0,sourceVerified:false});
 const diff=compareNotebookVersions(r,1,2);assert.deepEqual(diff.addedEvidence,evidence);assert.deepEqual(diff.addedClaimTypes.counts,{'fact-claim':1,opinion:1,hypothesis:1,'verification-result':1,unclassified:0});assert.equal(diff.addedClaimTypes.verifiedResults,0);
 const other=reviewNotebook(next,opts).records.find(r=>r.id==='old');assert.equal(summarizeNotebookClaimTypes(other).counts.unclassified,1);
 for(const claimType of ['verified','unclassified',null,''])assert.throws(()=>appendNotebook(next,entry('recent',3,'append',{evidence:[{...ev('bad'),claimType}]}),opts),/근거 형식/);
 assert.throws(()=>appendNotebook(next,entry('recent',3,'append',{evidence:[{...evidence[0],claimType:'opinion'}]}),opts),/중복/);
 assert.throws(()=>appendNotebook(next,entry('recent',3,'append',{evidence:[{...evidence[0],id:'different',claimType:'opinion'}]}),opts),/중복/);
});

test('685 notebook version comparison classifies only added evidence, not old or unrelated claims',()=>{
 const old=base(),p=appendNotebook(old,entry('recent',2,'append',{evidence:[{...ev('one'),claimType:'opinion'}]}),opts),q=appendNotebook(p,entry('recent',3,'append',{evidence:[{...ev('two','contradicts'),claimType:'hypothesis'},ev('legacy')]}),opts);
 const r=reviewNotebook(q,opts).records.find(v=>v.id==='recent'),d=compareNotebookVersions(r,2,3);
 assert.deepEqual(d.addedClaimTypes.counts,{'fact-claim':0,opinion:0,hypothesis:1,'verification-result':0,unclassified:1});
 assert.equal(d.addedClaimTypes.verifiedFacts,0);assert.equal(d.addedClaimTypes.sourceVerified,false);assert.deepEqual(d.addedEvidence.map(e=>e.id),['two','legacy']);
});

test('686 local review selects exact event hypotheses and counterevidence, with intersection and original version timing',()=>{
 const a=create('a','2024-03-01'),near=create('near','2024-03-01'),other={...create('other','2024-03-01'),event:{...a.event,ticker:'SPX'}};
 a.evidence=[{...ev('hypothesis'),claimType:'hypothesis',availableAt:'2024-02-01T00:00:00Z'},{...ev('both','contradicts'),claimType:'hypothesis',availableAt:'2024-03-01T00:00:00Z'},ev('counter','contradicts'),{...ev('irrelevant'),claimType:'opinion'}];
 near.evidence=[{...ev('near-hypothesis'),claimType:'hypothesis'}];other.evidence=[ev('other-counter','contradicts')];
 const packet=[a,near,other,entry('a',2,'append',{evidence:[ev('later','contradicts')]}),entry('a',3,'complete')].reduce((p,e)=>appendNotebook(p,e,opts),emptyNotebook()),before=JSON.stringify(packet);
 const view=reviewNotebook(packet,opts),r=notebookEventReviewItems(view.records,a.event,{consent:true});
 assert.equal(r.status,'matched');assert.equal(r.recordStatus,'completed');assert.deepEqual(r.counts,{hypotheses:2,counterEvidence:3,both:1,unique:4});
 assert.deepEqual(r.items.map(x=>[x.evidenceId,x.notebookVersion,x.timing,x.claimType]),[['hypothesis',1,'declared-before-event','hypothesis'],['both',1,'declared-event-or-later','hypothesis'],['counter',1,'unknown','unclassified'],['later',2,'unknown','unclassified']]);
 assert.ok(r.items.every(x=>x.researchId==='a'&&x.recordStatus==='completed'));assert.equal(r.sourceVerified,false);assert.equal(r.modelEligible,false);
 assert.equal(notebookEventReviewItems(view.records,a.event).status,'unconnected');assert.equal(notebookEventReviewItems(view.records,a.event).items.length,0);
 assert.equal(notebookEventReviewItems(view.records,null,{consent:true}).status,'event-not-selected');
 assert.equal(notebookEventReviewItems(view.records,{...a.event,id:'different'},{consent:true}).status,'no-exact-record');
 assert.equal(notebookEventReviewItems(view.records,{...a.event,date:'2024-03-02'},{consent:true}).status,'no-exact-record');
 assert.deepEqual(notebookEventReviewItems(view.records,other.event,{consent:true}).items.map(x=>x.evidenceId),['other-counter']);
 assert.throws(()=>notebookEventReviewItems(view.records,{...a.event,date:'1999-01-01'},{consent:true}));
 assert.equal(JSON.stringify(packet),before);
});
test('686 exact record with no review items remains distinct from no record, no consent or no selection',()=>{
 const p=base(),r=reviewNotebook(p,opts).records;const a=notebookEventReviewItems(r,r[0].event,{consent:true});assert.equal(a.status,'no-review-items');assert.equal(a.counts.unique,0);assert.equal(a.recordStatus,'completed');
});

test('688 latest attached exact process snapshot shows stage hypotheses and unique contrary evidence without losing earlier records',()=>{
 const old=base(),ev0=reviewNotebook(old,opts).records.find(r=>r.id==='recent').event;
 const names=['structure','early','compound','trigger','spread','recovery'];
 const pe=id=>({id,domainId:'R04',indicatorId:null,observedDate:'2024-02-01',publishedAt:'2024-02-01T12:00:00Z',availableAt:null,sourceUrl:'https://example.org/'+id,sourceVersion:'v1',claim:'synthetic '+id,stance:'contradicts'});
 const first={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:ev0.id,ticker:ev0.ticker,eventDate:ev0.date,caseType:'gradual-hypothesis',evidence:[pe('counter1')],stages:Object.fromEntries(names.map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 first.stages.structure={status:'hypothesis',note:'old note',evidenceIds:['counter1']};
 const second=structuredClone(first);second.stages.structure.note='revised note';second.stages.early={status:'hypothesis',note:'early note',evidenceIds:['counter1']};second.evidence.push(pe('unlinked2'));
 const a=attachNotebookProcess(old,{researchId:'recent',event:ev0,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet:first},recordedAt:'2024-04-02T00:00:00Z'},opts);
 const before=JSON.stringify(a),p=attachNotebookProcess(a,{researchId:'recent',event:ev0,processRef:{version:2,asOf:'2024-04-03T00:00:00Z',packet:second},recordedAt:'2024-04-04T00:00:00Z'},opts);
 const view=reviewNotebook(p,opts),q=notebookLinkedProcessReview(view.records,ev0,{consent:true});
 assert.equal(q.status,'matched');assert.equal(q.processVersion,2);assert.equal(q.notebookVersion,3);
 assert.deepEqual(q.stageHypotheses.map(s=>[s.id,s.note]),[['structure','revised note'],['early','early note']]);
 assert.deepEqual(q.counterEvidence.map(e=>[e.id,e.stageIds]),[['counter1',['structure','early']],['unlinked2',[]]]);
 assert.equal(q.sourceVerified,false);assert.equal(q.modelEligible,false);
 assert.equal(notebookEventReviewItems(view.records,ev0,{consent:true}).counts.unique,0);
 assert.equal(notebookLinkedProcessReview(view.records,ev0).counterEvidence.length,0);
 assert.equal(notebookLinkedProcessReview(view.records,{...ev0,id:'nearby'},{consent:true}).status,'no-exact-record');
 assert.equal(notebookLinkedProcessReview(view.records,view.records.find(r=>r.id==='old').event,{consent:true}).status,'no-linked-process');
 assert.equal(JSON.stringify(a),before);assert.equal(view.records.find(r=>r.id==='recent').versions[1].processRef.packet.stages.structure.note,'old note');
});

test('689 notebook research boundary is inclusive on 2000-01-01 and rejects earlier anchors without mutating any packet',()=>{
 const first=create('boundary','2000-01-01'),before=create('too-old','1999-12-31');
 const p=appendNotebook(emptyNotebook(),first,opts),original=JSON.stringify(p),r=reviewNotebook(p,opts);
 assert.equal(notebookExistingEvent(r.records,first.event).exact[0].id,'boundary');
 assert.throws(()=>notebookExistingEvent(r.records,before.event),/2000/);
 assert.throws(()=>notebookEventReviewItems(r.records,before.event,{consent:true}),/2000/);
 assert.throws(()=>notebookLinkedProcessReview(r.records,before.event,{consent:true}),/2000/);
 assert.throws(()=>appendNotebook(p,before,opts),/2000/);
 const imported={format:p.format,entries:[first,before]},serialized=JSON.stringify(imported);
 assert.throws(()=>reviewNotebook(imported,opts),/2000/);assert.equal(JSON.stringify(imported),serialized);assert.equal(JSON.stringify(p),original);
});

test('699 local prior exact claim opposition: strict event date/index/domain/text, no inference or consent leak',()=>{
 const claim='synthetic shared claim',ev1=(id,stance,extra={})=>({...ev(id,stance),claim,...extra});
 const c=(id,date,ticker,evidence)=>entry(id,1,'create',{event:{id:'event-'+id,ticker,date},title:'synthetic '+id,evidence});
 const entries=[c('selected','2024-03-01','NDX',[ev1('s','supports'),ev1('s2','supports')]),c('past','2020-03-01','NDX',[ev1('opposed','contradicts',{claimType:'verification-result'}),ev1('same','supports'),ev1('context','context'),ev1('different-text','contradicts',{claim:'different'}),ev1('different-domain','contradicts',{domainId:'R05'})]),c('same-day','2024-03-01','NDX',[ev1('same-day','contradicts')]),c('future','2024-03-02','NDX',[ev1('future','contradicts')]),c('other','2020-03-01','SPX',[ev1('other','contradicts')])];
 const p=entries.reduce((p,e)=>appendNotebook(p,e,opts),emptyNotebook()),records=reviewNotebook(p,opts).records,selected=records[0].event,before=JSON.stringify(records);
 const q=notebookOpposedPriorClaims(records,selected,{consent:true});assert.equal(q.status,'matched');assert.equal(q.matchedResearchCount,1);assert.equal(q.items.length,1);assert.equal(q.items[0].evidenceId,'opposed');assert.equal(q.items[0].claimType,'verification-result');assert.deepEqual(q.items[0].matchedSelectedEvidence.map(x=>x.evidenceId),['s','s2']);assert.equal(q.sourceVerified,false);assert.equal(q.modelEligible,false);assert.equal(q.independentSourcesVerified,false);assert.equal(JSON.stringify(records),before);
 assert.equal(notebookOpposedPriorClaims(records,selected).items.length,0);assert.equal(notebookOpposedPriorClaims(records,{...selected,id:'unmatched'},{consent:true}).status,'no-exact-record');assert.equal(notebookOpposedPriorClaims(records,records[1].event,{consent:true}).status,'no-opposed-claims');
});

test('700 direct prior event retrieval preserves date range, link direction and exact follow-up version',()=>{
 const old={id:'MANUAL-NDX-2020-02-28-2020-03-01-2020-03-05',ticker:'NDX',date:'2020-03-01'},recent={id:'event-recent',ticker:'NDX',date:'2024-03-01'};
 const p=[entry('old',1,'create',{event:old,title:'synthetic prior',evidence:[ev('initial')]}),create('recent',recent.date),entry('other',1,'create',{event:{id:'x',ticker:'SPX',date:'2020-03-02'},title:'synthetic cross index'}),create('same','2024-03-01'),create('future','2024-03-02'),create('indirect','2020-02-01')].reduce((p,e)=>appendNotebook(p,e,opts),emptyNotebook());
 const ep={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:old.id,ticker:old.ticker,eventDate:old.date,caseType:'unknown',evidence:[],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 let n=attachNotebookProcess(p,{researchId:'old',event:old,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet:ep},recordedAt:'2024-04-01T00:00:00Z'},opts);
 n=attachNotebookFollowup(n,{researchId:'old',event:old,followRef:{processNotebookVersion:2,through:'2020-03-04',source:'synthetic',rows:[{date:'2020-03-01',close:100},{date:'2020-03-02',close:90}]},recordedAt:'2024-04-01T00:00:00Z'},opts);
 const revised={...ep,caseType:'gradual-hypothesis'};n=attachNotebookProcess(n,{researchId:'old',event:old,processRef:{version:2,asOf:'2024-04-02T00:00:00Z',packet:revised},recordedAt:'2024-04-02T00:00:00Z'},opts);
 for(const [id,v,target] of [['recent',2,'old'],['other',2,'recent'],['recent',3,'same'],['recent',4,'future'],['old',5,'indirect']])n=appendNotebook(n,entry(id,v,'append',{relatedId:target,recordedAt:'2024-04-02T00:00:00Z'}),opts);
 const rows=reviewNotebook(n,opts).records,before=JSON.stringify(rows),q=notebookLinkedPriorEvents(rows,recent,{consent:true});
 assert.equal(q.status,'matched');assert.deepEqual(q.items.map(x=>x.researchId),['other','old']);assert.equal(q.items[0].sameTicker,false);assert.deepEqual(q.items[0].link,{researchId:'other',version:2,recordedAt:'2024-04-02T00:00:00Z'});assert.equal(q.items[0].manualPeriod,null);
 const y=q.items[1];assert.deepEqual(y.manualPeriod,{from:'2020-02-28',date:'2020-03-01',to:'2020-03-05'});assert.deepEqual(y.observations.map(x=>[x.processNotebookVersion,x.follow?.notebookVersion??null]),[[2,3],[4,null]]);assert.equal(y.observations[0].follow.lastObservation,'2020-03-02');assert.equal(y.observations[0].follow.through,'2020-03-04');assert.equal(y.observations[0].follow.rows,undefined);assert.equal(JSON.stringify(rows),before);assert.equal(q.modelEligible,false);assert.equal(q.sourceVerified,false);
 assert.equal(notebookLinkedPriorEvents(rows,recent).items.length,0);assert.equal(notebookLinkedPriorEvents(rows,{...recent,id:'unmatched'},{consent:true}).status,'no-exact-record');
});

test('710 distinct declared market/economic/official release dates, no inference or rewriting',()=>{
 const p=base(),before=JSON.stringify(p),dated={...ev('official'),claimType:'fact-claim',economicTurningDate:'2023-12-01',officialRelease:true},notOfficial={...ev('date-only'),economicTurningDate:'2023-12-15'},officialOnly={...ev('release-only'),officialRelease:true},legacy=ev('legacy-new');
 const q=appendNotebook(p,entry('recent',2,'append',{evidence:[dated,notOfficial,officialOnly,legacy]}),opts),record=reviewNotebook(q,opts).records.find(x=>x.id==='recent'),dates=notebookEventDates(record);
 assert.equal(JSON.stringify(p),before);assert.equal(dates.marketEventDate,'2024-03-01');assert.deepEqual(dates.items.map(x=>[x.evidenceId,x.economicTurningDate,x.declaredOfficialReleaseAt,x.availableAt]),[['official','2023-12-01','2024-01-01T00:00:00Z',null],['date-only','2023-12-15',null,null],['release-only',null,'2024-01-01T00:00:00Z',null]]);assert.equal(dates.economicTurningVerified,false);assert.equal(dates.officialReleaseVerified,false);assert.equal(dates.modelEligible,false);
 assert.equal(notebookEventDates(reviewNotebook(p,opts).records.find(x=>x.id==='recent')).items.length,0);
 assert.deepEqual(notebookEventDates(reviewNotebook(JSON.parse(JSON.stringify(q)),opts).records.find(x=>x.id==='recent')),dates);assert.deepEqual(compareNotebookVersions(record,1,2).addedEvidence,[dated,notOfficial,officialOnly,legacy]);
 for(const extra of [{economicTurningDate:'1999-12-31'},{economicTurningDate:'2024-01-02'},{economicTurningDate:'2023-02-30'},{economicTurningDate:null},{officialRelease:false},{officialRelease:'true'},{inventedDate:'2023-12-01'}])assert.throws(()=>appendNotebook(p,entry('recent',2,'append',{evidence:[{...ev('bad'),...extra}]}),opts));
 assert.throws(()=>appendNotebook(q,entry('recent',3,'append',{evidence:[{...dated,id:'duplicate',economicTurningDate:'2023-12-02'}]}),opts),/중복/);
});

test('713 automatically suggests strictly earlier same-index shared declared domains without recording links',()=>{
 const c=(id,date,ticker,evidence)=>entry(id,1,'create',{event:{id:'event-'+id,ticker,date},title:'synthetic '+id,evidence});
 const rows=[c('current','2024-03-01','NDX',[ev('a'),{...ev('b'),domainId:'R05'}]),c('past','2020-03-01','NDX',[ev('c'),{...ev('d'),domainId:'R05'}]),c('older','2000-01-01','NDX',[ev('e')]),c('other','2020-03-02','SPX',[ev('f')]),c('different','2020-03-03','NDX',[{...ev('g'),domainId:'R06'}]),c('linked','2020-03-04','NDX',[ev('h')]),c('same','2024-03-01','NDX',[ev('i')]),c('future','2024-03-02','NDX',[ev('j')]),c('none','2019-01-01','NDX',[])];
 let p=rows.reduce((p,e)=>appendNotebook(p,e,opts),emptyNotebook());p=appendNotebook(p,entry('current',2,'append',{relatedId:'linked'}),opts);
 const records=reviewNotebook(p,opts).records,selected=records[0].event,before=JSON.stringify(records),q=notebookRelatedPriorEvents(records,selected,{consent:true});
 assert.equal(q.status,'matched');assert.deepEqual(q.items.map(x=>[x.researchId,x.sharedDomains]),[['past',['R04','R05']],['older',['R04']]]);assert.ok(q.items.every(x=>!Object.hasOwn(x,'link')&&x.sameTicker));assert.equal(q.sourceVerified,false);assert.equal(q.modelEligible,false);assert.equal(JSON.stringify(records),before);
 assert.deepEqual(notebookLinkedPriorEvents(records,selected,{consent:true}).items.map(x=>x.researchId),['linked']);
 assert.equal(notebookRelatedPriorEvents(records,selected).status,'unconnected');assert.equal(notebookRelatedPriorEvents(records,null,{consent:true}).status,'event-not-selected');assert.equal(notebookRelatedPriorEvents(records,{...selected,id:'missing'},{consent:true}).status,'no-exact-record');
 assert.equal(notebookRelatedPriorEvents(records,records.find(x=>x.id==='none').event,{consent:true}).status,'no-evidence-domains');assert.equal(notebookRelatedPriorEvents(records,records.find(x=>x.id==='older').event,{consent:true}).status,'no-domain-matches');
});

test('714 event close recovery is separate from rebound, prior peak and end direction',()=>{
 const q=closes=>classifyObservedPath(closes).eventCloseRecovery;
 for(const [closes,status,first] of [
 [[100,99,101],'no-threshold-decline',null],
 [[100,90,95],'not-recovered',null],
 [[100,97,100],'recovered-at-end',2],
 [[100,90,99.999999999],'not-recovered',null],
 [[100,90,100,99],'recovered-then-below',2],
 [[100,90,100,95,103],'recovered-at-end',2],
 [[100,103,95,100],'recovered-at-end',3],
 [[100,90,95,89,100],'recovered-at-end',4]
 ])assert.deepEqual(q(closes),{ruleVersion:'event-close-recovery-v1',status,firstRecoveryIndex:first});
 const g=[100,90,95,100,99,101].map((close,i)=>({date:'2024-01-0'+(i+1),close})),follow=followEvent(g,0);
 assert.equal(classifyEventFollowup(g,0,follow[0]).eventCloseRecovery.status,'not-recovered');
 assert.equal(classifyEventFollowup(g,0,follow[1]).eventCloseRecovery.firstRecoveryIndex,3);
 assert.equal(classifyEventFollowup(g,0,follow[2]).eventCloseRecovery.status,'recovered-at-end');
 assert.equal(classifyEventFollowup(g,0,follow[3]),null);
 assert.equal(classifyObservedPath([100,90,95,89,100]).pathType,'lower-low-after-rebound');
});

test('716 explicit automatic-event study bounds are versioned declarations, not inferred observations',()=>{
 const p=base(),before=JSON.stringify(p),periodRef={from:'2024-02-01',to:'2024-03-05'};
 const q=appendNotebook(p,entry('recent',2,'append',{periodRef}),opts);
 const next=appendNotebook(q,entry('recent',3,'append',{periodRef:{from:'2024-02-02',to:'2024-03-10'}}),opts);
 const r=reviewNotebook(JSON.parse(JSON.stringify(next)),opts).records.find(x=>x.id==='recent'),v=notebookResearchPeriods(r);
 assert.equal(JSON.stringify(p),before);assert.equal(v.manual,null);assert.equal(v.history.length,2);assert.equal(v.latest.version,3);assert.equal(v.latest.to,'2024-03-10');assert.equal(v.sourceVerified,false);
 assert.deepEqual(compareNotebookVersions(r,1,3).addedResearchPeriods.map(x=>[x.version,x.from,x.to]),[[2,'2024-02-01','2024-03-05'],[3,'2024-02-02','2024-03-10']]);
 assert.equal(notebookResearchPeriods(reviewNotebook(p,opts).records.find(x=>x.id==='recent')).latest,null);
 for(const bad of [periodRef,{from:'1999-12-31',to:'2024-03-05'},{from:'2024-03-02',to:'2024-03-05'},{from:'2024-02-01',to:'2024-02-02'},{from:'2024-02-01',to:'2024-04-02'},{from:'2024-02-01'},{...periodRef,verified:true}])assert.throws(()=>appendNotebook(q,entry('recent',3,'append',{periodRef:bad}),opts));
 const manual={id:'MANUAL-NDX-2024-02-01-2024-03-01-2024-03-05',ticker:'NDX',date:'2024-03-01'};
 assert.throws(()=>appendNotebook(p,entry('manual',1,'create',{event:manual,title:'manual',periodRef}),opts));
 const auto={id:'other-auto',ticker:'NDX',date:'2024-03-01'};
 const created=appendNotebook(p,entry('auto',1,'create',{event:auto,title:'auto',periodRef}),opts);
 assert.equal(notebookResearchPeriods(reviewNotebook(created,opts).records.at(-1)).latest.version,1);
});

test('720 reciprocal direct later-event navigation keeps historical evidence separate',()=>{
 const original=base(),p=appendNotebook(original,entry('recent',2,'append',{relatedId:'old'}),opts);
 const before=JSON.stringify(p),{records}=reviewNotebook(p,opts),[old,recent]=records;
 const future=notebookLinkedLaterEvents(records,old.event,{consent:true});
 const past=notebookLinkedPriorEvents(records,recent.event,{consent:true});
 assert.deepEqual(future.items.map(x=>x.researchId),['recent']);
 assert.deepEqual(past.items.map(x=>x.researchId),['old']);
 assert.deepEqual(future.items[0].link,past.items[0].link);
 assert.equal(future.items[0].link.researchId,'recent');
 assert.equal(future.modelEligible,false);assert.equal(future.sourceVerified,false);
 assert.equal(notebookLinkedLaterEvents(records,recent.event,{consent:true}).items.length,0);
 assert.equal(notebookLinkedPriorEvents(records,old.event,{consent:true}).items.length,0);
 assert.equal(notebookLinkedLaterEvents(records,old.event,{consent:false}).items.length,0);
 assert.equal(notebookLinkedLaterEvents(records,{...old.event,id:'near'},{consent:true}).status,'no-exact-record');
 assert.equal(JSON.stringify(p),before);
});

test('724 prior comparison separates exact declared direction, mixed stance and unmatched domains',()=>{
 const original=base(),p=appendNotebook(original,entry('recent',2,'append',{relatedId:'old',evidence:[{...ev('other-domain'),domainId:'R01'}]}),opts);
 const q=appendNotebook(p,entry('old',3,'reopen',{evidence:[{...ev('opposed','contradicts'),claim:'synthetic initial'}]}),opts);
 const {records}=reviewNotebook(q,opts),[old,recent]=records,before=JSON.stringify(q);
 const a=notebookComparePriorRecord(records,recent.event,'old',{consent:true});
 assert.deepEqual(a.commonDomains,['R04']);assert.deepEqual(a.currentOnlyDomains,['R01']);assert.deepEqual(a.priorOnlyDomains,[]);
 assert.deepEqual(a.counts,{sameDirection:0,oppositeDirection:0,mixedOrContext:1});
 assert.equal(a.exactClaims[0].classification,'mixedOrContext');
 assert.deepEqual(a.exactClaims[0].priorStances,['contradicts','supports']);
 const pRecords=reviewNotebook(p,opts).records;
 assert.equal(notebookComparePriorRecord(pRecords,recent.event,'old',{consent:true}).counts.sameDirection,1);
 assert.equal(notebookComparePriorRecord(records,old.event,'recent',{consent:true}).status,'not-eligible');
 assert.equal(notebookComparePriorRecord(records,recent.event,'old',{consent:false}).exactClaims.length,0);
 assert.equal(notebookComparePriorRecord(records,recent.event,'old',{consent:true,kind:'domain'}).status,'not-eligible');
 assert.equal(a.modelEligible,false);assert.equal(JSON.stringify(q),before);
});

test('725 recall explicitly declared origins without inferring legacy authorship or later-event evidence',()=>{
 const a=base(),p=appendNotebook(a,entry('recent',2,'append',{relatedId:'old'}),opts);
 const q=appendNotebook(p,entry('old',3,'reopen',{evidence:[{...ev('user-note'),claimType:'opinion',declaredOrigin:'user-opinion'},{...ev('ai-note'),claimType:'hypothesis',declaredOrigin:'ai-analysis'},{...ev('legacy-opinion'),claimType:'opinion'}]}),opts);
 const records=reviewNotebook(q,opts).records,[old,recent]=records,before=JSON.stringify(q);
 const r=notebookPriorRecall(records,recent.event,{consent:true});
 assert.equal(r.records.length,1);assert.deepEqual(r.counts,{userOpinion:1,aiAnalysis:1,undeclared:2});assert.equal(r.items.find(x=>x.evidenceId==='legacy-opinion').declaredOrigin,null);
 assert.equal(r.items.find(x=>x.evidenceId==='ai-note').sourceUrl,'https://example.org/ai-note');assert.equal(r.items.find(x=>x.evidenceId==='ai-note').notebookVersion,3);
 assert.equal(r.originVerified,false);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(q),before);
 assert.deepEqual(notebookPriorRecall(records,old.event,{consent:true}).items,[]);
 assert.deepEqual(notebookPriorRecall(records,recent.event,{consent:false}).items,[]);
 assert.equal(notebookPriorRecall(records,{...recent.event,id:'other'},{consent:true}).status,'no-exact-record');
 for(const e of [{...ev('bad1'),declaredOrigin:'guess'},{...ev('bad2'),declaredOrigin:'user-opinion',claimType:'hypothesis'}])assert.throws(()=>appendNotebook(q,entry('old',4,'append',{evidence:[e]}),opts));
});

test('726 prior archive search requires no exact event record; full connected local scope, literal query and strict date',()=>{
 let p=base();const other=create('spx','2023-02-01');other.event.ticker='SPX';other.evidence=[{...ev('unique'),claim:'금리 충격 (합성)'}];p=appendNotebook(p,other,opts);
 const records=reviewNotebook(p,opts).records,selected={id:'unrecorded',ticker:'NDX',date:'2024-03-01'},before=JSON.stringify(records);
 const all=notebookSearchPriorArchive(records,selected,{consent:true});
 assert.deepEqual(all.items.map(r=>r.researchId),['old','spx']);assert.equal(all.priorCount,2);assert.equal(all.sameTickerCount,1);assert.equal(all.otherTickerCount,1);
 assert.deepEqual(notebookSearchPriorArchive(records,selected,{consent:true,query:'  금리 '}).items.map(r=>r.researchId),['spx']);
 assert.deepEqual(notebookSearchPriorArchive(records,selected,{consent:true,query:'SPX'}).items.map(r=>r.researchId),['spx']);
 assert.equal(notebookSearchPriorArchive(records,selected,{consent:true,query:'.*'}).status,'no-query-matches');
 assert.equal(notebookSearchPriorArchive(records,{...selected,date:'2020-03-01'},{consent:true}).status,'no-prior-records');
 assert.equal(notebookSearchPriorArchive(records,selected,{consent:false}).priorCount,0);assert.equal(notebookSearchPriorArchive(records,null,{consent:true}).status,'event-not-selected');
 assert.throws(()=>notebookSearchPriorArchive(records,selected,{consent:true,query:'x'.repeat(101)}));
 assert.equal(all.relevanceVerified,false);assert.equal(all.modelEligible,false);assert.equal(JSON.stringify(records),before);
});

test('732 historical archive preserves exact versions and linked dependencies without modifying original',()=>{
 let p=base();p=appendNotebook(p,create('linked','2023-02-01'),opts);p=appendNotebook(p,create('unrelated','2023-03-01'),opts);p=appendNotebook(p,create('boundary','2021-04-30'),opts);
 p=appendNotebook(p,entry('recent',2,'append',{relatedId:'old'}),opts);p=appendNotebook(p,entry('recent',3,'append',{relatedId:'linked'}),opts);
 const before=JSON.stringify(p),r=buildNotebookHistoricalArchive(p,[{ticker:'NDX',through:'2024-04-30'}],opts);
 assert.equal(r.archive.format,NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT);assert.deepEqual(r.archive.historicalIds,['old']);assert.deepEqual(r.archive.dependencyIds,['linked','recent']);assert.deepEqual(r.archive.packet.entries,p.entries.filter(e=>!['unrelated','boundary'].includes(e.researchId)));assert.equal(r.bounds[0].cutoff,'2021-04-30');assert.equal(JSON.stringify(p),before);
 const restored=reviewNotebookHistoricalArchive(r.archive,opts);assert.equal(restored.permanentArchive,false);assert.equal(restored.completenessVerified,false);
 assert.throws(()=>reviewNotebookHistoricalArchive({...r.archive,dependencyIds:['recent']},opts));assert.throws(()=>reviewNotebookHistoricalArchive({...r.archive,packet:{...r.archive.packet,entries:r.archive.packet.entries.filter(e=>e.researchId!=='linked')}},opts));
 assert.throws(()=>buildNotebookHistoricalArchive(p,[{ticker:'NDX',through:'2024-04-30'}],{...opts,consent:false}));
 const empty=buildNotebookHistoricalArchive(p,[{ticker:'SPX',through:'2024-04-30'}],opts);assert.equal(empty.archive.historicalIds.length,0);assert.throws(()=>reviewNotebookHistoricalArchive(empty.archive,opts));
});

test('733 opposite saved outcome candidates use exact completed equal horizons and exclude overlap, same sign, cross index and missing followups',()=>{
 let p=emptyNotebook();const datePlus=(d,i)=>new Date(Date.parse(d)+i*86400000).toISOString().slice(0,10);
 const add=(researchId,date,closes,ticker='NDX')=>{
  const e=create(researchId,date);e.event.ticker=ticker;p=appendNotebook(p,e,opts);
  if(!closes)return;
  const event=e.event,ep={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker,eventDate:date,caseType:'unknown',evidence:[],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
  p=attachNotebookProcess(p,{researchId,event,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet:ep},recordedAt:'2024-04-01T00:00:00Z'},opts);
  p=attachNotebookFollowup(p,{researchId,event,followRef:{processNotebookVersion:2,through:datePlus(date,closes.length-1),source:'synthetic source',rows:closes.map((close,i)=>({date:datePlus(date,i),close}))},recordedAt:'2024-04-01T00:00:00Z'},opts);
 };
 add('old','2020-03-01',[100,95,90,85]);add('same','2021-03-01',[100,105,110,115]);add('cross','2021-04-01',[100,95,90,85],'SPX');add('missing','2022-03-01',null);add('overlap','2024-02-29',[100,95,90,85]);add('current','2024-03-01',[100,105,110,115]);
 const records=reviewNotebook(p,opts).records,event=records.find(r=>r.id==='current').event,r=notebookOppositePriorOutcomes(records,event,{consent:true});
 assert.deepEqual(r.items.map(x=>[x.researchId,x.sessions]),[['old',1],['old',3]]);assert.equal(r.priorRecords,4);assert.equal(r.comparableRecords,3);assert.equal(r.overlapOppositePairs,2);assert.equal(r.missingFollowup,1);assert.ok(r.items.every(x=>x.sameDeclaredSource&&x.prior.returnPct<0&&x.current.returnPct>0));assert.equal(r.sourceVerified,false);assert.equal(r.modelEligible,false);
 assert.equal(notebookOppositePriorOutcomes(records,event,{consent:false}).items.length,0);assert.equal(notebookOppositePriorOutcomes(records,records.find(r=>r.id==='missing').event,{consent:true}).status,'no-current-outcome');assert.equal(notebookOppositePriorOutcomes(records,{...event,id:'wrong'},{consent:true}).status,'no-exact-record');
});

test('746 local event research number is stable and exact across revisions, replay and same-date candidates',()=>{
 const p=base(),r=reviewNotebook(p,opts).records.find(x=>x.id==='recent'),nr=r.eventResearchNumber;
 assert.equal(nr,'EVR/NDX/2024-03-01/event-recent');
 assert.notEqual(nr,notebookEventResearchNumber({...r.event,id:'another'}));
 assert.notEqual(nr,notebookEventResearchNumber({...r.event,ticker:'SPX'}));
 assert.notEqual(nr,notebookEventResearchNumber({...r.event,date:'2024-03-02'}));
 assert.throws(()=>notebookEventResearchNumber({...r.event,date:'1999-12-31'}));
 const next=appendNotebook(p,entry('recent',2,'annotate',{noteRef:{kind:'comment',text:'local note'}}),opts);
 const view=reviewNotebook(JSON.parse(JSON.stringify(next)),opts);
 assert.equal(view.records.find(x=>x.id==='recent').eventResearchNumber,nr);
 assert.equal(view.immutableArchive,false);assert.equal(view.sourceVerified,false);
});
test('746 author annotations preserve exact record and version, never become evidence or imply completed status',()=>{
 let p=base();const before=JSON.stringify(p),kinds=NOTEBOOK_NOTE_KINDS.filter(k=>!['reference','ai-analysis','research-conclusion','attachment'].includes(k));
 for(let i=0;i<kinds.length;i++)p=appendNotebook(p,entry('old',i+3,'annotate',{noteRef:{kind:kinds[i],text:'synthetic annotation '+i}}),opts);
 const v=reviewNotebook(JSON.parse(JSON.stringify(p)),opts),r=v.records.find(x=>x.id==='old');
 assert.equal(r.status,'completed');assert.equal(r.evidence.length,1);
 assert.equal(v.records.find(x=>x.id==='recent').versions.length,1);
 assert.deepEqual(notebookAuthorNotes(r).map(n=>n.kind),kinds);
 assert.ok(notebookAuthorNotes(r).every(n=>n.sourceVerified===false&&n.modelEligible===false));
 assert.deepEqual(compareNotebookVersions(r,2,r.versions.length).addedAuthorNotes.map(n=>n.kind),kinds);
 assert.equal(compareNotebookVersions(r,2,r.versions.length).addedEvidence.length,0);
 assert.equal(JSON.stringify(base()),before);assert.equal(v.sharedPublished,false);assert.equal(v.modelEligible,false);
 const fresh=appendNotebook(emptyNotebook(),entry('new',1,'create',{event:{id:'candidate-new',ticker:'SPX',date:'2024-01-01'},title:'draft',noteRef:{kind:'question',text:'first question'}}),opts);
 assert.equal(reviewNotebook(fresh,opts).records[0].evidence.length,0);
 assert.throws(()=>appendNotebook(fresh,entry('new',2,'complete'),opts),/근거 없이 완료 불가/);
 for(const extra of [{},{noteRef:{kind:'other',text:'x'}},{noteRef:{kind:'comment',text:' '}},{noteRef:{kind:'question',text:'first question'}},{noteRef:{kind:'comment',text:'x',verified:true}},{noteRef:{kind:'comment',text:'x'},evidence:[ev('new')]}])assert.throws(()=>appendNotebook(fresh,entry('new',2,'annotate',extra),opts));
 assert.throws(()=>appendNotebook(fresh,entry('new',2,'append',{noteRef:{kind:'comment',text:'x'}}),opts));
 assert.throws(()=>appendNotebook(fresh,entry('new',2,'annotate',{noteRef:{kind:'comment',text:'x'},event:{id:'different',ticker:'SPX',date:'2024-01-01'}}),opts));
});

test('747 exact-event timeline joins observed prices and independent author-declared dates, no invented observations or domain',()=>{
 const p=base(),r=reviewNotebook(p,opts).records.find(x=>x.id==='recent'),e=r.event;
 const n=appendNotebook(p,entry('recent',2,'annotate',{noteRef:{kind:'hypothesis',text:'local hypothesis',domainId:'R04',relatedDate:'2024-03-02'}}),opts);
 const n2=appendNotebook(n,entry('recent',3,'annotate',{noteRef:{kind:'question',text:'local question',relatedDate:'2024-03-03'}}),opts);
 const v=reviewNotebook(JSON.parse(JSON.stringify(n2)),opts);
 const input={event:e,through:'2024-03-04',source:'synthetic closes',rows:[{date:'2024-02-28',close:99},{date:'2024-03-01',close:100},{date:'2024-03-02',close:90},{date:'2024-03-04',close:95}]};
 const z=notebookEventTimeline(v.records,e,input,{consent:true,allObservations:true});
 assert.equal(z.status,'matched');assert.equal(z.observationCount,4);assert.equal(z.authorNoteCount,2);
 assert.deepEqual(z.items.map(x=>x.date),['2024-02-28','2024-03-01','2024-03-02','2024-03-03','2024-03-04']);
 assert.equal(z.items[2].close,90);assert.equal(z.items[2].notes[0].domainId,'R04');assert.equal(z.items[2].notes[0].recordedAt,'2024-04-01T00:00:00Z');assert.equal(z.items[3].close,null);assert.equal(z.items[3].observationOffset,null);assert.equal(z.items[1].evidence.length,1);
 assert.equal(z.sourceVerified,false);assert.equal(z.calendarVerified,false);assert.equal(z.modelEligible,false);
 const missing=notebookEventTimeline(v.records,e,{...input,event:{...e,id:'wrong'}},{consent:true});assert.equal(missing.status,'market-unconnected');assert.ok(missing.items.every(x=>x.close===null));
 assert.equal(notebookEventTimeline(v.records,{...e,id:'other'},input,{consent:true}).status,'no-record');assert.equal(notebookEventTimeline(v.records,e,input).items.length,0);
 for(const extra of [{domainId:'INVALID'},{relatedDate:'1999-12-31'},{relatedDate:'2024-04-02'}])assert.throws(()=>appendNotebook(n2,entry('recent',4,'annotate',{noteRef:{kind:'comment',text:'invalid',...extra}}),opts));
});

test('748 exact-event declared references and manually recorded AI analyses remain outside source evidence and retain author alias',()=>{
 let p=base();const refTypes=NOTEBOOK_REFERENCE_TYPES;
 for(let i=0;i<refTypes.length;i++)p=appendNotebook(p,entry('recent',i+2,'annotate',{noteRef:{kind:'reference',text:'synthetic link '+i,referenceType:refTypes[i],sourceUrl:'https://example.org/reference/'+i}}),opts);
 const version=refTypes.length+2,p2=appendNotebook(p,entry('recent',version,'annotate',{noteRef:{kind:'ai-analysis',text:'synthetic manually entered AI analysis',authorLabel:'research-alias-A'}}),opts);
 const p3=appendNotebook(p2,entry('recent',version+1,'annotate',{noteRef:{kind:'ai-analysis',text:'synthetic manually entered AI analysis',authorLabel:'research-alias-B'}}),opts);
 const p4=appendNotebook(p3,entry('recent',version+2,'annotate',{noteRef:{kind:'research-conclusion',text:'unverified synthetic conclusion'}}),opts);
 const v=reviewNotebook(JSON.parse(JSON.stringify(p4)),opts),r=v.records.find(x=>x.id==='recent'),notes=notebookAuthorNotes(r);
 assert.deepEqual(notes.slice(0,refTypes.length).map(n=>n.referenceType),refTypes);
 assert.deepEqual(notes.filter(n=>n.kind==='ai-analysis').map(n=>n.authorLabel),['research-alias-A','research-alias-B']);assert.equal(r.evidence.length,1);assert.equal(r.status,'active');assert.equal(v.sourceVerified,false);assert.equal(v.sharedPublished,false);assert.equal(v.modelEligible,false);
 const bad=[{kind:'reference',text:'x',referenceType:'news'},{kind:'reference',text:'x',referenceType:'news',sourceUrl:'javascript:alert(1)'},{kind:'reference',text:'x',referenceType:'news',sourceUrl:'https://name:secret@example.org/'},{kind:'reference',text:'x',referenceType:'unknown',sourceUrl:'https://example.org'},{kind:'comment',text:'x',sourceUrl:'https://example.org'},{kind:'ai-analysis',text:'x'},{kind:'ai-analysis',text:'x',authorLabel:' '},{kind:'ai-analysis',text:'x',authorLabel:'a'.repeat(81)}];
 for(const n of bad)assert.throws(()=>appendNotebook(p4,entry('recent',version+3,'annotate',{noteRef:n}),opts));
});

test('749 local notebook attachment retains byte-exact PDF/image references, bounds and rejects unsafe or mismatched inputs',()=>{
 const sample=Uint8Array.of(137,80,78,71,13,10,26,10,1,2),att=createNotebookAttachment('synthetic.png','image/png',sample);
 assert.deepEqual(readNotebookAttachment(att),sample);
 const p=base(),next=appendNotebook(p,entry('recent',2,'annotate',{noteRef:{kind:'attachment',text:'synthetic graph',attachment:att}}),opts),v=reviewNotebook(JSON.parse(JSON.stringify(next)),opts),r=v.records.find(x=>x.id==='recent'),n=notebookAuthorNotes(r)[0];
 assert.deepEqual(readNotebookAttachment(n.attachment),sample);assert.equal(r.evidence.length,1);assert.equal(v.sourceVerified,false);assert.equal(v.sharedPublished,false);assert.equal(v.modelEligible,false);
 for(const bad of [{...att,name:'../synthetic.png'},{...att,name:'synthetic.svg'},{...att,size:att.size+1},{...att,mime:'application/pdf'},{...att,base64:'!'.repeat(att.base64.length)},{...att,base64:btoa('x'.repeat(sample.length))}])assert.throws(()=>readNotebookAttachment(bad));
 assert.throws(()=>createNotebookAttachment('big.pdf','application/pdf',new Uint8Array(NOTEBOOK_ATTACHMENT_MAX+1)));
 assert.throws(()=>appendNotebook(next,entry('recent',3,'annotate',{noteRef:{kind:'comment',text:'x',attachment:att}}),opts));
 assert.throws(()=>appendNotebook(next,entry('recent',3,'annotate',{noteRef:{kind:'attachment',text:'missing'}}),opts));
 const large=new Uint8Array(NOTEBOOK_ATTACHMENT_MAX);large.set([37,80,68,70,45]);const big=createNotebookAttachment('synthetic.pdf','application/pdf',large),large1=appendNotebook(p,entry('recent',2,'annotate',{noteRef:{kind:'attachment',text:'big1',attachment:big}}),opts),large2=appendNotebook(large1,entry('recent',3,'annotate',{noteRef:{kind:'attachment',text:'big2',attachment:big}}),opts);
 assert.throws(()=>appendNotebook(large2,entry('recent',4,'annotate',{noteRef:{kind:'attachment',text:'over limit',attachment:att}}),opts),/2MB/);
});

test('750 research progress distinguishes connected evidence, author claims, declared lifecycle and withheld model use',()=>{
 const p=base(),r=reviewNotebook(p,opts).records.find(x=>x.id==='recent'),e=r.event;
 const input={event:e,through:e.date,source:'synthetic close',rows:[{date:e.date,close:100}]};
 let n=appendNotebook(p,entry('recent',2,'annotate',{noteRef:{kind:'hypothesis',text:'synthetic hypothesis',domainId:'R04'}}),opts);
 n=appendNotebook(n,entry('recent',3,'annotate',{noteRef:{kind:'research-conclusion',text:'declared conclusion'}}),opts);
 n=appendNotebook(n,entry('recent',4,'complete'),opts);
 const done=notebookEventTimeline(reviewNotebook(n,opts).records,e,input,{consent:true}).progress;
 assert.equal(done.status,'completed');assert.equal(done.observationCount,1);assert.equal(done.declaredEvidenceDomains,1);assert.equal(done.declaredNoteDomains,1);assert.equal(done.hypothesisCount,1);assert.equal(done.conclusionCount,1);assert.equal(done.verifiedHypotheses,0);assert.deepEqual(done.completionVersions,[4]);assert.equal(done.canPrepareReopen,true);assert.equal(done.canPrepareCompletion,false);
 assert.throws(()=>appendNotebook(n,entry('recent',5,'reopen'),opts));
 let final=appendNotebook(n,entry('recent',5,'reopen',{evidence:[ev('newcounter','contradicts')]}),opts);
 const active=notebookEventTimeline(reviewNotebook(JSON.parse(JSON.stringify(final)),opts).records,e,input,{consent:true}).progress;
 assert.equal(active.status,'active');assert.deepEqual(active.completionVersions,[4]);assert.deepEqual(active.reopenVersions,[5]);assert.equal(active.counterSourceCount,1);assert.equal(active.canPrepareCompletion,true);assert.equal(active.canPrepareReopen,false);assert.equal(active.modelEligible,false);assert.equal(active.operationalAccepted,false);
});

test('751 KST month and quarter research activity snapshot excludes future revisions, attachment bytes and alias',()=>{
 let p=emptyNotebook();const e={id:'synthetic-event',ticker:'NDX',date:'2020-01-01'};
 const e1=entry('meeting',1,'create',{recordedAt:'2024-03-31T14:59:59Z',event:e,title:'synthetic event',evidence:[ev('first')]}),e2=entry('meeting',2,'complete',{recordedAt:'2024-03-31T15:00:00Z'}),e3=entry('meeting',3,'annotate',{recordedAt:'2024-04-02T00:00:00Z',noteRef:{kind:'question',text:'synthetic question',authorLabel:'private-alias'}}),e4=entry('meeting',4,'annotate',{recordedAt:'2024-04-03T00:00:00Z',noteRef:{kind:'attachment',text:'file',attachment:createNotebookAttachment('graph.png','image/png',Uint8Array.of(137,80,78,71,13,10,26,10))}}),e5=entry('meeting',5,'reopen',{recordedAt:'2024-04-30T15:00:00Z',evidence:[ev('later','contradicts')]});
 for(const x of [e1,e2,e3,e4,e5])p=appendNotebook(p,x,opts);
 const records=reviewNotebook(p,opts).records,april=notebookMeetingBrief(records,{period:'month',month:'2024-04',...opts});
 const one=notebookMeetingBrief(records,{period:'day',anchor:'2024-04-01',...opts});
 assert.equal(one.items[0].version,2);assert.equal(one.items[0].changes,1);
 assert.doesNotMatch(notebookMeetingText(one),/synthetic question/);
 const week=notebookMeetingBrief(records,{period:'week',anchor:'2024-04-07',...opts});
 assert.equal(week.start,'2024-04-01');assert.equal(week.through,'2024-04-07');
 assert.equal(week.items[0].changes,3);assert.match(notebookMeetingText(week),/주간 브리핑/);
 assert.doesNotMatch(notebookMeetingText(week),/private-alias|graph.png/);
 const current=notebookMeetingBrief(records,{period:'week',anchor:'2024-04-01',consent:true,asOf:'2024-04-01T13:00:00Z'});
 assert.equal(current.periodClosed,false);assert.equal(current.through,'2024-04-01');assert.equal(current.items[0].version,2);
 assert.equal(notebookMeetingBrief([],{period:'week',anchor:'2000-01-01',...opts}).start,'2000-01-01');
 for(const anchor of ['1999-12-31','2024-02-31','2099-01-01'])assert.throws(()=>notebookMeetingBrief(records,{period:'day',anchor,...opts}));
 assert.equal(april.start,'2024-04-01');assert.equal(april.through,'2024-04-30');assert.equal(april.periodClosed,true);assert.equal(april.items[0].status,'completed');assert.equal(april.items[0].version,4);assert.equal(april.items[0].changes,3);assert.equal(april.items[0].referenceCount,1);assert.equal(april.items[0].reopenCount,0);assert.equal(april.items[0].discussion[0].text,'synthetic question');
 assert.ok(!JSON.stringify(april).includes('private-alias'));assert.ok(!JSON.stringify(april).includes('base64'));assert.ok(!JSON.stringify(april).includes('https://'));assert.equal(april.sharedPublished,false);assert.equal(april.modelEligible,false);
 assert.match(notebookMeetingText(april),/synthetic question/);
 const q=notebookMeetingBrief(records,{period:'quarter',month:'2024-05',...opts});assert.equal(q.start,'2024-04-01');assert.equal(q.through,'2024-05-01');assert.equal(q.periodClosed,false);assert.equal(q.items[0].status,'active');assert.equal(q.items[0].reopenCount,1);assert.equal(q.items[0].sourceCounterCount,1);
 assert.throws(()=>notebookMeetingBrief(records,{period:'month',month:'1999-12',...opts}));assert.throws(()=>notebookMeetingBrief(records,{period:'month',month:'2024-06',...opts}));assert.throws(()=>notebookMeetingBrief(records,{period:'month',month:'2024-04',...opts,consent:false}));
});

test('752 exact selected research automatically recalls author hypotheses and contrary claims plus distinctly related prior source claims',()=>{
 let p=emptyNotebook();
 const cr=(id,date,ticker='NDX',eid='event-'+id,domainId='R04')=>entry(id,1,'create',{event:{id:eid,ticker,date},title:'synthetic '+id,evidence:[{...ev(id,'contradicts'),domainId,claimType:'hypothesis'}]});
 for(const x of [cr('old','2020-01-01'),cr('other-domain','2021-01-01','NDX','event-other','R05'),cr('cross','2022-01-01','SPX'),cr('same-day','2024-03-01'),cr('future','2024-03-02'),cr('selected','2024-03-01'),entry('old',2,'annotate',{noteRef:{kind:'counter-evidence-claim',text:'earlier counter',domainId:'R04'}}),entry('selected',2,'annotate',{noteRef:{kind:'hypothesis',text:'selected hypothesis',domainId:'R04'}}),entry('selected',3,'append',{relatedId:'other-domain'})])p=appendNotebook(p,x,opts);
 const records=reviewNotebook(p,opts).records,event=records.find(x=>x.id==='selected').event,result=notebookReferenceRecall(records,event,{consent:true});
 assert.deepEqual(result.counts,{selected:2,direct:1,domain:2,authorNotes:2,sourceClaims:3});assert.equal(result.items.filter(x=>x.kind==='both').length,3);
 assert.ok(result.items.every(x=>!['cross','same-day','future'].includes(x.researchId)));assert.ok(result.items.every(x=>!Object.hasOwn(x,'attachment')));assert.equal(result.modelEligible,false);assert.equal(result.firstAvailableVerified,false);
 assert.equal(notebookReferenceRecall(records,event,{consent:true,includeSelectedEvidence:false}).counts.selected,1);assert.equal(notebookReferenceRecall(records,{...event,id:'unknown'},{consent:true}).status,'no-exact-record');assert.equal(notebookReferenceRecall(records,event).items.length,0);
});

test('824 related prior recall includes affirmative declared author-note and attached process domains, no inference or mutation',()=>{
 let p=emptyNotebook();
 const make=(id,date,ticker='NDX',domain)=>entry(id,1,'create',{event:{id:'event-'+id,ticker,date},title:'synthetic '+id,evidence:[],...(domain?{noteRef:{kind:'hypothesis',text:'declared '+id,domainId:domain}}:{})});
 for(const x of [make('old-note','2020-01-01','NDX','R04'),make('old-process','2021-01-01'),make('other','2022-01-01','SPX','R04'),make('unrelated','2022-02-01','NDX','R05'),make('later','2024-03-02','NDX','R04'),make('current-note','2024-03-01','NDX','R04')])p=appendNotebook(p,x,opts);
 const a=reviewNotebook(p,opts).records.find(r=>r.id==='old-process'),evidence={...ev('process-original'),indicatorId:null,observedDate:'2020-12-31'};
 const packet={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:a.event.id,ticker:a.event.ticker,eventDate:a.event.date,caseType:'unknown',evidence:[evidence],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};packet.stages.early={status:'hypothesis',note:'synthetic',evidenceIds:['process-original']};
 p=attachNotebookProcess(p,{researchId:a.id,event:a.event,processRef:{version:1,asOf:'2024-04-02T00:00:00Z',packet},recordedAt:'2024-04-03T00:00:00Z'},opts);
 const records=reviewNotebook(p,opts).records,event=records.find(r=>r.id==='current-note').event,before=JSON.stringify(records);
 for(const [query,id,version] of [['declared old-note','old-note',1],['PROCESS-ORIGINAL','old-process',2],['synthetic','old-process',2]]){
  const x=notebookSearchPriorArchive(records,event,{consent:true,query}).items.find(x=>x.researchId===id);
  assert.deepEqual(x.matchedVersions,[version]);
 }
 const recall=notebookRelatedPriorEvents(records,event,{consent:true});assert.deepEqual(recall.items.map(x=>[x.researchId,x.sharedDomains]),[['old-process',['R04']],['old-note',['R04']]]);
 assert.deepEqual(notebookComparePriorRecord(records,event,'old-process',{consent:true,kind:'domain'}).commonDomains,['R04']);
 assert.equal(notebookRelatedPriorEvents(records,event).items.length,0);assert.equal(JSON.stringify(records),before);
});
test('824 confirmed monthly follow-up classifies same exact observed daily closes; no confirmation price, gap or tampered results',()=>{
 const monthly=[100,105,110,115,120,125,90,95,100,120,130,132,131,133,134,135,136,137,138,139,140];
 const rows=Array.from({length:630},(_,i)=>{const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);const month=(+date.slice(0,4)-2020)*12+(+date.slice(5,7)-1);return {date,close:monthly[month]};}).filter(r=>r.close!==undefined);
 const found=monthlyFiveMA(rows,{ticker:'NDX',from:rows[0].date,to:rows.at(-1).date,asOf:rows.at(-1).date}).events.find(e=>e.date==='2020-07-31');
 assert.ok(found);const i=rows.findIndex(r=>r.date===found.date),one=found.follow.find(f=>f.months===1),long=found.follow.find(f=>f.months===12);assert.equal(long.status,'observed');
 const end=rows.findIndex(r=>r.date===one.date);assert.deepEqual(classifyEventFollowup(rows,i,one),classifyObservedPath(rows.slice(i,end+1).map(r=>r.close)));
 assert.equal(classifyEventFollowup(rows,i,long).direction,'up');assert.equal(classifyEventFollowup(rows,i,{...long,confirmationDate:long.date}),null);assert.equal(classifyEventFollowup(rows,i,{...long,maxDrawdownPct:1}),null);assert.equal(classifyEventFollowup(rows,i,{...long,status:'not-observed'}),null);
 const missing=rows.slice();missing[i+10]={...missing[i+10],close:null};assert.equal(classifyEventFollowup(missing,i,long),null);
 assert.throws(()=>classifyObservedPath(Array(62).fill(100)));
});

test('840 exact notebook domain scopes display only; no same-date or different-index substitution',()=>{const record=(ticker,id,date,domainId)=>({event:{ticker,id,date},evidence:[{domainId}],versions:[]}),date='2024-01-05',id='DD-2024-01-05',records=[record('NDX',id,date,'R04'),record('NDX','other',date,'R01'),record('SPX',id,date,'R02')],events=[{id,date,key:'NDX|'+id},{id:'DD-2024-01-12',date:'2024-01-12',key:'NDX|DD-2024-01-12'}],result={events,errors:[{increasePctPoints:3,related:events.map(x=>({key:x.key}))}],totalEventCount:2};const index=notebookDeclaredDomainIndex(records,{consent:true});assert.deepEqual(filterNotebookEventDomains(result,'NDX',index,'R04').events,[events[0]]);for(const domain of ['R01','R02'])assert.equal(filterNotebookEventDomains(result,'NDX',index,domain).events.length,0);const filtered=filterNotebookEventDomains(result,'NDX',index,'R04');assert.equal(filtered.errors[0].increasePctPoints,3);assert.equal(filtered.errors[0].related.length,1);assert.equal(result.errors[0].related.length,2);assert.equal(notebookDeclaredDomainIndex(records).size,0);assert.throws(()=>notebookDeclaredDomainIndex([...records,records[0]],{consent:true}));});

test('24-25 source reuse distinguishes versions, contrary positions and independent author notes',()=>{
 const items=['old','new'].map((id,i)=>entry(id,1,'create',{event:{id:'event-'+id,ticker:'NDX',date:i?'2024-03-01':'2024-01-01'},title:id,evidence:[{...ev('same','contradicts'),claimType:'hypothesis'}]}));
 const extra=[{...ev('same','supports'),id:'pro',claimType:'hypothesis'},{...ev('same','contradicts'),id:'other',claimType:'hypothesis',sourceVersion:'v2'}];
 items.push(entry('new',2,'append',{evidence:extra}),entry('new',3,'annotate',{noteRef:{kind:'hypothesis',text:'synthetic same',domainId:'R04'}}));
 const records=reviewNotebook({format:emptyNotebook().format,entries:items},opts).records;
 const recall=notebookReferenceRecall(records,items[1].event,{consent:true});
 const s=recall.sourceSummary;
 assert.deepEqual([s.claims,s.urls,s.editions,s.repeated],[4,1,2,1]);
 assert.equal(s.links.filter(x=>x?.uses===3&&x.events===2).length,3);
 assert.equal(s.links.filter(x=>!x).length,1);
 assert.equal(recall.items.length,5);
 assert.equal(notebookReferenceRecall(records,items[1].event).sourceSummary,undefined);
 assert.equal(notebookReferenceRecall(records,items[1].event,{consent:true,includeSelectedEvidence:false}).sourceSummary.repeated,0);
});

test('24-30 compare full declared paths separately from targets and block partial plans',()=>{
 const [p,b]=eventContributionFixture();
 const read=()=>reviewNotebookContribution(p,b,opts).comparison;
 const full=read();
 assert.deepEqual([full.target.maeReduction,full.path.maeReduction,full.intervals[0].targetGain],[3,3,3]);
 b.forecast.forecasts[1].points[1].value=97;
 const worse=read();
 assert.deepEqual([worse.intervals[0].directionBefore,worse.intervals[0].directionAfter,worse.intervals[0].targetGain],[true,false,-3]);
 b.forecast.forecasts[1].points.shift();
 const partial=read();
 assert.equal(partial.path,null);
 assert.equal(partial.target.n,1);
 assert.equal(partial.intervals[0].pathStatus,'incomplete-path');
 b.links=[];
 assert.equal(read(),null);
});

test('declared timing gaps use UTC calendar days across leap day without inferring official status',()=>{
 const a={...ev('a'),economicTurningDate:'2024-02-28',officialRelease:true,publishedAt:'2024-03-01T01:00:00+09:00',availableAt:'2024-03-01T12:00:00Z'};
 const {items}=notebookEventDates({event:{date:'2024-03-01'},evidence:[a,{...ev('b'),economicTurningDate:'2023-12-01'}]});
 assert.deepEqual(items[0].gaps,{economicToMarket:2,economicToOfficial:1,marketToOfficial:-1,marketToAvailable:0,officialToAvailable:1});
 assert.equal(items[1].gaps.marketToAvailable,null);assert.equal(items[1].gaps.marketToOfficial,null);
});

test('target benefit can hide a path loss or a new wrong direction, without promotion',()=>{
 const [p,b]=eventContributionFixture();
 const read=()=>reviewNotebookContribution(p,b,opts);
 b.forecast.forecasts[1].points[0].value=80;
 const r=read(),x=r.comparison,w=x.intervals[0];
 assert.equal(x.pathConflicts,1);assert.ok(w.pathGain<0&&w.targetGain>0);
 assert.deepEqual([w.researchId,w.processVersion,w.followVersion],['a',2,3]);
 assert.equal(r.modelPromotionAllowed,false);assert.equal(r.actualEvaluatedWindows,0);
 b.forecast.forecasts[0].points[1].value=120;
 b.forecast.forecasts[1].points[1].value=99;
 const y=read().comparison;
 assert.equal(y.directionWorsened,1);assert.equal(y.directionConflicts,1);
 b.forecast.forecasts[1].points.shift();
 const z=read().comparison;
 assert.equal(z.pathConflicts,null);assert.equal(z.intervals[0].pathGain,null);
 b.links=[];assert.equal(read().comparison,null);
});

test('AI note history scopes aliases and exact text to the chosen version prefix',()=>{
 let p=base();
 for(const [i,[authorLabel,text]] of [['A','one'],['B','one'],['A','two'],['hidden','later']].entries()){
  p=appendNotebook(p,entry('recent',i+2,'annotate',{noteRef:{kind:'ai-analysis',authorLabel,text}}),opts);
 }
 const r=reviewNotebook(p,opts).records.find(x=>x.id==='recent');
 const d=compareNotebookVersions(r,2,4),x=d.analysisNotes;
 assert.equal(x.before,1);assert.equal(x.added,2);assert.equal(x.distinctTexts,2);
 assert.deepEqual(x.authors.map(a=>[a.label,a.first,a.last,a.before,a.added]),[['A',2,4,1,1],['B',3,3,0,1]]);
 assert.deepEqual(x.items.map(i=>[i.previousByAlias,i.firstSameText]),[[null,2],[2,null]]);
 assert.equal(x.identityVerified,false);assert.deepEqual(d.addedEvidence,[]);
 assert.equal(compareNotebookVersions(r,3,3).analysisNotes.added,0);
 assert.doesNotMatch(JSON.stringify(d),/hidden|later/);
});

test('contribution preserves both gates but counts a blocked window only once',()=>{
 const [n,b]=eventContributionFixture(),read=()=>reviewNotebookContribution(n,b,opts);
 b.forecast.forecasts.pop();
 assert.deepEqual(read().blockedReasons,{'missing-model':1});
 b.links[0].processNotebookVersion=1;
 const r=read();
 assert.deepEqual(r.blockedReasons,{'version-mismatch':1});
 assert.equal(r.audit[0].baseStatus,'missing-model');
 assert.deepEqual(r.audit[0].versionCheck,{processFound:false,followFound:true,referencedProcess:2});
 assert.equal(r.comparison,null);
 b.links[0].processNotebookVersion=0;
 assert.throws(read,/연결 형식/);
});
test('unlinked research is distinct from an absent followup version',()=>{
 const [n,b]=eventContributionFixture(),read=()=>reviewNotebookContribution(n,b,opts);
 b.links[0].followNotebookVersion=4;
 assert.deepEqual(read().audit[0].versionCheck,{processFound:true,followFound:false,referencedProcess:null});
 b.links=[];
 assert.equal(read().audit[0].versionCheck,null);
 assert.deepEqual(read().blockedReasons,{'missing-link':1});
});

test('archive comparison permits earlier cross-index inspection without creating a link or substituting dates',()=>{
 const other=create('foreign','2021-02-01');other.event.ticker='SPX';other.evidence=[{...ev('distinct'),domainId:'R05'}];
 const records=reviewNotebook(appendNotebook(base(),other,opts),opts).records;
 const event=records.find(r=>r.id==='recent').event,before=JSON.stringify(records);
 const read=(e,id)=>notebookComparePriorRecord(records,e,id,{consent:true,kind:'archive'});
 const r=read(event,'foreign');
 assert.deepEqual([r.sameTicker,r.commonDomains,r.currentOnlyDomains,r.priorOnlyDomains],[false,[],['R04'],['R05']]);
 assert.equal(read(event,'recent').status,'not-eligible');
 assert.equal(read(other.event,'recent').status,'not-eligible');
 assert.equal(read({...event,id:'missing'},'old').status,'not-eligible');
 assert.equal(notebookComparePriorRecord(records,event,'foreign',{consent:true}).status,'not-eligible');
 assert.equal(JSON.stringify(records),before);
});

import {followupProgress} from '../src/analysis/phase2-event-notebook.mjs';
function progressFixture(previous,count){
 const rows=Array.from({length:count+1},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:100+i}));
 const ref={processNotebookVersion:2,through:'2024-03-10',source:'fixture',rows};
 const record={event:{date:rows[0].date},versions:[{version:2,recordedAt:'2024-01-01T00:00:00Z',processRef:{version:1,asOf:'2024-01-01T00:00:00Z'}}]};
 if(previous!==null)record.versions.push({version:3,followRef:{...ref,rows:structuredClone(rows.slice(0,previous+1))}});
 return {record,ref};
}
test('first followup and a single extension crossing several horizons count each completion once',()=>{
 for(const [prior,current,complete,next] of [[null,0,[],1],[null,1,[1],2],[1,9,[3,5],1],[9,60,[10,20,60],null],[60,60,[],null]]){
  const {record,ref}=progressFixture(prior,current);
  const r=followupProgress(record,ref,opts);
  assert.deepEqual(r.completed.map(x=>x.sessions),complete);assert.equal(r.next?.remaining??null,next);
  for(const x of r.completed)assert.equal(x.date,ref.rows[x.sessions].date);
 }
});
test('a later date alone adds nothing and conflicting prices or source yield no comparison',()=>{
 const {record,ref}=progressFixture(3,3);
 ref.through='2024-03-11';
 const r=followupProgress(record,ref,opts);
 assert.equal(r.extension.status,'unchanged');assert.deepEqual(r.completed,[]);
 for(const other of [{...ref,source:'other'},{...ref,rows:ref.rows.map((x,i)=>i===1?{...x,close:90}:x)}]){
  const x=followupProgress(record,other,opts);
  assert.equal(x.extension.status,'conflict');assert.equal(x.review,null);
  assert.equal(x.next,null);assert.deepEqual(x.completed,[]);
 }
 assert.throws(()=>followupProgress(record,ref,{...opts,consent:false}));
});
test('24-24 prior event alone cannot backdate an opposing claim or a later interpretation',()=>{
 const selected=create('new','2024-03-01'),past=create('old','2020-01-01');
 const prior='2024-02-29T23:59:59Z',boundary='2024-03-01T00:00:00Z';
 selected.evidence=[{...ev('h'),claimType:'hypothesis',availableAt:prior}];
 const read=(availableAt,recordedAt)=>{
  past.recordedAt=recordedAt;
  past.evidence=[{...ev('c','contradicts'),claim:'synthetic h',availableAt}];
  const records=reviewNotebook({format:emptyNotebook().format,entries:[past,selected]},opts).records;
  const current=notebookEventReviewItems(records,selected.event,opts).items[0];
  assert.equal(current.chronology.prior,false);
  assert.equal(current.chronology.source,'prior');
  assert.equal(current.chronology.record,'later');
  const result=notebookOpposedPriorClaims(records,selected.event,opts);
  assert.equal(result.modelEligible,false);
  return result.items[0].chronology;
 };
 assert.deepEqual(read(prior,prior),{source:'prior',record:'prior',prior:true,causalityVerified:false});
 assert.equal(read(prior,boundary).prior,false);
 assert.equal(read(boundary,boundary).source,'later');
 assert.equal(read(null,prior).source,'unknown');
 assert.equal(read(null,prior).prior,false);
});
test('24-24 exact hypothesis groups retain source revisions and preserve the first hypothesis version',()=>{
 const a=create('case','2024-03-01'),early='2024-02-28T00:00:00Z';
 const evidence=(id,stance,patch={})=>({...ev(id,stance),claim:'one',availableAt:early,...patch});
 a.recordedAt='2024-03-01T01:00:00Z';
 a.evidence=[evidence('h','supports',{claimType:'hypothesis'}),evidence('early','contradicts'),
  evidence('domain','contradicts',{domainId:'R05'}),evidence('before','supports',{claim:'two'})];
 const b=entry('case',2,'append',{evidence:[evidence('revision','contradicts',{sourceUrl:a.evidence[0].sourceUrl,sourceVersion:'v2'}),
  evidence('late','contradicts',{claimType:'hypothesis',claim:'two'})]});
 const read=entries=>{
  const {records}=reviewNotebook({format:emptyNotebook().format,entries},opts);
  assert.deepEqual(notebookEventReviewItems(records,a.event).hypotheses,[]);
  return notebookEventReviewItems(records,a.event,opts).hypotheses;
 };
 const first=read([a]);assert.equal(first.length,1);
 const [one,two]=read([a,b]);
 assert.deepEqual([one.support,one.counter,one.urlCount,one.initialSupport,one.initialCounter],[1,2,2,1,1]);
 assert.deepEqual(one.entries.map(e=>e.id),['h','early','revision']);
 assert.equal(one.entries[2].sourceVersion,'v2');
 assert.equal(one.causalityVerified,false);
 assert.equal(two.support,1);assert.equal(two.firstVersion,2);assert.equal(two.initialSupport,1);assert.equal(two.initialCounter,1);
 assert.deepEqual(first,read([a]));
});

import {eventSourceReview} from '../src/analysis/phase2-event-notebook.mjs';
test('24-19 direct source details require consent and exact identity, including non-hypothesis claims',()=>{
 const packet=appendNotebook(base(),entry('recent',2,'annotate',{noteRef:{kind:'analysis-opinion',text:'possible impact',domainId:'R04'}}),opts);
 const {records}=reviewNotebook(packet,opts),event=records.find(x=>x.id==='recent').event;
 assert.equal(eventSourceReview(records,event),null);
 assert.equal(eventSourceReview(records,{...event,id:'other'},opts),null);
 assert.equal(eventSourceReview(records,{...event,date:'2024-03-02'},opts),null);
 const r=eventSourceReview(records,event,opts);
 assert.equal(r.notes[0].text,'possible impact');
 assert.equal(r.claims.length,1);
 assert.equal(r.claims[0].chronology.source,'unknown');
 assert.equal(r.claims[0].chronology.record,'later');
 assert.equal(r.impactVerified,false);
});

test('23-78 per-revision editors survive round trip and stay out of legacy versions',()=>{
 const p=base();
 const next=appendNotebook(p,entry('old',3,'reopen',{editorLabel:'local-B',evidence:[ev('extra')]}),opts);
 const history=reviewNotebook(JSON.parse(JSON.stringify(next)),opts).records[0].versions;
 assert.deepEqual(history.map(v=>v.editorLabel),[undefined,undefined,'local-B']);
 for(const editorLabel of [null,'',' a','x'.repeat(81),'x\ny']){
  assert.throws(()=>appendNotebook(p,entry('old',3,'reopen',{editorLabel,evidence:[ev('extra')]}),opts));
 }
 const [fixture]=eventContributionFixture();
 for(const e of fixture.entries)e.editorLabel='reviewer-'+e.version;
 const result=reviewNotebook(fixture,opts);
 assert.ok(result.records.flatMap(r=>r.versions).every(v=>v.editorLabel==='reviewer-'+v.version));
});
import {notebookFollowupOverview} from '../src/analysis/phase2-event-notebook.mjs';
function overviewFixture(){
 const {ref,record}=progressFixture(3,60);
 const input={ticker:'NDX',source:ref.source,through:ref.rows.at(-1).date,segments:[ref.rows]};
 const note={...record,id:'one',event:{...record.event,ticker:'NDX',id:'same-day'},status:'active'};
 note.versions[1].followRef.through=ref.rows[3].date;
 note.versions[1].recordedAt=opts.asOf;
 return {input,note};
}
test('overview separates occurrence from writing and pairs saved windows only with the correct event',()=>{
 const {input,note}=overviewFixture();
 const other={...note,id:'two',event:{...note.event,id:'different'},versions:[{recordedAt:opts.asOf}]};
 const [a,b]=notebookFollowupOverview([other,note],[input],opts).items;
 assert.deepEqual(a.windows.map(w=>w.sessions),[1,3,5,10,20,60]);
 assert.deepEqual(a.windows.filter(w=>w.saved).map(w=>w.sessions),[1,3]);
 assert.equal(b.created,opts.asOf);assert.equal(b.event.date,'2024-01-01');
 assert.equal(b.windows.some(w=>w.saved),false);assert.equal(b.windows.at(-1).date,input.through);
 assert.equal(a.state,'complete');
});
test('overview never crosses a disconnected segment or substitutes an index, source or event date',()=>{
 const {input,note}=overviewFixture(),rows=input.segments[0];
 const run=x=>notebookFollowupOverview([note],[{...input,...x}],opts).items[0];
 const gap=run({segments:[rows.slice(0,6),rows.slice(6)]});
 assert.equal(gap.state,'gap');assert.equal(gap.next,null);
 assert.deepEqual(gap.windows.map(x=>x.sessions),[1,3,5]);
 assert.equal(run({ticker:'SPX'}).state,'missing-index');
 assert.equal(run({segments:[rows.slice(1)]}).state,'missing-date');
 assert.equal(run({source:'changed'}).state,'conflict');
 assert.deepEqual(run({segments:[rows.slice(0,6)],through:rows[5].date}).next,{sessions:10,remaining:5});
 assert.throws(()=>run({segments:[rows,rows]}));
 assert.throws(()=>notebookFollowupOverview([note],[input],{...opts,consent:false}));
});

import {compareNotebookAlternatives} from '../src/analysis/phase2-event-notebook.mjs';
test('24-24 replay compares competing explanations only after both are declared',()=>{
 const a=create('alternative','2024-03-01');
 const one={...ev('a'),claimType:'hypothesis'};
 const two={...ev('b'),sourceUrl:one.sourceUrl,claimType:'hypothesis'};
 a.evidence=[one,{...ev('initial-b'),claim:two.claim,claimType:'opinion'}];
 const b=entry('alternative',2,'append',{evidence:[two]});
 const c=entry('alternative',3,'append',{evidence:[{...ev('result','contradicts'),claim:one.claim,claimType:'verification-result'}]});
 const {records}=reviewNotebook({format:emptyNotebook().format,entries:[a,b,c]},opts);
 const replay=through=>compareNotebookAlternatives(records,a.event,{through,consent:true});
 assert.equal(replay(1).options.length,1);assert.equal(replay(1).pair,null);
 assert.equal(replay(2).pair.left.status,'support');
 assert.equal(replay(2).pair.left.verification.length,0);
 const r=replay(3);
 assert.equal(r.pair.left.status,'mixed');assert.equal(r.pair.shared,1);assert.equal(r.pair.unique,3);
 assert.equal(r.pair.left.verification[0].id,'result');assert.equal(r.causalityVerified,false);
 assert.equal(r.pair.left.unknown,2);
 assert.equal(compareNotebookAlternatives(records,a.event,{}),null);
 assert.equal(compareNotebookAlternatives(records,{...a.event,ticker:'SPX'},opts),null);
 assert.throws(()=>replay(4));
 assert.throws(()=>compareNotebookAlternatives(records,a.event,{...opts,left:1,right:1}));
});

import {changeNotebookEventSource} from '../src/analysis/phase2-event-notebook.mjs';
import {currentEventSource,eventSources} from '../src/analysis/notebook-event-sources.mjs';
import {readFileSync as readStoredNotebook} from 'node:fs';
const fed='FRB/monetary20230920a',sep='FRB/fomcprojtabl20230920';
const onSameDay=()=>appendNotebook(appendNotebook(emptyNotebook(),create('fed','2023-09-20'),opts),create('sep','2023-09-20'),opts);
function connect(p,researchId,sourceId,operation='link',settings=opts,extra={}){
 const r=reviewNotebook(p,settings).records.find(x=>x.id===researchId);
 return changeNotebookEventSource(p,{researchId,sourceId,operation,version:r.versions.length,event:r.event,recordedAt:settings.asOf,...extra},settings);
}
const stored=name=>JSON.parse(readStoredNotebook(new URL('../docs/phase2/'+name+'-20261215.json',import.meta.url)));
test('23-75 all stored source identifiers match issuer calendars and precision',()=>{
 const statements=stored('fomc-source-samples').records,tables=stored('sep-policy-samples').projections;
 const dates=new Set([...statements.map(x=>x.publishedAt.slice(0,10)),...tables.map(x=>x.releaseDate)]);
 const available=[...dates].flatMap(date=>eventSources(create('x',date)));
 assert.equal(available.length,10);
 assert.equal(new Set(available.map(x=>x.sourceId)).size,10);
 for(const s of statements)assert.equal(available.find(x=>x.sourceUrl===s.statementUrl).publishedAt,s.publishedAt);
 for(const t of tables){
  const row=available.find(x=>x.sourceUrl===t.sourceUrl);
  assert.equal(row.date,t.releaseDate);assert.equal(row.publishedAt,null);
 }
});
test('23-75 two actual releases on one day remain distinct across edit, archive, unlink and re-link',()=>{
 const p=connect(connect(onSameDay(),'fed',fed),'sep',sep);
 const q=appendNotebook(p,entry('fed',3,'append',{recordedAt:opts.asOf,evidence:[ev('later')]}),opts);
 const historyOpts={consent:true,asOf:'2026-12-23T12:00:00Z'};
 const archive=buildNotebookHistoricalArchive(q,[{ticker:'NDX',through:'2026-12-22'}],historyOpts).archive;
 const restored=reviewNotebookHistoricalArchive(JSON.parse(JSON.stringify(archive)),historyOpts).archive.packet;
 const records=reviewNotebook(restored,opts).records;
 assert.deepEqual(records.map(r=>currentEventSource(r).sourceId),[fed,sep]);
 assert.deepEqual(records.map(r=>currentEventSource(r).candidateId),['event-fed','event-sep']);
 assert.throws(()=>connect(q,'fed',sep));
 assert.throws(()=>connect(q,'fed',sep,'unlink'));
 const next=connect(connect(q,'fed',fed,'unlink'),'fed',sep);
 const r=reviewNotebook(next,opts).records[0];
 assert.deepEqual(compareNotebookVersions(r,1,5).eventLinks.map(x=>[x.version,x.operation,x.sourceId]),[[2,'link',fed],[4,'unlink',fed],[5,'link',sep]]);
 assert.equal(currentEventSource(records[0]).sourceId,fed);
 assert.equal(r.evidence.length,2);
});
test('23-75 replay existing six policy studies against stored statement IDs without changing their earlier entries',()=>{
 const p=JSON.parse(readStoredNotebook(new URL('../docs/phase2/research/policy-alternatives-notebook-20261223.json',import.meta.url)));
 const settings={consent:true,asOf:'2026-12-23T12:00:00Z'};
 let next=p;
 const original=reviewNotebook(p,settings).records;
 assert.equal(original.length,6);
 for(const r of original){
  const evidence=r.evidence.find(v=>v.id==='announcement');
  const source=eventSources(r).find(s=>s.sourceUrl===evidence.sourceUrl);
  assert.equal(source.publishedAt,evidence.publishedAt);
  next=connect(next,r.id,source.sourceId,'link',settings);
 }
 assert.deepEqual(next.entries.slice(0,p.entries.length),p.entries);
 const {records}=reviewNotebook(JSON.parse(JSON.stringify(next)),settings);
 assert.equal(new Set(records.map(r=>currentEventSource(r).sourceId)).size,3);
 for(const [i,r] of records.entries()){
  const s=currentEventSource(r);
  assert.equal(s.date,original[i].event.date);assert.equal(s.ticker,original[i].event.ticker);
  assert.equal(s.sourceUrl,original[i].evidence.find(v=>v.id==='announcement').sourceUrl);
  assert.notEqual(s.date,r.versions.at(-1).recordedAt.slice(0,10));
 }
});
test('23-75 rejects moved links, stale edits, duplicate updates, date mismatch and changed source identity',()=>{
 const p=onSameDay(),q=connect(p,'fed',fed);
 for(const field of ['candidateId','ticker','date','sourceUrl','sourceId','researchId','publishedAt','operation','extra']){
  const bad=structuredClone(q);bad.entries.at(-1).eventRef[field]='different';
  assert.throws(()=>reviewNotebook(bad,opts));
 }
 assert.throws(()=>connect(p,'fed',fed,'link',opts,{version:2}));
 assert.throws(()=>connect(p,'fed',fed,'link',opts,{event:p.entries[1].event}));
 assert.throws(()=>connect(p,'fed','FRB/monetary20181219a'));
 assert.throws(()=>connect(q,'fed',fed));
 assert.throws(()=>reviewNotebook(q,{...opts,consent:false}));
});
test('23-75 declared sources stay local and cannot impersonate stored issuer releases',()=>{
 const x=create('other','2024-01-01');
 x.evidence=[{...ev('official'),officialRelease:true},ev('other'),{...ev('same'),officialRelease:true,sourceUrl:stored('fomc-source-samples').records[0].statementUrl}];
 const p=appendNotebook(emptyNotebook(),x,opts);
 assert.deepEqual(eventSources(x).map(s=>s.sourceId),['NOTE/official']);
 const view=reviewNotebook(connect(p,'other','NOTE/official'),opts);
 assert.equal(currentEventSource(view.records[0]).sourceVersion,'v1');
 assert.equal(view.modelEligible,false);assert.equal(view.sourceVerified,false);
});

import {makeNumberRegister,readNumberRegister,compareNumberRegister} from '../src/analysis/notebook-number-register.mjs';
test('23-68 registered original numbers survive observation and issuer revisions, preserving prior links',()=>{
 const a=connect(connect(onSameDay(),'fed',fed),'sep',sep);
 const saved=makeNumberRegister(a,opts);
 const next=connect(connect(a,'fed',fed,'unlink'),'fed',sep);
 const now=makeNumberRegister(next,opts);
 assert.deepEqual(now.numbers.map(n=>n.number),saved.numbers.map(n=>n.number));
 assert.equal(new Set(now.numbers.map(n=>n.number)).size,2);
 assert.deepEqual(now.numbers[0].sources.map(x=>x.sourceId),[fed,fed,sep]);
 const original=readNumberRegister(JSON.parse(JSON.stringify(saved)),opts);
 assert.deepEqual(original.packet,a);
 const diff=compareNumberRegister(original,next,opts);
 assert.equal(diff.consistent,true);
 assert.deepEqual(diff.rows.map(r=>r.status),['extended','same']);
 assert.equal(compareNumberRegister(now,a,opts).rows[0].status,'shorter');
 assert.throws(()=>readNumberRegister(saved,{...opts,consent:false}));
 for(const change of [r=>r.numbers.pop(),r=>r.numbers.reverse(),r=>r.numbers[0].sources=[],r=>r.numbers[0].number=r.numbers[1].number,r=>r.packet.entries[0].event.id='x']){
  const bad=structuredClone(saved);change(bad);assert.throws(()=>readNumberRegister(bad,opts));
 }
});
test('23-68 prior snapshot detects historical edits, missing events, ID reuse and same-day additions',()=>{
 const a=onSameDay(),saved=makeNumberRegister(a,opts);
 const changed=structuredClone(a);changed.entries[0].evidence[0].claim='changed';
 const r=compareNumberRegister(saved,changed,opts);
 assert.equal(r.consistent,false);assert.equal(r.rows[0].firstChanged,1);
 const changedId=structuredClone(a);changedId.entries[0].researchId='another';
 assert.equal(compareNumberRegister(saved,changedId,opts).rows[0].status,'reassigned');
 const moved=structuredClone(a);moved.entries[0].event.ticker='SPX';
 assert.equal(compareNumberRegister(saved,moved,opts).rows[0].status,'reassigned');
 const partial=structuredClone(a);partial.entries.shift();
 assert.equal(compareNumberRegister(saved,partial,opts).rows[0].status,'missing');
 const add=appendNotebook(a,create('third','2023-09-20'),opts);
 assert.equal(compareNumberRegister(saved,add,opts).rows[2].status,'added');
});
test('23-68 six permanent research numbers point to the original and revised entries of the pinned study',()=>{
 const settings={consent:true,asOf:'2026-12-24T00:00:00+09:00'};
 const load=name=>JSON.parse(readStoredNotebook(new URL('../docs/phase2/research/'+name+'.json',import.meta.url)));
 const p=load('policy-alternatives-notebook-20261223'),index=load('policy-research-numbers-20261224');
 assert.equal(index.rows.length,6);
 const saved=makeNumberRegister(p,settings);
 const initial=makeNumberRegister({...p,entries:p.entries.filter(e=>e.version===1)},settings);
 assert.ok(compareNumberRegister(initial,p,settings).rows.every(r=>r.status==='extended'));
 const expected=new Set();
 for(const {versions,...n} of index.rows){
  assert.deepEqual(n,saved.numbers.find(x=>x.number===n.number));
  assert.deepEqual(versions.map(x=>x.version),[1,2]);
  for(const v of versions){
   const e=p.entries[v.entry];
   assert.deepEqual([e.researchId,e.version,e.recordedAt],[n.researchId,v.version,v.recordedAt]);
   expected.add(v.entry);
  }
 }
 assert.equal(expected.size,p.entries.length);
});

import {eventResearchNumber,readEventResearchNumber,parseMarketEventResearchLink,marketEventResearchLink,findVisibleEventResearchNumber} from '../src/analysis/phase2-event-research-identity.mjs';
test('23-93 existing six event notebook numbers survive exact cross-screen identity encoding, including revisions',()=>{
 const packet=JSON.parse(readStoredNotebook(new URL('../docs/phase2/research/policy-alternatives-notebook-20261223.json',import.meta.url),'utf8'));
 const prior=JSON.parse(readStoredNotebook(new URL('../docs/phase2/research/policy-research-numbers-20261224.json',import.meta.url),'utf8'));
 const o={consent:true,asOf:'2026-12-24T00:00:00Z'},records=reviewNotebook(packet,o).records;
 assert.equal(records.length,6);
 for(const r of records){
  const fixed=prior.rows.find(x=>x.researchId===r.id);
  assert.equal(eventResearchNumber(r.event),fixed.number);
  assert.deepEqual(readEventResearchNumber(fixed.number),r.event);
  assert.equal(r.versions.length,2);
  const result=notebookReferenceRecall(records,r.event,o);
  assert.equal(result.eventResearchNumber,fixed.number);
  assert.ok(result.items.every(x=>x.eventResearchNumber===eventResearchNumber(x.event)));
  assert.equal(eventSourceReview(records,r.event,o).eventResearchNumber,fixed.number);
  assert.equal(notebookReferenceRecall(records,r.event).eventResearchNumber,undefined);
 }
});
test('23-93 shared market links support old links and exact new number; conflicting identities fail closed',()=>{
 const events=[
  {id:'DD-2024-01-05',kind:'decline',date:'2024-01-05',key:'NDX|DD-2024-01-05'},
  {id:'UP-2024-01-05',kind:'surge',date:'2024-01-05',key:'NDX|UP-2024-01-05'},
  {id:'MA-2024-01-05',kind:'weekly_below',date:'2024-01-05',key:'NDX|MA-2024-01-05'}
 ];
 for(const e of events){
  const number=eventResearchNumber({ticker:'NDX',id:e.id,date:e.date}),link=marketEventResearchLink('NDX',e),hash=link.split('#')[1],p=parseMarketEventResearchLink(hash);
  assert.equal(p.number,number);assert.equal(p.date,e.date);assert.equal(p.id,e.id);
  assert.equal(findVisibleEventResearchNumber(number,'NDX',events),e);
  assert.equal(findVisibleEventResearchNumber(number,'SPX',events),null);
  assert.equal(findVisibleEventResearchNumber(number,'NDX',events.filter(x=>x!==e)),null);
  const legacy=new URLSearchParams(hash);legacy.delete('number');assert.deepEqual(parseMarketEventResearchLink(legacy.toString()),p);
  for(const [key,value] of [['number',number.replace('NDX','SPX')],['mode','wrong'],['ticker','SPX'],['event','DD-2024-03-04']]){
   const bad=new URLSearchParams(hash);bad.set(key,value);assert.throws(()=>parseMarketEventResearchLink(bad.toString()));
  }
  assert.throws(()=>parseMarketEventResearchLink(hash+'&number='+encodeURIComponent(number)));
  assert.throws(()=>findVisibleEventResearchNumber(number,'NDX',[e,e]));
 }
 const complex={ticker:'NDX',date:'2024-01-05',id:'MAS-NDX-ma-pair-20/50-2024-01-05-up'};
 assert.deepEqual(readEventResearchNumber(eventResearchNumber(complex)),complex);
 assert.throws(()=>readEventResearchNumber(eventResearchNumber(complex).replace('%2F','%2f')));
 assert.throws(()=>readEventResearchNumber('EVR/NDX/2024-01-05/%bad'));
 assert.throws(()=>marketEventResearchLink('NDX',{...events[0],date:'2024-01-06'}));
 assert.equal(parseMarketEventResearchLink('#compose=12'),null);
});

test('23-178 new notebook declarations automatically compare with last process, keep pending across revisions and revoke',async()=>{
 const {notebookEvidenceReview}=await import('../src/analysis/phase2-notebook-evidence-review.mjs');
 const p=base(),event=reviewNotebook(p,opts).records.find(r=>r.id==='recent').event;
 const source={...ev('base-source'),indicatorId:null,observedDate:'2023-12-31'};
 const stages=Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]));
 stages.early={status:'hypothesis',note:'synthetic',evidenceIds:[source.id]};
 const packet={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[source],stages};
 const processRef={version:1,asOf:'2024-04-01T00:00:00Z',packet};
 const linked=attachNotebookProcess(p,{researchId:'recent',event,processRef,recordedAt:'2024-04-02T00:00:00Z'},opts);
 const {indicatorId,observedDate,...baseSource}=source;
 const inputs=[
  {...baseSource,id:'same',claimType:'opinion'},
  {...baseSource,id:'same-source-counter',stance:'contradicts'},
  {...baseSource,id:'other-source-counter',sourceUrl:'https://example.org/other',stance:'contradicts'},
  {...baseSource,id:'context',sourceVersion:'v2',stance:'context'},
  ev('domain'),
  {...ev('other-domain'),domainId:'R05'},
  {...baseSource,id:'time-different',sourceVersion:'v3',availableAt:'2024-01-02T00:00:00Z'}
 ];
 const added=appendNotebook(linked,entry('recent',3,'append',{recordedAt:'2024-04-03T00:00:00Z',evidence:inputs}),opts);
 const frozen=JSON.stringify(added),read=p=>notebookEvidenceReview(reviewNotebook(p,opts).records,{consent:true});
 const review=read(added);
 assert.equal(review.pendingCount,6);assert.equal(review.linkedCount,1);assert.equal(review.withoutBaseline,1);
 assert.deepEqual(review.rows.map(x=>x.status),['linked-declaration','source-stance-conflict','opposed-declaration','same-claim-context','domain-only','new-unlinked','same-claim-context']);
 assert.deepEqual(review.rows.map(x=>x.stages),[['early'],['early'],['early'],['early'],[],[],['early']]);
 assert.equal(review.rows[1].availableAt,null);assert.equal(review.automaticCausalAnalysis,false);assert.equal(review.sourceVerified,false);
 assert.equal(JSON.stringify(added),frozen);
 const revised=structuredClone(processRef);revised.version=2;revised.asOf='2024-04-04T00:00:00Z';
 revised.packet.evidence.push({...inputs[2],indicatorId:null,observedDate:'2023-12-31'});
 revised.packet.stages.early.evidenceIds.push(inputs[2].id);
 const newer=attachNotebookProcess(added,{researchId:'recent',event,processRef:revised,recordedAt:'2024-04-04T00:00:00Z'},opts);
 const next=read(newer);assert.equal(next.pendingCount,5);assert.equal(next.linkedCount,2);assert.equal(next.rows[2].baselineNotebookVersion,4);assert.equal(next.rows[2].status,'linked-declaration');
 assert.equal(next.rows[1].status,'source-stance-conflict');assert.equal(read(JSON.parse(JSON.stringify(newer))).pendingCount,5);
 const completed=appendNotebook(newer,entry('recent',5,'complete',{recordedAt:'2024-04-05T00:00:00Z'}),opts);
 assert.equal(read(completed).rows[1].recordStatus,'completed');
 assert.deepEqual(notebookEvidenceReview(reviewNotebook(completed,opts).records).rows,[]);
});
