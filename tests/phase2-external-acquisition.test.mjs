import test from 'node:test';import assert from 'node:assert/strict';
import {seedBloomberg2027Catalog} from '../src/analysis/phase2-external-scenario-catalog.mjs';
import {reviewExternalAcquisition as review} from '../src/analysis/phase2-external-acquisition.mjs';
const opts={consent:true,asOf:'2026-12-17T00:00:00Z'};
const e=(n,kind,versionRef=null)=>({id:'e'+n,jobId:'job',at:'2026-12-15T0'+n+':00:00Z',kind,reason:'fixture',versionRef});
function fixture(){const catalog=seedBloomberg2027Catalog(),d=catalog.documents[0];return {format:'INVESTLAB_EXTERNAL_ACQUISITION_LOCAL_V1',classification:'synthetic',catalog,collection:{format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:structuredClone(catalog.sources),jobs:[{id:'job',sourceId:d.sourceId,documentKey:d.id,title:'fixture',publishedAt:d.publicationInstant,sourceUrl:d.originalUrl,needed:'metadata',purpose:'research',priority:'high'}],events:[]},links:[{documentId:d.id,jobId:'job'}],permissions:[],submissions:[]}}
function permit(p){for(const s of [p.catalog.sources[0],p.collection.sources[0]])Object.assign(s,{rights:'authorized',route:'official-feed',permissionRef:'fixture'});p.catalog.documents[0].rights='authorized';p.permissions=['automatic-access','metadata-retention','analysis'].map((operation,i)=>({id:'p'+i,documentId:'SRC-23-004',operation,permissionRef:'fixture',from:'2026-12-15T00:00:00Z',until:null}));return p}
function submit(p,kind='link-only',auto=false){p.collection.events.push(e(2,auto?'auto-acquired':'manual-submitted','v1'));p.submissions.push({eventId:'e2',documentId:'SRC-23-004',versionRef:'v1',metadataRef:'fixture-link',kind});return p}
test('blocked source links exact manual candidate without sending or collecting',()=>{const p=fixture(),r=review(p,opts);assert.equal(r.rows[0].manualReviewCandidate,true);assert.equal(r.rows[0].requestId,'REQ-job');assert.equal(r.rows[0].publishedAt,null);assert.equal(r.automaticCollectionEnabled,false);assert.equal(r.actualAcquiredCount,0);assert.equal(r.sendEmail,false);p.collection.events.push(e(1,'rights-blocked'));assert.equal(review(p,opts).rows[0].status,'rights-blocked')});
test('link-only review never means data acquired or resolved',()=>{const p=submit(fixture());p.collection.events.push(e(3,'verified','v1'));const r=review(p,opts);assert.equal(r.rows[0].status,'link-reviewed-only');assert.equal(r.rows[0].researchMetadataUnresolved,true);assert.equal(r.rows[0].manualReviewCandidate,true);assert.equal(r.actualVerifiedCount,0)});
test('specific unexpired scope required for automated attempt, retention and analysis',()=>{const p=submit(permit(fixture()),'rights-reviewed-metadata',true);p.collection.events.push(e(3,'verified','v1'));const r=review(p,opts);assert.equal(r.rows[0].status,'metadata-reviewed-locally');assert.equal(r.rows[0].actualDataVerified,false);assert.equal(r.sharedPublicationAllowed,false);for(const op of ['automatic-access','metadata-retention','analysis']){const q=structuredClone(p);q.permissions=q.permissions.filter(x=>x.operation!==op);assert.throws(()=>review(q,opts))}p.permissions[0].until='2026-12-15T02:00:00Z';assert.throws(()=>review(p,opts))});
test('exact job, source, version, timing and no attachment fields',()=>{for(const fn of [p=>p.links.push(p.links[0]),p=>p.collection.jobs[0].sourceUrl='https://example.org/',p=>p.collection.sources[0].route='official-feed',p=>p.submissions[0].versionRef='wrong',p=>p.submissions[0].body='fixture',p=>p.collection.events[0].at='2026-12-14T00:00:00Z']){const p=submit(fixture());fn(p);assert.throws(()=>review(p,opts))}assert.throws(()=>review(fixture(),{...opts,consent:false}))});

