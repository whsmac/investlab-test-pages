import test from 'node:test';import assert from 'node:assert/strict';
import {BLOOMBERG_SOURCES,automaticGate,reviewCollectionPacket} from '../src/analysis/phase2-institution-collection.mjs';
const source={id:'fixture',groupId:'fixture-group',name:'synthetic',sourceUrl:'https://example.org/',cadence:'weekly',rights:'authorized',route:'official-feed',permissionRef:'synthetic permission',paid:false,paidApproved:false};
const job={id:'job',sourceId:'fixture',documentKey:'report-v1',title:'fixture report',publishedAt:null,sourceUrl:'https://example.org/report',needed:'PDF',purpose:'market research',priority:'high'};
const e=(n,kind,versionRef=null)=>({id:'e'+n,jobId:'job',at:'2024-01-'+String(n).padStart(2,'0')+'T00:00:00Z',kind,reason:'fixture '+kind,versionRef});
const view=(events=[],opts={})=>reviewCollectionPacket({format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs:[job],events,...opts},{consent:true,asOf:'2024-02-01T00:00:00Z'});
test('mandatory Bloomberg four categories in one group, all rights blocked by default',()=>{const r=view();assert.equal(BLOOMBERG_SOURCES.length,4);assert.equal(r.registeredGroupCount,2);assert.equal(r.registeredSourceCount,5);assert.ok(BLOOMBERG_SOURCES.every(s=>!automaticGate(s).allowed));assert.equal(r.registryComplete,false);assert.equal(r.manualRequests.length,0);});
test('retry before important manual request; normal priority silent and no-new distinct',()=>{assert.equal(view([e(1,'transient-failure')]).manualRequests.length,0);const r=view([e(1,'transient-failure'),e(2,'transient-failure')]);assert.equal(r.manualRequests[0].manualRequest.requestId,'REQ-job');assert.equal(view([e(1,'transient-failure'),e(2,'transient-failure')],{jobs:[{...job,priority:'normal'}]}).manualRequests.length,0);assert.equal(view([e(1,'no-new-release')]).results[0].state,'no-new-release');});
test('unverified rights and unapproved payment block automatic events; rights block can request manual',()=>{const s={...source,rights:'unverified'};assert.throws(()=>view([e(1,'auto-acquired','v1')],{sources:[s]}));assert.equal(view([e(1,'rights-blocked')],{sources:[s]}).manualRequests.length,1);assert.equal(automaticGate({...source,paid:true}).allowed,false);});
test('manual and automatic submission end duplicate request, verification tied to exact version',()=>{const events=[e(1,'transient-failure'),e(2,'transient-failure'),e(3,'manual-submitted','v1')];assert.equal(view(events).results[0].state,'review-pending');assert.equal(view(events).manualRequests.length,0);assert.throws(()=>view([...events,e(4,'verified','wrong')]));assert.equal(view([...events,e(4,'verified','v1')]).localReviewCompleteCount,1);assert.equal(view([...events,e(4,'rejected','v1')]).manualRequests.length,1);assert.equal(view([e(1,'transient-failure'),e(2,'transient-failure'),e(3,'auto-acquired','v2')]).manualRequests.length,0);});
test('duplicate source report and conflicting events rejected; future status excluded',()=>{assert.throws(()=>view([],{jobs:[job,{...job,id:'other'}]}));assert.throws(()=>view([e(1,'transient-failure'),{...e(1,'transient-failure'),id:'other'}]));const r=view([{...e(1,'rights-blocked'),at:'2025-01-01T00:00:00Z'}]);assert.equal(r.results[0].state,'not-checked');assert.equal(r.independentVerifiedCount,0);assert.equal(r.notificationEnabled,false);});

