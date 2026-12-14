import test from 'node:test';
import assert from 'node:assert/strict';
import {planEvidenceStorage,nextEvidenceStorageState,PILOT_STORAGE_REVIEW_LIMIT} from '../src/analysis/evidence-storage-plan-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const file=(n=1,hash='a',size=100)=>({id:id(n),sha256:hash.repeat(64),size,mime:'application/pdf'});
const inventory=(f,status)=>({sha256:f.sha256,size:f.size,mime:f.mime,status});
const quota={usedBytes:100,reservedBytes:100,quotaBytes:300};
test('new file respects used and reserved bytes including exact capacity',()=>{
 const r=planEvidenceStorage([file()],[],quota);
 assert.equal(r.newBytes,100);assert.equal(r.remainingBytes,0);assert.equal(r.committed,false);
 assert.deepEqual(r.plans,[{id:id(1),action:'reserve_quarantine',reservedBytes:100}]);
 assert.throws(()=>planEvidenceStorage([file(1,'a',101)],[],quota),/한도 초과/);
 assert.throws(()=>planEvidenceStorage([],[],{...quota,reservedBytes:201}));
 assert.equal(PILOT_STORAGE_REVIEW_LIMIT,200*1024*1024);
});
test('verified hash reuse needs authorization and reserves no duplicate bytes',()=>{
 const f=file();const r=planEvidenceStorage([f],[inventory(f,'verified')],quota);
 assert.deepEqual(r.plans,[{id:f.id,action:'reuse_after_authorization',reservedBytes:0}]);assert.equal(r.newBytes,0);
 for(const status of ['pending','quarantined','rejected'])assert.equal(planEvidenceStorage([f],[inventory(f,status)],quota).plans[0].action,'blocked_pending_review');
});
test('reject invalid, duplicate, inconsistent or excessive file metadata',()=>{
 const f=file();
 assert.throws(()=>planEvidenceStorage([f,file(2)],[],quota));
 assert.throws(()=>planEvidenceStorage([f,file(1,'b')],[],quota));
 assert.throws(()=>planEvidenceStorage([f],[inventory(file(2,'a',101),'verified')],quota));
 assert.throws(()=>planEvidenceStorage([f],[inventory(f,'verified'),inventory(f,'pending')],quota));
 assert.throws(()=>planEvidenceStorage([{...f,private_balance:42}],[],quota));
 assert.throws(()=>planEvidenceStorage([file(1,'a',10485761)],[],quota));
});
test('quarantine requires trusted worker, confirmed object and digest',()=>{
 assert.throws(()=>nextEvidenceStorageState('reserved','uploading'));
 assert.throws(()=>nextEvidenceStorageState('reserved','verified',{trusted:true}));
 assert.throws(()=>nextEvidenceStorageState('uploading','quarantined',{trusted:true,objectConfirmed:true}));
 const r=nextEvidenceStorageState('uploading','quarantined',{trusted:true,objectConfirmed:true,digestConfirmed:true});
 assert.equal(r.downloadEligible,false);assert.equal(r.releaseReservation,false);
});
test('uncertain upload cannot release quota without confirmed absence',()=>{
 const r=nextEvidenceStorageState('uploading','uncertain',{trusted:true});
 assert.equal(r.downloadEligible,false);assert.equal(r.releaseReservation,false);
 assert.throws(()=>nextEvidenceStorageState('uncertain','failed',{trusted:true}));
 assert.equal(nextEvidenceStorageState('uncertain','failed',{trusted:true,absenceConfirmed:true}).releaseReservation,true);
 assert.equal(nextEvidenceStorageState('reserved','cancelled',{trusted:true,absenceConfirmed:true}).releaseReservation,true);
 assert.equal(nextEvidenceStorageState('uncertain','quarantined',{trusted:true,objectConfirmed:true,digestConfirmed:true}).state,'quarantined');
});
test('verified requires trusted full checks but does not grant download rights',()=>{
 const all={trusted:true,objectConfirmed:true,digestConfirmed:true,scanPassed:true,formatPassed:true};
 for(const k of Object.keys(all))assert.throws(()=>nextEvidenceStorageState('quarantined','verified',{...all,[k]:false}));
 const r=nextEvidenceStorageState('quarantined','verified',all);
 assert.equal(r.downloadEligible,false);assert.equal(r.requiresPublicationAuthorization,true);
 assert.equal(nextEvidenceStorageState('quarantined','rejected',{trusted:true}).releaseReservation,false);
 assert.throws(()=>nextEvidenceStorageState('rejected','verified',all));
});
