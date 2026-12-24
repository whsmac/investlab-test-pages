import test from 'node:test';import assert from 'node:assert/strict';
import {reviewPreregisteredRelease as review} from '../src/analysis/phase2-preregistered-release-review.mjs';
import {packet,first,identity,registered,version,scheduled,url} from './preregistered-release-fixture.mjs';
const run=(p=packet(),asOf='2024-04-01T00:00:00Z')=>review(p,{consent:true,asOf});
test('original schedule preserved, rescheduled event, actual pre-release consensus and separate revision',()=>{const x=run();assert.equal(x.scheduleChanged,true);assert.equal(x.originalSchedule.version,1);assert.equal(x.scheduleBeforeRelease.version,2);assert.equal(x.scheduleDeviationMinutes,0);assert.equal(x.registrationConsensus.record.id,'c1');assert.equal(x.releaseConsensus.record.id,'c2');assert.ok(Math.abs(x.initial.vsConsensus-.3)<1e-9);assert.equal(x.initial.condition,true);assert.equal(x.revisions[0].condition,false);assert.equal(x.revisions[0].vsConsensus,null);assert.ok(Math.abs(x.reactions[0].delta-10)<1e-9);assert.equal(x.revisionLinks[0].change,10);assert.equal(x.modelEligible,false)});
test('later consensus, later schedule and revised actual do not rewrite original first result',()=>{const p=packet(),baseline=run(p).initial;p.consensusVersions.push(version('late',99,first));p.schedule.records.push({...p.schedule.records[1],version:3,recordedAt:'2024-02-03T00:00:00Z',status:'cancelled'});const x=run(p);assert.deepEqual(x.initial,baseline);assert.equal(x.scheduleBeforeRelease.version,2);assert.equal(run(p,'2024-02-02T13:30:30Z').initial,null);assert.equal(run(p,'2024-02-04T00:00:00Z').revisions.length,0)});
test('cancelled schedule and ambiguous consensus fail closed without rewriting plan',()=>{const p=packet();p.schedule.records[1].status='cancelled';assert.equal(run(p).initial,null);const q=packet();q.consensusVersions.push({...q.consensusVersions[1],id:'dup'});const x=run(q);assert.equal(x.releaseConsensus.status,'ambiguous');assert.equal(x.initial.vsConsensus,null)});
test('bounded reaction and incomparable or late prior forecast link excluded',()=>{const p=packet();p.release.reactions[0].afterAt='2024-02-02T14:00:00Z';p.release.reactions[0].availableAt='2024-02-02T14:01:00Z';p.revisionLinks[0].beforeAvailableAt=first;const x=run(p);assert.equal(x.reactions.length,0);assert.equal(x.unmatchedReactionCount,1);assert.equal(x.revisionLinks[0].status,'excluded');assert.equal(x.revisionLinks[0].change,null)});
test('reject altered original schedule, late registered estimate, wrong consensus identity and missing consent',()=>{for(const m of [p=>p.registration.scheduleVersion=2,p=>p.registration.expectedAvailableAt='2024-01-02T00:00:00Z',p=>p.consensusVersions[0].unit='points',p=>p.schedule.records[0].category='earnings']){const p=packet();m(p);assert.throws(()=>run(p))}assert.throws(()=>review(packet(),{asOf:'2024-04-01T00:00:00Z'}))});
test('schedule, first value and revision appear only when available',()=>{
 const p=packet(),early=run(p,'2024-01-20T00:00:00Z');
 assert.equal(early.scheduleChanged,false);
 assert.equal(early.releaseConsensus.record,null);
 assert.equal(run(p,first).initial,null);
 const at=run(p,'2024-02-02T13:31:00Z');
 assert.equal(at.initial.value,3.4);
 assert.equal(at.revisions.length,0);
 assert.equal(at.revisionLinks.length,0);
 assert.equal(run(p).revisions[0].condition,false);
 assert.deepEqual(run(p).initial,at.initial);
});
test('revision link cannot be counted twice or shown ahead of its evidence',()=>{
 const p=packet(),x=run(p);
 assert.deepEqual([x.revisionLinks[0].before,x.revisionLinks[0].after,x.revisionLinks[0].change],[100,110,10]);
 assert.equal(x.reactions[0].deltaUnit,'bp');
 p.revisionLinks.push({...p.revisionLinks[0],id:'copy'});
 assert.throws(()=>run(p),/duplicate revision pair/);
 p.revisionLinks.pop();
 p.revisionLinks[0].beforeAvailableAt='2024-04-05T00:00:00Z';
 assert.deepEqual(run(p).revisionLinks,[]);
 const late=run(p,'2024-05-01T00:00:00Z').revisionLinks[0];
 assert.equal(late.exclusion,'late-before');assert.equal(late.change,null);
});
test('market reaction waits for availability and preserves index percent versus yield bp',()=>{
 const p=packet();
 p.release.reactions.push({...p.release.reactions[0],id:'ndx',kind:'NDX',unit:'index-points',before:100,after:102});
 assert.equal(run(p,'2024-02-02T13:35:59Z').reactions.length,0);
 const r=run(p,'2024-02-02T13:36:00Z').reactions;
 assert.deepEqual(r.map(x=>x.deltaUnit),['bp','percent']);
 assert.ok(Math.abs(r[1].delta-2)<1e-9);
});
test('all policy release categories preserve preregistration and separate first print from revisions',()=>{
 for(const metric of ['PPI','retail-sales','productivity','unit-labor-cost','CPI','PCE','employment','default-rate','FOMC']){
  const p=packet();
  p.release.plan.metric=metric;
  if(metric==='FOMC')for(const r of p.schedule.records)r.category='monetary-policy';
  const pre=run(p,'2024-01-15T00:00:00Z'),post=run(p);
  assert.equal(pre.initial,null);
  assert.deepEqual(post.originalPlan,pre.originalPlan);
  assert.deepEqual(post.registration,pre.registration);
  assert.equal(post.originalPlan.metric,metric);
  assert.equal(post.initial.condition,true);
  assert.equal(post.revisions[0].condition,false);
 }
});

test('25-50 agenda retains only the selected event and versions available at the review cutoff',()=>{
 const p=packet(),s=p.schedule.records;
 s.push({...s[0],id:'other',title:'unrelated'});
 const early=run(p,'2024-01-20T00:00:00Z').agenda;
 assert.deepEqual(early.versions.map(x=>x.version),[1]);
 assert.equal(early.preReleaseVersion,null);
 assert.doesNotMatch(JSON.stringify(early),/unrelated|2024-02-02|3\.4|assumptions|reactions|forecastChanges/);
 const changed=run(p,s[1].recordedAt).agenda;
 assert.equal(changed.versions.at(-1).version,2);
 assert.ok(changed.versions[1].changed.includes('instant'));
 assert.equal(changed.preReleaseVersion,null);
});
test('25-50 a subsequent cancellation changes the agenda without replacing the pre-release version',()=>{
 const p=packet(),s=p.schedule.records;
 s.push({...s[1],version:3,recordedAt:'2024-03-01T00:00:00Z',status:'cancelled'});
 const r=run(p);
 assert.equal(r.agenda.registeredVersion,1);
 assert.equal(r.agenda.preReleaseVersion,2);
 assert.equal(r.agenda.versions.at(-1).status,'cancelled');
 assert.equal(r.agenda.versions.at(-1).timing,'after');
 assert.equal(r.alertEligible,false);
 assert.equal(r.initial.value,3.4);
});