import {reviewFedStatus} from '../src/analysis/phase2-institution-collection.mjs';
test('Fed status is metadata only; consent, timestamps and source identity validated',()=>{
 const at='2024-01-02T00:00:00Z';
 const sources=['fed-monetary','fed-speeches','fed-notes'].map(sourceId=>({sourceId,lastAt:null,lastStatus:'not-checked',observedDocuments:0,requestState:'eligible',nextEligibleAt:null}));
 const packet={format:'INVESTLAB_FED_STATUS_V1',asOf:at,sources,independentlyVerified:false,modelEligible:false};
 const opt={consent:true,asOf:at};
 assert.equal(reviewFedStatus(packet,opt).sources.length,3);
 assert.equal(reviewFedStatus(packet,opt).modelEligible,false);
 assert.throws(()=>reviewFedStatus(packet,{...opt,consent:false}));
 assert.throws(()=>reviewFedStatus({...packet,modelEligible:true},opt));
 assert.throws(()=>reviewFedStatus({...packet,sources:[sources[0],sources[0],sources[2]]},opt));
 assert.throws(()=>reviewFedStatus({...packet,sources:[{...sources[0],requestState:'manual-review-required'},...sources.slice(1)]},opt));
 assert.throws(()=>reviewFedStatus({...packet,asOf:'2024-01-03T00:00:00Z'},opt));
});

test('residual 92: registry expands with distinct source/group identities without claiming collected forecasts',()=>{
 const sources=Array.from({length:500},(_,i)=>({...source,id:'s'+i,groupId:'g'+Math.floor(i/2),name:'synthetic '+i,rights:'unverified',route:'none',permissionRef:null}));
 const jobs=[{...job,sourceId:'s0'},{...job,id:'job2',sourceId:'s2',documentKey:'report-v2'}];
 const r=view([],{sources,jobs});assert.equal(r.registeredSourceCount,504);assert.equal(r.registeredGroupCount,251);
 assert.equal(r.localReviewCompleteCount,0);assert.equal(r.independentVerifiedCount,0);assert.ok(r.results.every(x=>x.state==='not-checked'));
 assert.equal(r.automaticTransportEnabled,false);assert.throws(()=>view([],{sources:[...sources,{...sources[0],id:'overflow'}],jobs}));
 assert.throws(()=>view([],{sources,jobs:[jobs[0],{...jobs[0],id:'other',sourceId:'s1'}]}));
});
test('residual 92: separately identified revisions and PDF/web filing requests remain metadata only',()=>{
 const jobs=[{...job,needed:'PDF'},{...job,id:'job2',documentKey:'report-v2',needed:'web'},{...job,id:'job3',documentKey:'filing-1',needed:'filing'}];
 const r=view([e(1,'auto-acquired','v1'),e(2,'verified','v1'),{...e(3,'manual-submitted','v2'),jobId:'job2'}],{jobs});
 assert.deepEqual(r.results.map(x=>x.state),['verified','review-pending','not-checked']);
 assert.equal(r.localReviewCompleteCount,1);assert.equal(r.independentVerifiedCount,0);assert.equal(r.automaticTransportEnabled,false);
 assert.throws(()=>view([e(1,'auto-acquired','v1'),e(2,'verified','v1'),e(3,'auto-acquired','v2')],{jobs}));
});

test('residual 93: retained versions and rolling seven-day acquisition counts by group',()=>{
 const jobs=[job,{...job,id:'manual',documentKey:'v2'},{...job,id:'rejected',documentKey:'v3'},{...job,id:'future',documentKey:'v4'}];
 const events=[e(25,'auto-acquired','v1'),e(26,'verified','v1'),{...e(27,'manual-submitted','v2'),jobId:'manual'},{...e(28,'manual-submitted','v3'),jobId:'rejected'},{...e(29,'rejected','v3'),jobId:'rejected'},{...e(30,'auto-acquired','v4'),jobId:'future',at:'2024-02-02T00:00:00Z'}];
 const r=view(events,{jobs}),s=r.collectionSummary;
 assert.equal(s.recentFrom,'2024-01-25T00:00:00.000Z');
 assert.deepEqual([s.automaticCount,s.manualCount,s.recentCount,s.reviewPendingCount,s.reviewCompleteCount,s.manualRequestCount],[1,1,1,1,1,1]);
 assert.equal(s.latest.id,'manual');assert.equal(s.groups.find(g=>g.groupId==='fixture-group').latest.id,'manual');
 assert.equal(s.groups.find(g=>g.groupId==='bloomberg').latest,null);assert.equal(s.independentlyVerified,false);
 assert.equal(r.results.find(x=>x.id==='rejected').acquiredAt,null);
 assert.equal(r.results.find(x=>x.id==='future').acquiredAt,null);
});
test('residual 93: acquisition cannot predate a known publication instant; rejected material never counted',()=>{
 assert.throws(()=>view([e(1,'auto-acquired','v1')],{jobs:[{...job,publishedAt:'2024-01-02T00:00:00Z'}]}));
 const r=view([e(1,'manual-submitted','v1'),e(2,'rejected','v1'),e(3,'manual-submitted','v2')]);
 assert.equal(r.collectionSummary.manualCount,1);assert.equal(r.collectionSummary.latest.acquiredAt,'2024-01-03T00:00:00Z');assert.equal(r.collectionSummary.manualRequestCount,0);
});


