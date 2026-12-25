import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSepEventStudy} from '../scripts/build-sep-event-followup-editions.mjs';
import {appendNotebook,changeNotebookEventSource,reviewNotebook} from '../src/analysis/phase2-event-notebook.mjs';
import {reviewLinkedOfficialSep,canRecordSepEventReview,sepEventReviewNote} from '../src/analysis/phase2-event-sep-followup.mjs';
import {eventSources} from '../src/analysis/notebook-event-sources.mjs';
import {restoreRevisionRows} from '../src/sync/event-revision-archive-store.mjs';
import {existingResearchCheckpoint} from '../src/analysis/phase2-event-archive-preservation.mjs';
const now='2026-12-25T00:00:00Z',opts={consent:true,asOf:now};
const make=()=>buildSepEventStudy(now);
const base=packet=>({...packet,entries:packet.entries.slice(0,2)});
test('actual preserved official source: explicit event-link, publisher-cutoff, unchanged baseline and automatic new-release reanalysis',async()=>{
 const p=await make(),b=base(p.packet),r=reviewNotebook(b,opts).records[0],prior=structuredClone(b);
 assert.ok(eventSources(r).some(x=>x.sourceId==='FRB/fomcprojtabl20260916'&&x.publishedAt==='2026-09-16T18:00:00Z'));
 assert.equal(reviewLinkedOfficialSep(r,{...opts,asOf:'2026-09-16T17:59:59Z'}).status,'no-approved-linked-source');
 const first=reviewLinkedOfficialSep(r,{...opts,asOf:'2026-12-09T18:59:59Z'});
 assert.equal(first.status,'baseline-only');assert.equal(first.snapshots.length,1);assert.equal(first.counts.up,0);assert.equal(first.counts.down,0);assert.equal(first.counts.same,24);assert.equal(first.counts.unavailable,1);
 const after=reviewLinkedOfficialSep(r,{...opts,asOf:'2026-12-09T19:00:00Z'});
 assert.equal(after.status,'reanalysed');assert.deepEqual(after.counts,{up:14,down:1,same:9,unavailable:1,centralChanged:19,rangeChanged:20});
 assert.deepEqual(after.rows.find(x=>x.metric==='federal_funds'&&x.target==='2027'),{metric:'federal_funds',target:'2027',before:{median:4.1,central:[3.6,4.4],range:[3.1,4.4]},after:{median:4.6,central:[4.6,4.9],range:[3.6,4.9]},delta:0.5,direction:'up',centralChanged:true,rangeChanged:true});
 assert.equal(after.rows.find(x=>x.metric==='core_pce'&&x.target==='longer-run').delta,null);
 assert.deepEqual(b,prior);assert.equal(after.modelEligible,false);assert.equal(after.firstAvailableVerified,false);assert.equal(after.marketCausalityVerified,false);
 assert.ok(sepEventReviewNote(after).includes('4.1%→4.6%'));
 assert.equal(canRecordSepEventReview(r,after),true);
});
test('no automatic analysis for missing consent, unlinked or different event/source/identity; unlink stops reanalysis',async()=>{
 const p=await make(),b=base(p.packet),r=reviewNotebook(b,opts).records[0];
 assert.equal(reviewLinkedOfficialSep(r,{...opts,consent:false}).status,'consent-required');
 assert.equal(reviewLinkedOfficialSep(reviewNotebook({...b,entries:b.entries.slice(0,1)},opts).records[0],opts).status,'no-linked-source');
 for(const change of [{event:{...r.event,date:'2026-12-09'}},{id:'another'},{event:{...r.event,id:'different'}}]){
  assert.equal(reviewLinkedOfficialSep({...r,...change},opts).status,'no-approved-linked-source');
 }
 const unlinked=changeNotebookEventSource(b,{researchId:r.id,event:r.event,version:2,sourceId:'FRB/fomcprojtabl20260916',operation:'unlink',recordedAt:now},opts);
 assert.equal(reviewLinkedOfficialSep(reviewNotebook(unlinked,opts).records[0],opts).status,'no-linked-source');
});
test('actual source-based research editions append and restore exact previous source and auto analysis; duplicate note barred',async()=>{
 const p=await make(),r=reviewNotebook(p.packet,opts).records[0],review=reviewLinkedOfficialSep(r,opts);
 assert.equal(p.priorCheckpoint.count,2);assert.equal(p.checkpoint.count,3);
 assert.equal(r.versions[2].noteRef.text,sepEventReviewNote(review));assert.equal(canRecordSepEventReview(r,review),false);
 assert.equal(r.status,'active');assert.equal(r.versions[0].evidence[0].availableAt,null);assert.equal(r.versions[1].eventRef.date,'2026-09-16');
 const restored=await restoreRevisionRows(p.rows,{...opts,archiveId:'official-sep-event-followup-20260916',owner:'owner-placeholder',checkpoint:p.checkpoint});
 assert.deepEqual(restored.packet,p.packet);
});
test('completed research state is preserved when an explicit automatic review note is appended',async()=>{
 const p=await make(),b=base(p.packet),r=reviewNotebook(b,opts).records[0],common={researchId:r.id,recordedAt:now,event:null,title:null,evidence:[],relatedId:null};
 const completed=appendNotebook(b,{...common,version:3,action:'complete',reason:'연구 완료 선언'},opts);
 const c=reviewNotebook(completed,opts).records[0],review=reviewLinkedOfficialSep(c,opts);
 const next=appendNotebook(completed,{...common,version:4,action:'annotate',reason:'후속 자료 자동 분석 보존',noteRef:{kind:'analysis-opinion',text:sepEventReviewNote(review),domainId:'R02'}},opts);
 assert.equal(reviewNotebook(next,opts).records[0].status,'completed');assert.deepEqual(next.entries.slice(0,3),completed.entries);
});

