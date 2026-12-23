import test from 'node:test';import assert from 'node:assert/strict';
import {saveDraft} from '../src/analysis/knowledge-drafts.mjs';
import {savePrivateReview,privateReviewList,privateReviewSources,privateCounterargumentCandidates} from '../src/analysis/private-research-review.mjs';
const draft=title=>({kind:'research_note',topic:'market',tickers:['NDX'],title,body:'synthetic '+title,sourceUrl:'',author:'',publishedDate:'',observedDate:'',expiresDate:'',evidence:'',counterargument:''});
const tm=n=>'2024-01-0'+n+'T00:00:00.000Z';
const start=()=>saveDraft(saveDraft([],draft('A'),{id:'a',now:tm(1)}),draft('B'),{id:'b',now:tm(2)});
const a={id:'a',version:1},b={id:'b',version:1};
const pri={kind:'priority',refs:[a],quality:'low',impact:'high',reason:'Conditional broad effect if confirmed'};
const con={kind:'contrast',refs:[a,b],subject:'synthetic hypothesis',difference:'Opposing evidence',conclusion:'Hold judgment',reason:'Review first'};

test('low or unknown trust high conditional impact stays first; versioned local priority and stale original',()=>{let r=start();r=savePrivateReview(r,{...pri,refs:[b],quality:'high',impact:'low'},{id:'ordinary',now:tm(3)});r=savePrivateReview(r,pri,{id:'priority',now:tm(4)});let v=privateReviewList(r);assert.equal(v[0].id,'priority');assert.equal(v[0].priority,true);assert.equal(v[1].id,'ordinary');assert.equal(v[0].modelEligible,false);assert.equal(v[0].alertEligible,false);r=savePrivateReview(r,{...pri,reason:'Reassessed high impact'},{id:'unused',now:tm(5)});assert.equal(privateReviewList(r)[0].history.length,2);assert.equal(privateReviewSources(r).length,2);r=saveDraft(r,draft('A revision'),{id:'a',now:tm(6),revisionOf:'a'});assert.equal(privateReviewList(r).find(x=>x.id==='priority').stale,true);});
test('opposing exact source versions and conclusion history; no model promotion',()=>{let r=start();r=savePrivateReview(r,con,{id:'contrast',now:tm(3)});r=savePrivateReview(r,{...con,refs:[b,a],conclusion:'Keep under review',reason:'New declaration'},{id:'other',now:tm(4)});const x=privateReviewList(r)[0];assert.deepEqual(x.refs,[a,b]);assert.equal(x.history.length,2);assert.equal(x.history[0].conclusion,'Hold judgment');assert.equal(x.conclusion,'Keep under review');assert.equal(x.modelEligible,false);assert.throws(()=>savePrivateReview(r,{...con,refs:[a,a]},{id:'bad',now:tm(5)}));assert.throws(()=>savePrivateReview(r,{...pri,refs:[{id:'a',version:99}]},{id:'bad',now:tm(5)}));assert.throws(()=>savePrivateReview(r,{...pri,reason:''},{id:'bad',now:tm(5)}));});
test('general edit to review record blocks inferred current priority',()=>{let r=savePrivateReview(start(),pri,{id:'review',now:tm(3)});r=saveDraft(r,draft('edited outside review panel'),{id:'review',now:tm(4),revisionOf:'review'});assert.equal(privateReviewList(r)[0].reviewModified,true);assert.throws(()=>savePrivateReview(r,pri,{id:'retry',now:tm(5)}));});