test('595: explicit nonpublication evidence is scoped, dated, separate from lack of acquisition and superseded by later evidence',()=>{
 const n={...e(2,'explicit-nonpublication'),evidence:{sourceUrl:job.sourceUrl,quote:'synthetic explicit statement: report not published as of this date'}};
 assert.equal(view().results[0].nonpublicationEvidence,null);assert.equal(view([e(1,'no-new-release')]).results[0].nonpublicationEvidence,null);
 const r=view([n]);assert.equal(r.results[0].state,'explicit-nonpublication');assert.equal(r.results[0].nonpublicationEvidence.at,n.at);assert.equal(r.results[0].independentlyVerified,false);assert.equal(r.collectionSummary.manualCount,0);
 assert.throws(()=>view([{...n,evidence:{...n.evidence,sourceUrl:'https://example.org/wrong'}}]));assert.throws(()=>view([{...n,evidence:{...n.evidence,quote:''}}]));
 assert.throws(()=>view([n],{jobs:[{...job,publishedAt:e(1,'no-new-release').at}]}));assert.throws(()=>view([{...n,versionRef:'v1'}]));
 assert.equal(view([{...n,at:'2025-01-01T00:00:00Z'}]).results[0].state,'not-checked');
 assert.equal(view([n,e(3,'manual-submitted','v1')]).results[0].nonpublicationEvidence,null);
 assert.equal(view([n,e(3,'no-new-release')]).results[0].nonpublicationEvidence,null);
 assert.throws(()=>view([e(1,'manual-submitted','v1'),n]));
});

test('899 current job universe and past declared status entries reconcile without future or rejected retention',()=>{
 const jobs=[job,{...job,id:'empty',documentKey:'v2'},{...job,id:'blocked',documentKey:'v3'},{...job,id:'rejected',documentKey:'v4'}];
 const events=[e(1,'manual-submitted','v1'),e(2,'rejected','v1'),e(3,'manual-submitted','v2'),e(4,'verified','v2'),{...e(5,'rights-blocked'),jobId:'blocked'},{...e(6,'manual-submitted','v4'),jobId:'rejected'},{...e(7,'rejected','v4'),jobId:'rejected'},{...e(8,'manual-submitted','future'),jobId:'empty',at:'2024-02-02T00:00:00Z'}];
 const r=view(events,{jobs}),s=r.collectionSummary;
 assert.deepEqual([s.requestCount,s.checkedRequestCount,s.retainedRequestCount,s.eventCount],[4,3,1,7]);
 assert.deepEqual([s.stateCounts.verified,s.stateCounts['not-checked'],s.stateCounts['rights-blocked'],s.stateCounts.rejected],[1,1,1,1]);
 assert.deepEqual([s.eventCounts['manual-submitted'],s.eventCounts.rejected,s.eventCounts.verified],[3,2,1]);
 assert.equal(Object.values(s.stateCounts).reduce((a,b)=>a+b,0),4);assert.equal(Object.values(s.eventCounts).reduce((a,b)=>a+b,0),7);
 assert.equal(s.groups.find(g=>g.groupId==='bloomberg').requestCount,0);assert.equal(s.groups.reduce((n,x)=>n+x.eventCount,0),s.eventCount);
 assert.equal(r.independentVerifiedCount,0);assert.equal(r.automaticTransportEnabled,false);
});

