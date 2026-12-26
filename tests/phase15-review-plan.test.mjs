import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewPlan,markdownPlan,CHECKS} from '../tools/phase15-review-plan.mjs';
import {PENDING_OFFICIAL_IDS} from '../src/market/phase15-collection-policy.mjs';
const ledger=readFileSync(new URL('../docs/phase15-parity-progress-20261226.md',import.meta.url),'utf8');
test('review worksheet strictly reconciles 59 official items and six acceptance checks, no invented result or permission',()=>{
 const plan=reviewPlan(ledger);assert.equal(plan.total,59);assert.equal(plan.criteria,6);assert.equal(plan.comparisonFields,354);assert.equal(plan.officialCollectionHold,10);
 assert.deepEqual(plan.items.filter(x=>x.collectionHold).map(x=>x.id).sort(),[...PENDING_OFFICIAL_IDS].sort());
 assert.ok(plan.items.filter(x=>x.priority===1).every(x=>x.recordedState==='기존 공용 읽기'));
 assert.ok(plan.items.every((x,i)=>!i||x.priority>=plan.items[i-1].priority));
 assert.equal(plan.items.some(x=>x.id==='gold'),false);assert.equal(plan.items.find(x=>x.id==='vix').scope,'오프라인 연구 한정');
 for(const x of plan.items){
  assert.equal(x.recordedVerdict,ledger.split('\n').find(l=>l.startsWith('|')&&l.includes('(`'+x.id+'`)')).split('|').at(-2).trim());
  assert.deepEqual(x.checks.map(c=>c.id),CHECKS.map(c=>c.id));
  assert.ok(x.checks.every(c=>c.review==='실대조 미실시'&&c.asOf===null&&c.trackerEvidence===null&&c.investlabEvidence===null));
  assert.equal(x.sideBySide.review,'미실시');
 }
 const md=markdownPlan(plan);assert.equal(md.split('\n').filter(x=>x.startsWith('| ')).length,60);assert.match(md,/phase15Updates/);
});
test('missing or duplicate parity row fails closed: never silently omits an official item',()=>{
 const lines=ledger.split('\n'),line=lines.find(x=>x.includes('(`sp500`)'));
 assert.throws(()=>reviewPlan(lines.filter(x=>x!==line).join('\n')),/불일치/);
 assert.throws(()=>reviewPlan(ledger+'\n'+line),/중복/);
 const changed=reviewPlan(ledger.replace(line,line.replace(/미완료(?=\s*\|\s*$)/,'검토 기록 예시'))).items.find(x=>x.id==='sp500');
 assert.equal(changed.recordedVerdict,'검토 기록 예시');assert.equal(changed.sideBySide.review,'미실시');assert.ok(changed.checks.every(c=>c.review==='실대조 미실시'));
});
