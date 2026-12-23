import test from 'node:test';import assert from 'node:assert/strict';
import {readTransitionEvidence,reviewTransitionEvidence,POLICY_EVIDENCE_KINDS} from '../src/analysis/phase2-policy-transition-evidence.mjs';
const event={id:'e',publishedAt:'2020-01-10T19:00:00Z'};
const opts={consent:true,asOf:'2020-01-15T00:00:00Z'};
const rec=(id,extra={})=>({id,eventId:'e',category:'statement',publishedAt:'2020-01-10T09:00:00Z',availableAt:'2020-01-10T10:00:00Z',firstAvailableVerified:true,source:'local fixture',evidenceRef:'fixture-'+id,assessment:'supports',...extra});
const packet=records=>({format:'INVESTLAB_POLICY_TRANSITION_EVIDENCE_LOCAL_V1',records});
test('exact pre-publication cutoff, category disagreement and declared lead time; future rows do not change result',()=>{
 const r=[rec('a'),rec('b',{assessment:'counter'}),rec('c',{category:'minutes',availableAt:'2020-01-10T19:00:00Z'}),rec('d',{category:'credit',firstAvailableVerified:false}),rec('e',{category:'employment',availableAt:null})];
 const v=reviewTransitionEvidence(packet(r),event,opts);assert.equal(v.categories.length,POLICY_EVIDENCE_KINDS.length);assert.equal(v.categories[0].status,'conflicting');assert.equal(v.categories[0].eligible[0].leadHours,9);assert.equal(v.categories[1].status,'unavailable');assert.equal(v.categories[1].eligible.length,0);assert.equal(v.categories.find(x=>x.category==='credit').status,'unavailable');assert.equal(v.categories.find(x=>x.category==='employment').status,'unavailable');assert.equal(v.categories.find(x=>x.category==='sep').status,'missing');
 const extra=[rec('future',{publishedAt:event.publishedAt,availableAt:event.publishedAt}),rec('other',{eventId:'other'})];assert.deepEqual(reviewTransitionEvidence(packet([...r,...extra]),event,opts),v);assert.equal(v.modelEligible,false);
});
test('schema, duplicate id, timestamp order, consent and future selected event fail closed',()=>{
 const r=rec('a');assert.throws(()=>readTransitionEvidence(packet([r])));assert.throws(()=>readTransitionEvidence(packet([r,r]),opts));assert.throws(()=>readTransitionEvidence(packet([{...r,availableAt:'2020-01-10T08:00:00Z'}]),opts));assert.throws(()=>readTransitionEvidence(packet([{...r,category:'unsupported'}]),opts));assert.throws(()=>readTransitionEvidence(packet([{...r,account:'private'}]),opts));assert.throws(()=>reviewTransitionEvidence(packet([r]),event,{...opts,asOf:'2020-01-01T00:00:00Z'}));
});

const at=(hour,assessment,id=String(hour))=>rec(id,{availableAt:'2020-01-10T'+hour+':00:00Z',assessment});
const trace=(records,decisionAt=null)=>reviewTransitionEvidence(packet(records),{...event,decisionAt},opts).categories[0];
test('instant ties across offsets remain one conflict with no artificial reversal',()=>{
 const records=[at(10,'supports'),at(11,'counter'),rec('tie',{availableAt:'2020-01-10T06:00:00-05:00'}),at(12,'counter')];
 const {sequence:s,beforeDecision}=trace(records);
 assert.deepEqual(s,trace(records.reverse()).sequence);
 assert.equal(s.points.length,3);assert.equal(s.simultaneous,1);assert.equal(s.reversals,0);
 assert.equal(beforeDecision,null);
});
test('evidence at decision time is prior to publication only, later disclosures cannot change prior sequence',()=>{
 const decision='2020-01-10T12:00:00Z';
 const prior=[at(10,'counter'),at(11,'supports')];
 const c=trace([...prior,at(12,'counter'),at(13,'supports'),at(19,'counter')],decision);
 assert.deepEqual(c.beforeDecision,trace(prior,decision).beforeDecision);
 assert.equal(c.beforeDecision.reversals,1);assert.equal(c.sequence.reversals,3);
 assert.equal(c.sequence.points[2].decisionPhase,'at-or-after');
 assert.equal(c.sequence.points.length,4);
});
test('neutral breaks continuity, unverified availability and future decision do not fill it',()=>{
 const c=trace([at(10,'counter'),at(11,'neutral'),at(12,'supports'),{...at(13,'counter'),firstAvailableVerified:false}],'2020-01-16T00:00:00Z');
 assert.equal(c.sequence.reversals,0);assert.equal(c.sequence.points.length,3);
 assert.equal(c.beforeDecision,null);assert.equal(c.sequence.points[0].decisionPhase,'unknown');
});
test('zero eligible before decision differs from missing decision time',()=>{
 const c=trace([at(10,'supports')],'2020-01-10T10:00:00Z');
 assert.deepEqual(c.beforeDecision.points,[]);assert.equal(c.sequence.points.length,1);
});
test('same-source snapshots split at decision, exclude release equality and keep new sources separate',()=>{
 const decisionAt='2020-01-10T11:00:00Z';
 const rows=[rec('early'),rec('exact',{availableAt:decisionAt,assessment:'counter'}),
  rec('add',{source:'new',availableAt:decisionAt}),rec('late',{availableAt:event.publishedAt})];
 const run=(records,at)=>reviewTransitionEvidence(packet(records),{...event,decisionAt:at},opts).categories[0].sourceChanges;
 const x=run(rows,decisionAt);
 assert.deepEqual(x.map(a=>a.change),['opposite','added']);
 assert.equal(x[1].before,null);
 assert.equal(run([...rows,rec('tie',{availableAt:decisionAt})],decisionAt)[0].change,'ambiguous');
 assert.equal(run(rows,event.publishedAt),null);
 assert.equal(run(rows,'2020-01-16T00:00:00Z'),null);
 assert.equal(run(rows.slice(0,1),decisionAt)[0].change,'unchanged-input');
});
import {policyEvidenceLags} from '../src/analysis/phase2-policy-transition-evidence.mjs';
test('same-kind first availability, ties, missing pairs, reversed order and cutoff boundaries',()=>{
 const events=[10,11,12,13,14,15].map(day=>({id:String(day),kind:day===14?'cut':'hold',publishedAt:'2020-01-'+day+'T19:00:00Z'}));
 const rows=events.flatMap(({id},i)=>['inflation','credit'].map((category,j)=>rec(category,{eventId:id,category,availableAt:'2020-01-'+id+'T'+(j?[12,10,11,19,12,12][i]:11)+':00:00Z'})));
 rows.push({...rows[1],id:'repeat',availableAt:'2020-01-10T13:00:00Z'},
  {...rows[7],id:'old',availableAt:events[2].publishedAt},{...rows[7],id:'missing',firstAvailableVerified:false,availableAt:'2020-01-13T12:00:00Z'});
 const r=policyEvidenceLags(packet(rows.reverse()),events,events[3],opts);
 assert.equal(r.events,4);
 assert.deepEqual(r.pairs,[{left:'inflation',right:'credit',observations:[{id:'10',hours:1},{id:'11',hours:-1},{id:'12',hours:0}],missing:1,earlier:1,later:1,tied:1,median:0}]);
 assert.throws(()=>policyEvidenceLags(packet(rows),events,events[5],opts));
 assert.throws(()=>policyEvidenceLags(packet(rows),events,events[3],{...opts,consent:false}));
});