test('repeat of an old version at the weekly boundary is retained but not new',()=>{
 const events=[e(25,'manual-submitted','v1'),e(26,'rejected','v1'),e(27,'auto-acquired','v1'),e(28,'verified','v1')];
 const x=view(events.reverse()),s=x.collectionSummary;
 assert.equal(x.results[0].firstSubmittedAt,e(25).at);assert.equal(x.results[0].resubmissions,1);
 for(const g of [s,s.groups.find(a=>a.groupId==='fixture-group')]){
  assert.equal(g.recentCount,0);assert.equal(g.priorVersionResubmitted,1);
  assert.equal(g.recentSubmissions,1);assert.equal(g.automaticCount,1);
  assert.equal(g.latest.acquiredAt,e(27).at);
 }
});
test('new versions, same-week retries, and identical version labels on different jobs',()=>{
 const events=[e(5,'auto-acquired','v1'),e(6,'rejected','v1'),e(26,'manual-submitted','v2'),e(27,'rejected','v2'),e(28,'manual-submitted','v2'),
  {...e(29,'auto-acquired','v1'),jobId:'second',at:'2024-02-01T00:00:00Z'}];
 const s=view(events,{jobs:[job,{...job,id:'second',documentKey:'other'}]}).collectionSummary;
 assert.equal(s.recentCount,2);assert.equal(s.recentSubmissions,2);assert.equal(s.priorVersionResubmitted,0);
});
test('rejection clears retained counts and a future retry is not visible',()=>{
 const r=view([e(26,'manual-submitted','v'),e(29,'rejected','v'),{...e(30,'manual-submitted','v'),at:'2024-02-01T00:00:01Z'}]);
 assert.equal(r.results[0].firstSubmittedAt,null);assert.equal(r.collectionSummary.recentSubmissions,0);
 assert.equal(r.collectionSummary.priorVersionResubmitted,0);
});

test('latest group activity retains simultaneous requests independently of retained versions',()=>{
 const jobs=[job,{...job,id:'b',documentKey:'b'},{...job,id:'c',documentKey:'c'}];
 const events=[e(1,'auto-acquired','v1'),{...e(2,'rights-blocked'),jobId:'c'},
  {...e(3,'transient-failure'),jobId:'b',at:e(2,'transient-failure').at},
  {...e(4,'manual-submitted','v2'),jobId:'c',at:'2024-02-02T00:00:00Z'}];
 const [group,empty]=view(events.reverse(),{jobs}).collectionSummary.groups;
 assert.equal(group.latest.id,'job');
 assert.deepEqual(group.lastUpdates.map(x=>[x.id,x.state]),[['b','retry-pending'],['c','rights-blocked']]);
 assert.equal(group.manualRequestCount,1);
 assert.deepEqual(empty.lastUpdates,[]);
});
test('a rejected delivery does not carry a previous transport failure into a new retry',()=>{
 for(const kind of ['manual-submitted','auto-acquired']){
  const received=[e(1,'transient-failure'),e(2,kind,'v1')];
  const pending=view(received).results[0];
  assert.equal(pending.attempts,0);
  assert.equal(pending.lastFailureReason,null);
  const retry=[...received,e(3,'rejected','v1'),e(4,'transient-failure')];
  const first=view(retry);
  assert.equal(first.results[0].state,'retry-pending');
  assert.equal(first.results[0].eventCounts['transient-failure'],2);
  assert.equal(first.manualRequests.length,0);
  const again=view([...retry,e(5,'transient-failure'),e(6,'transient-failure')]);
  assert.equal(again.manualRequests.length,1);
  assert.equal(again.results[0].attempts,3);
  assert.equal(again.notificationEnabled,false);
 }
});
test('a rights block is reported separately from temporary download errors',()=>{
 const r=view([e(1,'transient-failure'),e(2,'rights-blocked')]);
 assert.equal(r.results[0].attempts,0);
 assert.equal(r.manualRequests.length,1);
 assert.equal(r.results[0].eventCounts['transient-failure'],1);
});

