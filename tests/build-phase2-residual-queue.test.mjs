import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildResidualQueue,residualCsv,syncPriorityCheckpoint} from '../scripts/build-phase2-residual-queue.mjs';
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from '../scripts/audit-phase2-requirements.mjs';
const read=name=>readFileSync(new URL('../docs/phase2/'+name,import.meta.url),'utf8');
const trace=read('requirements-traceability.csv'),mapping=read('integrated-execution-mapping.csv');
const encode=rows=>rows.map(r=>r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',')).join('\n')+'\n';
test('canonical queue retains every unfinished row, exact text, criteria and residuals',()=>{
 assert.equal(requirementTextFingerprint(trace),APPROVED_BASELINE_SHA256);
 const q=buildResidualQueue(trace,mapping),rows=parseQuotedCsv(trace).slice(1),expected=rows.filter(r=>r[7]!=='대체됨'&&r[13]!=='완료');
 assert.equal(q.total,587);assert.equal(q.remaining,expected.length);assert.equal(q.items.length+q.completed.length+q.superseded.length,587);assert.equal(new Set(q.items.map(x=>x.id)).size,expected.length);
 const by=new Map(q.items.map(x=>[x.id,x]));for(const r of expected){const x=by.get(r[0]);assert.ok(x,r[0]);assert.equal(x.requirement,r[2]);assert.equal(x.acceptanceCriteria,r[8]);assert.equal(x.remaining,r[12]);assert.equal(x.implementationPaths,r[6]);}
 assert.equal(q.unconfirmed,expected.filter(r=>r[7]==='미확인').length);assert.equal(q.actualCompletionVerified,false);
 assert.deepEqual(parseQuotedCsv(residualCsv(q)).slice(1).map(r=>r[0]),q.items.map(x=>x.id));
});
test('missing residual, missing mapping and unsupported final acceptance fail closed',()=>{
 const rows=parseQuotedCsv(trace),i=rows.findIndex(r=>r[7]==='미확인');
 if(i>=0){const copy=structuredClone(rows);copy[i][12]='';assert.throws(()=>buildResidualQueue(encode(copy),mapping));copy[i][12]=rows[i][12];copy[i][13]='완료';assert.throws(()=>buildResidualQueue(encode(copy),mapping));}
 const m=parseQuotedCsv(mapping);m.pop();assert.throws(()=>buildResidualQueue(trace,encode(m)));
});

test('75 checkpoint preserves exact unconfirmed priority coverage and canonical criteria',()=>{
 const p=JSON.parse(read('residual-priority-checkpoint-20261215.json')),q=buildResidualQueue(trace,mapping),rows=parseQuotedCsv(trace).slice(1),by=new Map(rows.map(r=>[r[0],r])),stages=new Map(parseQuotedCsv(mapping).slice(1).map(r=>[r[0],r[1]]));
 const items=p.groups.flatMap(g=>g.items),ids=new Set(items.map(x=>x.id));
 assert.equal(p.format,'INVESTLAB_RESIDUAL_PRIORITY_CHECKPOINT_V1');assert.equal(p.total,587);assert.equal(p.unconfirmed,51);assert.equal(items.length,p.unconfirmed);assert.equal(ids.size,items.length);assert.equal(p.actualCompletionVerified,false);
 for(const x of items){const r=by.get(x.id);assert.ok(r,x.id);assert.equal(x.requirement,r[2]);assert.equal(x.acceptanceCriteria,r[8]);assert.equal(x.stage,stages.get(x.id));}
 for(const x of q.items.filter(x=>x.implementationStatus==='미확인'))assert.ok(ids.has(x.id),'untriaged '+x.id);
 assert.equal(p.operationalDeferred,57);
});

test('98 checkpoint synchronization refreshes only mutable criteria/residual and rejects scope drift',()=>{
 const p=JSON.parse(read('residual-priority-checkpoint-20261215.json'));
 assert.deepEqual(syncPriorityCheckpoint(trace,mapping,p),p);
 const stale=structuredClone(p);stale.groups[0].items[0].acceptanceCriteria='stale';stale.groups[0].items[0].remaining='stale';
 assert.deepEqual(syncPriorityCheckpoint(trace,mapping,stale),p);assert.equal(stale.groups[0].items[0].acceptanceCriteria,'stale');
 for(const mutate of [x=>x.groups[0].items.pop(),x=>x.groups[0].items.push(x.groups[0].items[0]),x=>x.groups[0].items[0].requirement+=' changed',x=>x.groups[0].items[0].stage='D99',x=>x.actualCompletionVerified=true]){const bad=structuredClone(p);mutate(bad);assert.throws(()=>syncPriorityCheckpoint(trace,mapping,bad));}
});