test('independently recorded exact actual TEST checkpoint restores three editions, rejects valid older prefix',async()=>{
 const p=await buildSepEventStudy('2026-12-25T02:02:18.753Z'),checkpoint=existingResearchCheckpoint('official-sep-event-followup-20260916');
 assert.deepEqual(p.checkpoint,checkpoint);
 const options={consent:true,asOf:'2026-12-25T02:02:18.753Z',archiveId:'official-sep-event-followup-20260916',owner:'owner-placeholder',checkpoint};
 assert.equal((await restoreRevisionRows(p.rows,options)).count,3);
 await assert.rejects(restoreRevisionRows(p.rows.slice(0,2),options));
});

import {reviewPrivateSepEventReference,privateSepEventReferenceLink,parsePrivateSepEventReferenceLink,SEP_EVENT_ARCHIVE_ID,SEP_EVENT_RESEARCH_NUMBER} from '../src/analysis/phase2-private-sep-event-reference.mjs';
test('actual retained SEP checkpoint offers the same exact private number, not a pre-existing historical forecast',async()=>{
 const now='2026-12-25T02:02:18.753Z',p=await buildSepEventStudy(now),checkpoint=existingResearchCheckpoint(SEP_EVENT_ARCHIVE_ID);
 const restored=await restoreRevisionRows(p.rows,{archiveId:SEP_EVENT_ARCHIVE_ID,owner:'owner-placeholder',checkpoint,consent:true,asOf:now});
 const r=reviewPrivateSepEventReference(restored,{asOf:now,now});
 assert.equal(r.record.number,SEP_EVENT_RESEARCH_NUMBER);assert.equal(r.versions.length,3);
 assert.equal(r.source.url,'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm');
 assert.deepEqual(r.versions.map(v=>v.hash),p.rows.map(v=>v.row_hash));
 assert.equal(r.globalRegistryVerified,false);assert.equal(r.modelEligible,false);
 const old=reviewPrivateSepEventReference(restored,{asOf:'2026-12-09T19:00:00Z',now});
 assert.equal(old.status,'not-yet-recorded');assert.equal(old.record,null);assert.deepEqual(old.versions,[]);
 assert.throws(()=>reviewPrivateSepEventReference(restored,{asOf:'2026-12-26T00:00:00Z',now}));
 const wrong=structuredClone(restored);wrong.archive.rows[2].hash='0'.repeat(64);
 assert.throws(()=>reviewPrivateSepEventReference(wrong,{asOf:now,now}));
 assert.equal(parsePrivateSepEventReferenceLink(privateSepEventReferenceLink(now).split('#')[1]),now);
 assert.equal(parsePrivateSepEventReferenceLink('#ticker=NDX'),null);
 assert.throws(()=>parsePrivateSepEventReferenceLink('#privateSepResearch=2026-02-30T00%3A00%3A00Z'));
 assert.throws(()=>parsePrivateSepEventReferenceLink('#privateSepResearch='+encodeURIComponent(now)+'&privateSepResearch='+encodeURIComponent(now)));
});