test('21-6 transport failures retain their own resolution after rejection and a new failure',()=>{
 const history=[e(1,'transient-failure'),e(2,'transient-failure'),e(3,'manual-submitted','v1'),
  e(4,'rejected','v1'),e(5,'transient-failure'),e(6,'auto-acquired','v2'),e(7,'rejected','v2'),e(8,'transient-failure')];
 const r=view(history.reverse());
 assert.deepEqual(r.results[0].failureHistory.map(x=>[x.failures,x.outcome,x.versionRef]),[[2,'manual-submitted','v1'],[1,'auto-acquired','v2'],[1,null,null]]);
 assert.equal(r.results[0].state,'retry-pending');
 assert.equal(r.manualRequests.length,0);
});
test('21-6 no release and access denial never count as acquired and later retries are excluded',()=>{
 const r=view([e(1,'transient-failure'),e(2,'no-new-release'),e(3,'transient-failure'),e(4,'rights-blocked'),
  {...e(5,'manual-submitted','later'),at:'2024-02-02T00:00:00Z'}]);
 assert.deepEqual(r.results[0].failureHistory.map(x=>x.outcome),['no-new-release','rights-blocked']);
 assert.equal(r.results[0].failureHistory[1].endedAt,e(4).at);
 assert.equal(r.manualRequests.length,1);
 assert.equal(r.collectionSummary.retainedRequestCount,0);
});

test('21-7 only unresolved high priority runs qualify, a registered version cancels the request',()=>{
 const failures=[e(1,'transient-failure'),e(2,'transient-failure')];
 const result=view(failures).missingReports;
 assert.equal(result.length,1);
 assert.deepEqual(result[0],{requestId:'REQ-job',title:job.title,sourceName:source.name,publishedAt:null,lastAttemptAt:failures[1].at,count:2,reason:failures[1].reason,purpose:job.purpose,needed:job.needed});
 for(const events of [[failures[0]],[e(1,'rights-blocked')],[...failures,e(3,'manual-submitted','v')],[...failures,e(3,'auto-acquired','v')],[...failures,e(3,'no-new-release'),e(4,'transient-failure')]]){
  assert.deepEqual(view(events).missingReports,[]);
 }
 assert.deepEqual(view(failures,{jobs:[{...job,priority:'normal'}]}).missingReports,[]);
});
test('21-7 do not count pre-release or future failures, even in reverse input order',()=>{
 const events=[e(3,'transient-failure'),e(2,'transient-failure'),e(1,'transient-failure')];
 const jobs=[{...job,publishedAt:events[1].at}];
 assert.equal(view(events,{jobs}).missingReports[0].count,2);
 const packet={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs,events};
 assert.deepEqual(reviewCollectionPacket(packet,{asOf:events[1].at,consent:true}).missingReports,[]);
});

