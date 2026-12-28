import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCurrentReviewPlan} from '../tools/phase15-review-plan.mjs';
import {priorityBatch} from '../tools/phase15-priority-batch.mjs';
import {acceptanceTemplate,checkAcceptanceSession} from '../tools/phase15-acceptance-session.mjs';
const batch=priorityBatch(loadCurrentReviewPlan());
const sha='0123456789abcdef0123456789abcdef01234567',day='2026-12-28',item='dow';
const template=()=>acceptanceTemplate(batch,sha);
const start=r=>{r.session={actualSha:sha,nonDeployed:true,environment:'합성 (실제 증거 아님)',from:day,through:day,reviewer:'합성 검토자'};return r;};
const check=r=>checkAcceptanceSession(batch,r,sha);
// This fixture never leaves the test process. Text only; no real decision.
function passItem(r){
 const cells=r.cells.filter(c=>c.itemId===item);
 for(const c of cells){
  const coordinate=c.itemId+'@'+c.criterion;
  const kinds=['investlab-observed',...(c.criterion==='storage'?['account-reviewed']:['tracker-observed']),...(['value_source','history_reference'].includes(c.criterion)?['source-reviewed']:[]),...(['interpretation','update'].includes(c.criterion)?['independent-reviewed']:[])];
  c.trackerDisposition=c.criterion==='storage'?null:['interpretation','update'].includes(c.criterion)?'not-provided':'provided';
  c.evidenceRefs=kinds.map(kind=>{
   const id=c.criterion+':'+kind;
   r.evidence.push({id,kind,sessionSha:sha,observedOn:day,localRef:'합성 시험 전용 근거',covers:[coordinate]});return id;
  });
  c.decision='pass';c.note='합성 시험 전용';c.blockerResolutions=c.priorBlockers.map(()=> '합성 해소 문구');
 }
 return r;
}
test('B139 fresh real-session worksheet keeps all 354 separate and no verdicts from previous observations',()=>{
 const r=template(),s=check(r);
 assert.equal(r.cells.length,354);assert.equal(r.cells.filter(c=>c.priorBlockers.length).length,41);
 assert.deepEqual(s.counts,{pending:354,pass:0,fail:0,blocked:0});
 assert.equal(s.recordedAccepted,0);assert.equal(s.allSixPass,0);
 assert.ok(r.cells.every(c=>c.decision===null&&c.evidenceRefs.length===0));
});
test('B139 refuses incomplete, duplicate, substituted or stale SHA coordinates',()=>{
 for(const change of [r=>r.cells.pop(),r=>r.cells[0]=r.cells[1],r=>r.cells[0].criterion='NA',r=>r.expectedSha='1'.repeat(40)]){
  const r=template();change(r);assert.throws(()=>check(r));
 }
});
test('B139 six passes only mark candidate; approval must explicitly record all-six completed item',()=>{
 const r=passItem(start(template())),s=check(r);
 assert.equal(s.allSixPass,1);assert.equal(s.recordedAccepted,0);assert.deepEqual(s.eligibleForReview,[item]);
 r.approval={confirmedBy:'Hansuk',confirmedOn:day,localRef:'합성 승인 기록',itemIds:[item]};
 assert.equal(check(r).recordedAccepted,1);
 r.approval.itemIds.push('nasdaq');assert.throws(()=>check(r),/수용 기록/);
});
test('B139 independent interpretation/update, account proof, source and prior blockers are not waived',()=>{
 for(const change of [
  r=>{const c=r.cells.find(c=>c.itemId===item&&c.criterion==='interpretation');c.evidenceRefs=c.evidenceRefs.filter(x=>!x.endsWith('independent-reviewed'));},
  r=>{const c=r.cells.find(c=>c.itemId===item&&c.criterion==='update');c.trackerDisposition=null;},
  r=>{const c=r.cells.find(c=>c.itemId===item&&c.criterion==='storage');c.evidenceRefs=c.evidenceRefs.filter(x=>!x.endsWith('account-reviewed'));},
  r=>{const c=r.cells.find(c=>c.itemId===item&&c.criterion==='history_reference');c.priorBlockers=[];c.blockerResolutions=[];},
  r=>{const c=r.cells.find(c=>c.itemId===item&&c.criterion==='value_source');c.evidenceRefs=c.evidenceRefs.filter(x=>!x.endsWith('source-reviewed'));}
 ]){const r=passItem(start(template()));change(r);assert.throws(()=>check(r));}
});
test('B139 no verdict without pinned real-session metadata; refs scoped by current SHA and coordinate; blocked separate',()=>{
 let r=template();r.cells[0].decision='blocked';r.cells[0].note='합성 미확보';assert.throws(()=>check(r),/실제 비배포/);
 start(r);assert.deepEqual(check(r).counts,{pending:353,pass:0,fail:0,blocked:1});
 for(const change of [r=>r.evidence[0].sessionSha='1'.repeat(40),r=>r.evidence[0].observedOn='2026-12-27',r=>r.evidence[0].covers=['nasdaq@presence'],r=>r.session.nonDeployed=false]){
  r=passItem(start(template()));change(r);assert.throws(()=>check(r));
 }
});