test('automatic exact linked counterargument candidates, no semantic or independent-source claim',()=>{
 let r=start();
 const reply={...draft('linked'),kind:'ai_response',counterargument:'Explicit challenge'};
 r=saveDraft(r,reply,{id:'reply',now:tm(3),related:{id:'a',version:1,requestId:'req'}});
 r=saveDraft(r,{...reply,title:'unlinked'},{id:'unlinked',now:tm(4)});
 let c=privateCounterargumentCandidates(r);
 assert.equal(c.length,1);assert.deepEqual(c[0].refs,[a,{id:'reply',version:1}]);
 assert.equal(c[0].semanticConflictVerified,false);assert.equal(c[0].independentSourceVerified,false);assert.equal(c[0].modelEligible,false);assert.equal(c[0].alertEligible,false);
 assert.equal(c[0].reviewRecorded,false);
 r=savePrivateReview(r,{...con,refs:c[0].refs},{id:'review',now:tm(5)});
 assert.equal(privateCounterargumentCandidates(r)[0].reviewRecorded,true);
 r=saveDraft(r,draft('A changed'),{id:'a',now:tm(6),revisionOf:'a'});
 c=privateCounterargumentCandidates(r);assert.equal(c[0].stale,true);assert.deepEqual(c[0].refs[0],a);assert.equal(c[0].reviewRecorded,false);
 r=saveDraft(r,{...reply,counterargument:''},{id:'reply',now:tm(7),revisionOf:'reply'});
 assert.deepEqual(privateCounterargumentCandidates(r),[]);
});
test('candidate discovery refuses invalid linked sources and never guesses from same topic',()=>{
 const r=start();const reply={...draft('AI'),kind:'ai_response',counterargument:'Explicit challenge'};
 const linked=saveDraft(r,reply,{id:'reply',now:tm(3),related:{id:'a',version:1,requestId:'req'}}).at(-1);
 for(const x of [{...linked,related:{...linked.related,version:2}},{...linked,modelEligible:true},{...linked,visibility:'shared'},{...linked,related:{...linked.related,id:'reply'}}]){
  assert.deepEqual(privateCounterargumentCandidates([...r,x]),[]);
 }
 assert.deepEqual(privateCounterargumentCandidates(r),[]);
});

import {reviewChanges} from '../src/analysis/private-research-review.mjs';
test('17-17 retain legacy ratings, independently change quality and impact, never promote declarations',()=>{
 let r=savePrivateReview(start(),pri,{id:'review',now:tm(3)});
 const full={...pri,stage:'partial',qualityReason:'one source'};
 r=savePrivateReview(r,full,{id:'next',now:tm(4)});
 r=savePrivateReview(r,{...full,quality:'high'},{id:'next2',now:tm(5)});
 r=savePrivateReview(r,{...full,quality:'high',impact:'low'},{id:'next3',now:tm(6)});
 const row=privateReviewList(r)[0];
 assert.deepEqual(reviewChanges(row).map(x=>x.fields),[['stage','qualityReason'],['quality'],['impact']]);
 assert.equal(row.history[0].stage,undefined);assert.equal(row.priority,false);
 for(const x of [pri,{...full,qualityReason:' '},{...full,stage:'model'},{...full,stage:'constructor'}])
  assert.throws(()=>savePrivateReview(r,x,{id:'next4',now:tm(7)}));
 for(const stage of ['unconfirmed','partial','confirmed','refuted']){
  const [x]=privateReviewList(savePrivateReview(start(),{...full,stage},{id:'p',now:tm(3)}));
  assert.equal(x.priority,stage!=='refuted');assert.equal(x.modelEligible,false);assert.equal(x.alertEligible,false);
 }
});
test('17-19 exact contrast tracks retained and changed conclusions without bridging hypotheses, versions or missing reviews',()=>{
 let r=start();
 for(const [i,patch] of [{},{reason:'recheck'},{refs:[b,a],conclusion:'new'},{subject:'Other hypothesis'}].entries())
  r=savePrivateReview(r,{...con,...patch},{id:'c'+i,now:tm(i+3)});
 const row=privateReviewList(r)[0];
 assert.deepEqual(reviewChanges(row).map(x=>x.status),['retained','changed','different-subject']);
 assert.equal(reviewChanges(row)[1].from,con.conclusion);
 assert.equal(reviewChanges(privateReviewList(r.filter(x=>x.id!=='c0'||x.version!==2))[0])[0].status,'gap');
 r=saveDraft(r,draft('A2'),{id:'a',revisionOf:'a',now:tm(7)});
 r=savePrivateReview(r,{...con,refs:[{...a,version:2},b]},{id:'fresh',now:tm(8)});
 assert.equal(privateReviewList(r).length,2);assert.equal(privateReviewList(r)[0].history.length,1);
 assert.throws(()=>savePrivateReview(start(),con,{id:'early',now:tm(1)}));
});