import {watchFields,watchFormat,readWatchlist,watchRows,watchSource} from '../src/analysis/institution-watchlist.mjs';
const watchItem={id:source.id,name:source.name,groupId:source.groupId,sourceUrl:source.sourceUrl,cadence:source.cadence,paid:false,fields:[...watchFields],enabled:true};
const watch=(items=[watchItem])=>({format:watchFormat,items});
test('21-2 nine fields, capacity and no implicit transport grants',()=>{
 assert.equal(watchFields.length,9);
 const items=Array.from({length:500},(_,i)=>({...watchItem,id:'src'+i,name:'source '+i,fields:[watchFields[i%9]],paid:i%3===0}));
 const list=readWatchlist(watch(items));
 const rows=watchRows(list,view());
 assert.equal(rows.length,500);
 assert.ok(rows.slice(0,333).every(x=>!x.paid));
 assert.ok(rows.every(x=>!x.automatic&&!automaticGate(watchSource(x)).allowed));
 assert.equal(watchFields.reduce((n,field)=>n+watchRows(list,view(),{field}).length,0),500);
 assert.throws(()=>readWatchlist(watch([...items,watchItem])),/500/);
 assert.equal(watchRows(list,view(),{query:'src499'})[0].id,'src499');
});
test('21-2 rejects duplicate sources, private URL components and permission claims',()=>{
 for(const patch of [{rights:'authorized'},{paidApproved:true},{route:'official-api'},{fields:[]},{fields:['unknown']},
  {fields:[watchFields[0],watchFields[0]]},{enabled:'false'},{sourceUrl:'https://user@example.org/'},{sourceUrl:'https://example.org/?session=1'}]){
  assert.throws(()=>readWatchlist(watch([{...watchItem,...patch}])));
 }
 assert.throws(()=>readWatchlist(watch([watchItem,{...watchItem,id:'new',sourceUrl:'https://EXAMPLE.org'}])),/이미/);
 assert.throws(()=>readWatchlist(watch([watchItem,{...watchItem,name:'another'}])),/이미/);
});
test('27-28/30 personal selections separate from source data, manual review only for matching unresolved records',()=>{
 const errors=[e(1,'transient-failure'),e(2,'transient-failure')];
 const review=view(errors),before=structuredClone(review);
 const list=readWatchlist(watch());
 assert.equal(watchRows(list,review)[0].manual[0].id,job.id);
 for(const patch of [{groupId:'other'},{paid:true},{name:'other'},{sourceUrl:'https://example.org/new'},{cadence:'monthly'}]){
  const [row]=watchRows(watch([{...watchItem,...patch}]),review);
  assert.equal(row.conflict,true);assert.equal(row.manual.length,0);
 }
 assert.equal(watchRows(list,view([...errors,e(3,'manual-submitted','v')]))[0].manual.length,0);
 list.items[0].enabled=false;
 const restored=readWatchlist(JSON.parse(JSON.stringify(list)));
 assert.deepEqual(watchRows(restored,review),[]);
 assert.equal(watchRows(restored,review,{includeInactive:true})[0].manual.length,0);
 assert.deepEqual(review,before);
 assert.equal(watchItem.enabled,true);
});

import {stageManualSource} from '../src/analysis/institution-manual-intake.mjs';
test('21-8 local evidence marks review pending only, duplicate renamed file bound to earlier job',async()=>{
 const events=[e(1,'transient-failure'),e(2,'transient-failure')];
 const another={...job,id:'second',documentKey:'report-2'};
 const data={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs:[job,another],events:[...events,...events.map(x=>({...x,id:x.id+'b',jobId:another.id}))]};
 const opts={consent:true,asOf:'2024-02-01T00:00:00Z'};
 const pdf=new File(['%PDF-1.5 synthetic'],'private.pdf',{type:'application/pdf'});
 const next=await stageManualSource(data,job.id,pdf,opts);
 assert.equal(data.events.length,4);
 assert.equal(next.events.length,5);
 assert.doesNotMatch(JSON.stringify(next),/private\.pdf|%PDF/);
 const r=reviewCollectionPacket(next,opts);
 assert.equal(r.results[0].state,'review-pending');
 assert.equal(r.results[0].independentlyVerified,false);
 assert.equal(r.missingReports.length,1);
 await assert.rejects(stageManualSource(next,another.id,new File([pdf],'renamed.pdf',{type:pdf.type}),opts),/REQ-job/);
 await assert.rejects(stageManualSource(next,job.id,pdf,opts),/등록 상태/);
});
test('21-8 no consent, blocked, future record, or incorrect bytes cannot resolve a job',async()=>{
 const data={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs:[job],events:[e(1,'transient-failure'),e(2,'transient-failure')]};
 const opts={consent:true,asOf:'2024-01-03T00:00:00Z'};
 const pdf=new File(['%PDF-1.5 test'],'private.pdf',{type:'application/pdf'});
 await assert.rejects(stageManualSource(data,job.id,pdf,{...opts,consent:false}));
 await assert.rejects(stageManualSource({...data,events:[e(1,'rights-blocked')]},job.id,pdf,opts),/이용권한/);
 await assert.rejects(stageManualSource({...data,events:[...data.events,e(4,'manual-submitted','later')]},job.id,pdf,opts),/이후/);
 await assert.rejects(stageManualSource(data,job.id,new File(['invalid'],'photo.png',{type:'image/png'}),opts),/불일치/);
 assert.equal(data.events.length,2);
});

