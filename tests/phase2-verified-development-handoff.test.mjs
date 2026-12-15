import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from '../scripts/audit-phase2-requirements.mjs';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const trace=read('docs/phase2/requirements-traceability.csv'),m=JSON.parse(read('docs/phase2/verified-development-handoff-203-213-20261215.json')),old=JSON.parse(read('docs/phase2/residual-evidence-203-209-20261215.json')),plan=JSON.parse(read('docs/phase2/acceptance-workpackages-20261215.json'));
const rows=new Map(parseQuotedCsv(trace).slice(1).map(x=>[x[0],x]));
test('handoff preserves approved requirements and explicitly distinguishes local verification from acceptance',()=>{
 assert.equal(requirementTextFingerprint(trace),APPROVED_BASELINE_SHA256);assert.equal(rows.size,587);assert.equal(m.format,'INVESTLAB_VERIFIED_DEVELOPMENT_HANDOFF_V1');assert.equal(m.actualAcceptanceVerified,false);assert.equal(m.allRecordedRunsSuccessful,true);assert.equal(m.requirements.length,6);assert.ok(Object.values(m.operationalApprovals).every(x=>x===false));
 const seen=new Set();for(const x of m.requirements){assert.ok(!seen.has(x.id));seen.add(x.id);assert.equal(rows.get(x.id)[7],x.canonicalStatus);assert.equal(rows.get(x.id)[13],'미완료');assert.equal(x.accepted,false);assert.ok(x.remaining.length>10&&x.nextGate.length>10);assert.deepEqual(x.rounds,m.rounds.filter(r=>r.requirementIds.includes(x.id)).map(r=>r.round));if(x.packageId)assert.ok(plan.packages.find(p=>p.id===x.packageId)?.requirements.some(r=>r.id===x.id));}
});
test('all 11 exact round references exist; matrix run shared only by 211–213; prior snapshot unchanged',()=>{
 assert.deepEqual(m.rounds.map(x=>x.round),Array.from({length:11},(_,i)=>203+i));assert.equal(new Set(m.rounds.map(x=>x.commit)).size,11);assert.equal(m.verifiedHead,m.rounds.at(-1).commit);
 for(const x of m.rounds){assert.match(x.commit,/^[a-f0-9]{40}$/);assert.ok(Number.isSafeInteger(x.runId)&&x.runId>0);assert.ok(x.paths.length>=3);assert.ok(x.paths.every(p=>/^(src|tests|scripts|docs)\/[A-Za-z0-9._/-]+$|^[a-z0-9-]+\.html$/.test(p)&&!p.split('/').includes('..')&&existsSync(new URL(p,root))));assert.ok(x.requirementIds.every(id=>m.requirements.some(r=>r.id===id)));}
 assert.deepEqual(m.rounds.filter(x=>x.runId===49443790997).map(x=>x.round),[211,212,213]);
 for(const x of old.items){const y=m.rounds.find(r=>r.round===x.round);assert.equal(y.commit,x.commit);assert.deepEqual(y.paths,[x.implementation,x.test,x.evidence]);}
 assert.equal(old.items.at(-1).status,'candidate-only');
});