test('same-version retry history is frozen at each cutoff, including a return to an older version',()=>{
 const p=submit(fixture());
 for(const [n,ref,metadataRef] of [[4,'v1','fixture-link'],[6,'v2','next'],[8,'v1','other']]){
  p.collection.events.push(e(n-1,'rejected',p.submissions.at(-1).versionRef),e(n,'manual-submitted',ref));
  p.submissions.push({...p.submissions[0],eventId:'e'+n,versionRef:ref,metadataRef});
 }
 p.collection.events.reverse();
 const early=review(p,{...opts,asOf:e(2,'manual-submitted').at}).rows[0].submissionHistory;
 assert.equal(early.timeline.length,1);assert.equal(early.timeline[0].review,'pending');
 const x=review(p,opts).rows[0].submissionHistory;
 assert.deepEqual(x.timeline.map(v=>v.relation),['initial','repeat','different-version','same-version-new-reference']);
 assert.deepEqual(x.timeline.map(v=>v.review),['rejected','rejected','rejected','pending']);
 assert.equal(x.repeated,1);assert.equal(x.distinctVersions,2);assert.equal(x.revisionConfirmed,false);
});
test('manual and automatic origin do not double-count identical version metadata',()=>{
 const p=submit(permit(fixture()),'rights-reviewed-metadata',true);
 p.collection.events.push(e(3,'rejected','v1'),e(4,'manual-submitted','v1'),e(5,'verified','v1'));
 p.submissions.push({...p.submissions[0],eventId:'e4'});
 const x=review(p,opts).rows[0];
 assert.equal(x.submissionHistory.repeated,1);
 assert.equal(x.submissionHistory.timeline[1].review,'verified');
 assert.equal(x.actualDataVerified,false);
});

test('registration and manual links never request duplicate inputs or confer document rights',()=>{
 const p=fixture();
 const inspect=()=>review(p,opts).rows[0].followUp;
 assert.equal(inspect().nextStep,'check-rights');
 submit(p);assert.equal(inspect().nextStep,'review-existing');
 p.collection.events.push(e(3,'verified','v1'));
 const f=inspect();
 assert.equal(f.nextStep,'check-metadata');
 assert.equal(f.requestSameLink,false);assert.equal(f.requestSameVersion,false);
 assert.equal(f.accessAuthorized,false);
});
test('expiry reopens current scope review without erasing earlier verified version',()=>{
 const p=submit(permit(fixture()),'rights-reviewed-metadata');
 p.collection.events.push(e(3,'verified','v1'));
 const until='2026-12-16T00:00:00Z';
 p.permissions.find(x=>x.operation==='analysis').until=until;
 const run=asOf=>review(p,{...opts,asOf}).rows[0];
 const a=run('2026-12-15T23:59:59Z'),b=run(until);
 assert.equal(a.followUp.nextStep,'keep-reviewed');
 assert.equal(a.researchMetadataUnresolved,false);
 assert.equal(b.followUp.nextStep,'recheck-permission');
 assert.deepEqual(b.followUp.missingScopes,['analysis']);
 assert.equal(b.researchMetadataUnresolved,true);
 assert.deepEqual(b.submissionHistory,a.submissionHistory);
 assert.equal(b.followUp.activeVersion,'v1');
 assert.equal(b.actualCollectionEnabled,false);
});
test('rejected attempt is retained but does not remain an active version',()=>{
 const p=submit(fixture());p.collection.events.push(e(3,'rejected','v1'));
 const x=review(p,opts).rows[0].followUp;
 assert.equal(x.nextStep,'inspect-rejection');assert.equal(x.hasSubmission,true);
 assert.equal(x.activeVersion,null);assert.equal(x.requestSameVersion,false);
});