import {retainedReportIdentity,retainedReportUrlCandidates,retainedReportIdentitySummary} from '../src/analysis/phase2-retained-report-identity.mjs';
import {HANSUK_REPORT_COMPLETE} from '../src/analysis/phase2-hansuk-report-complete-20261225.mjs';
import {HANSUK_REPORT_MUSE} from '../src/analysis/phase2-hansuk-report-muse-20261225.mjs';
test('23-182 actual retained report receipts canonicalize exact hashes, without counting duplicate receipt as new evidence',()=>{
 assert.deepEqual(retainedReportIdentitySummary(),{receipts:48,uniqueFiles:29,duplicateReceipts:19,originalListNumbers:26,rightsVerified:false,modelEligible:false});
 for(const f of HANSUK_REPORT_COMPLETE.files){
  assert.equal(retainedReportIdentity(f.sha256).number,f.number);
  assert.equal(retainedReportIdentity(f.sha256).part,f.part);
  assert.ok(retainedReportUrlCandidates(f.url).some(d=>d.number===f.number&&d.part===f.part));
 }
 for(const f of HANSUK_REPORT_MUSE.files){
  assert.equal(retainedReportIdentity(f.sha256).receipts,f.priorShaMatches?2:1);
 }
 const ing=HANSUK_REPORT_COMPLETE.files.find(f=>f.number===13),full=HANSUK_REPORT_MUSE.files.find(f=>f.number===13);
 assert.equal(retainedReportIdentity(ing.sha256).edition,'historical-summary');
 assert.equal(retainedReportIdentity(full.sha256).edition,'current');
 assert.ok(retainedReportUrlCandidates(ing.url).every(d=>d.edition==='historical-summary'));
 assert.equal(retainedReportIdentity('0'.repeat(64)),null);
 assert.deepEqual(retainedReportUrlCandidates(ing.url+'?unverified=1'),[]);
 assert.deepEqual(retainedReportUrlCandidates(null),[]);
});

test('cross-request imported equal SHA declarations preserve history without counting double evidence',()=>{
 const hash=HANSUK_REPORT_COMPLETE.files[0].sha256;
 const other={...job,id:'other',sourceId:'other-source',documentKey:'other-report'};
 const jobs=[other,job],sources=[source,{...source,id:'other-source',groupId:'other-group'}];
 const events=[e(25,'manual-submitted','sha256:'+hash),e(26,'verified','sha256:'+hash),{...e(27,'manual-submitted',hash.toUpperCase()),jobId:'other'},{...e(28,'verified',hash.toUpperCase()),jobId:'other'}];
 const input={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources,jobs,events};
 const before=JSON.stringify(input);const r=reviewCollectionPacket(input,{consent:true,asOf:'2024-02-01T00:00:00Z'});
 assert.equal(JSON.stringify(input),before);
 assert.equal(r.localReviewCompleteCount,2); // request review declarations, not distinct files
 assert.deepEqual(r.fileIdentitySummary,{declaredHashes:1,duplicateRequests:1,unidentifiedRequests:0,reviewedDeclaredHashes:1});
 assert.deepEqual(r.results.find(x=>x.id==='other').duplicateReference,{referenceJobId:'job',sha256:hash});
 assert.equal(r.results.find(x=>x.id==='job').duplicateReference,null);
 assert.equal(r.collectionSummary.eventCount,4);
 assert.equal(r.independentVerifiedCount,0);assert.equal(r.modelEligible,false);
 const reordered=view([...events].reverse(),{sources,jobs:[job,other]});
 assert.deepEqual(reordered.fileIdentitySummary,r.fileIdentitySummary);
 assert.deepEqual(reordered.results.find(x=>x.id==='other').duplicateReference,r.results.find(x=>x.id==='other').duplicateReference);
});
test('imported SHA reuse distinguishes revisions, unknown labels, future and rejected versions',()=>{
 const hash=HANSUK_REPORT_COMPLETE.files[0].sha256;
 const h2=HANSUK_REPORT_COMPLETE.files.find(f=>f.sha256!==hash).sha256;
 const others=['same','revision','unknown','rejected','future'].map(id=>({...job,id,documentKey:id}));
 const events=[e(20,'manual-submitted','sha256:'+hash),{...e(21,'manual-submitted',hash),jobId:'same'},{...e(22,'verified',hash),jobId:'same'},
  {...e(23,'manual-submitted','sha256:'+h2),jobId:'revision'},{...e(24,'manual-submitted','v1'),jobId:'unknown'},
  {...e(25,'manual-submitted',hash),jobId:'rejected'},{...e(26,'rejected',hash),jobId:'rejected'},
  {...e(27,'manual-submitted',hash),jobId:'future',at:'2024-02-02T00:00:00Z'}];
 const r=view(events,{jobs:[job,...others]});
 assert.deepEqual(r.fileIdentitySummary,{declaredHashes:2,duplicateRequests:1,unidentifiedRequests:1,reviewedDeclaredHashes:1});
 assert.equal(r.results.find(x=>x.id==='job').duplicateReference.referenceJobId,'same');
 for(const id of ['same','revision','unknown','rejected','future'])assert.equal(r.results.find(x=>x.id===id).duplicateReference,null);
});

import {confirmedReportWatchTargets,isExactApprovedReportInline} from '../src/analysis/phase2-confirmed-report-watch-targets.mjs';
test('27-24 approved report targets available to personal monitoring without replacing the historical registry',()=>{
 assert.throws(()=>confirmedReportWatchTargets(),/이용 확인/);
 const rows=confirmedReportWatchTargets({consent:true});
 assert.deepEqual(rows.map(x=>x.number),Array.from({length:26},(_,i)=>i+1));
 assert.equal(new Set(rows.map(x=>x.groupId)).size,23);assert.equal(new Set(rows.map(x=>x.id)).size,26);
 assert.equal(rows[16].groupId,'columbia-threadneedle');
 assert.equal(rows[2].groupId,rows[9].groupId);assert.equal(rows[2].groupId,rows[15].groupId);
 assert.equal(rows[1].groupId,rows[8].groupId);assert.notEqual(rows[1].id,rows[8].id);
 assert.equal(rows[12].currentOriginalUrl,null);assert.equal(rows[12].sourceKind,'historical-summary');
 assert.equal(rows[19].sourceKind,'official-landing');assert.notEqual(rows[19].sourceUrl,rows[19].currentOriginalUrl);
 assert.ok(rows.every(r=>r.originalXUrl===null&&r.visibleUrlPrefix.endsWith('...')&&!r.automatic&&!r.rightsVerified&&!r.modelEligible));
 const list=readWatchlist(watch(rows.map(r=>({id:r.id,groupId:r.groupId,name:r.name,sourceUrl:r.sourceUrl,cadence:'on-release',paid:false,fields:['글로벌 투자전망'],enabled:true}))));
 assert.equal(list.items.length,26);assert.equal(readWatchlist(JSON.parse(JSON.stringify(list))).items.length,26);
 assert.ok(watchRows(list,view()).every(r=>!r.automatic&&r.requests===0&&!automaticGate(watchSource(r)).allowed));
});
test('27-24 only exact approved public inline addresses are allowed; edited query and unrelated IDs remain blocked',()=>{
 const rows=confirmedReportWatchTargets({consent:true});
 for(const n of [12,17]){
  const {id,groupId,name,sourceUrl}=rows[n-1],item={id,groupId,name,sourceUrl,cadence:'on-release',paid:false,fields:['경제전망'],enabled:true};
  assert.equal(isExactApprovedReportInline(item),true);assert.equal(readWatchlist(watch([item])).items[0].sourceUrl,sourceUrl);
  for(const patch of [{sourceUrl:sourceUrl+'&token=fixture'},{sourceUrl:sourceUrl+'#fragment'},{sourceUrl:sourceUrl.replace('inline','session')},{id:'other'},{groupId:'other'},{name:'other'}]){
   assert.equal(isExactApprovedReportInline({...item,...patch}),false);assert.throws(()=>readWatchlist(watch([{...item,...patch}])));
  }
 }
 assert.throws(()=>readWatchlist(watch([{...watchItem,sourceUrl:'https://example.org/?inline=true'}])));
});
