import test from 'node:test';
import assert from 'node:assert/strict';
import {assessResearchPriority,selectResearchReviewCandidates} from '../src/analysis/shared-research-priority-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const activity=(n,views)=>({entryId:id(n),viewCount:views,uniqueReaders:Math.min(views,6),feedbackCount:0,discussionParticipants:0,derivedCount:0,researchImportance:null,modelEligible:false});
const item=(n,patch={},views=0,roots=[id(n)])=>({entryId:id(n),rootIds:roots,activity:activity(n,views),assessment:{relevance:'high',urgency:'high',sourceQuality:'unknown',verification:'unverified',independence:'unknown',counterarguments:'unknown',marketReference:'synthetic-risk-01',rationale:'합성 검토 근거',...patch}});
test('zero-view urgent candidate outranks popular routine candidate',()=>{
 const result=selectResearchReviewCandidates([item(1,{relevance:'low',urgency:'low'},10000),item(2)],{limit:1});
 assert.equal(result.candidates[0].entryId,id(2));assert.equal(result.candidates[0].popularity.viewCount,0);
 assert.equal(result.omitted[0].entryId,id(1));assert.equal(result.excludedCount,1);
});
test('popularity and missing activity do not change research priority',()=>{
 const a=assessResearchPriority(item(1)),b=assessResearchPriority(item(1,{},999));
 const c=assessResearchPriority({...item(1),activity:null});
 assert.equal(a.priority,b.priority);assert.equal(a.priority,c.priority);assert.equal(c.popularity,null);
 assert.deepEqual(a.reasons,b.reasons);assert.deepEqual(a.limitations,b.limitations);
});
test('four levels and context requirements are explicit',()=>{
 assert.equal(assessResearchPriority(item(1)).priority,'urgent-review');
 assert.equal(assessResearchPriority(item(1,{urgency:'medium',sourceQuality:'high'})).priority,'priority-review');
 assert.equal(assessResearchPriority(item(1,{marketReference:null})).priority,'needs-context');
 assert.equal(assessResearchPriority(item(1,{relevance:'low',urgency:'low'})).priority,'routine-review');
});
test('shared origin and omitted counterargument references retained across selection limit',()=>{
 const roots=[id(99)],result=selectResearchReviewCandidates([item(1,{},0,roots),item(2,{relevance:'low',urgency:'low',counterarguments:'present'},0,roots)],{limit:1});
 assert.deepEqual(result.rootGroups,[{rootId:id(99),entryIds:[id(1),id(2)],sharedOrigin:true}]);
 assert.deepEqual(result.omitted,[{entryId:id(2),priority:'routine-review',rootIds:roots,counterarguments:'present'}]);
 assert.equal(result.independentEvidenceCount,null);assert.equal(result.selectionIsReviewOnly,true);
});
test('high priority or declared distinct evidence never confers approval',()=>{
 const r=assessResearchPriority(item(1,{sourceQuality:'high',verification:'reviewed-candidate',independence:'declared-distinct',counterarguments:'present'}));
 assert.equal(r.reviewStatus,'unverified');assert.equal(r.independentEvidenceCount,null);assert.equal(r.modelEligible,false);assert.equal(r.modelWeight,null);assert.equal(r.alertEligible,false);assert.equal(r.requiresApproval,true);
 assert.ok(r.limitations.some(s=>s.includes('독립성 미검증')));assert.ok(r.limitations.some(s=>s.includes('상반된 의견')));
});
test('malformed, duplicate and private fields rejected',()=>{
 for(const x of [{...item(1),rootIds:[]},{...item(1),rootIds:[id(1),id(1)]},item(1,{rationale:' '}),item(1,{marketReference:' '}),item(1,{private_balance:42}),item(1,{verification:'approved'}),{...item(1),activity:activity(2,0)},{...item(1),activity:{...activity(1,0),modelEligible:true}}])assert.throws(()=>assessResearchPriority(x));
 assert.throws(()=>selectResearchReviewCandidates([item(1),item(1)]));
 assert.throws(()=>selectResearchReviewCandidates([item(1)],{limit:0}));
});

test('high conditional impact and low confidence remain separate; prioritize review without claiming evidence',()=>{
 const low={relevance:'unknown',urgency:'unknown',marketReference:null,sourceQuality:'low',potentialImpact:'high'};
 const x=assessResearchPriority(item(1,low,0));assert.equal(x.priority,'priority-review');assert.equal(x.assessment.sourceQuality,'low');assert.equal(x.assessment.potentialImpact,'high');assert.equal(x.modelEligible,false);assert.equal(x.alertEligible,false);assert.equal(x.independentEvidenceCount,null);
 assert.equal(assessResearchPriority(item(1,{...low,potentialImpact:'low'},9999)).priority,'needs-context');
 assert.equal(assessResearchPriority(item(1,{...low,potentialImpact:'unknown'})).priority,'needs-context');
 assert.throws(()=>assessResearchPriority(item(1,{...low,potentialImpact:100})));
 assert.equal(Object.hasOwn(assessResearchPriority(item(1)).assessment,'potentialImpact'),false);
});


test('all declared confidence and conditional impact combinations remain separate and non-actionable',()=>{
 const levels=['unknown','low','medium','high'];
 for(const quality of levels)for(const impact of levels)for(const verification of ['unknown','unverified','reviewed-candidate']){
  const p=assessResearchPriority(item(1,{sourceQuality:quality,potentialImpact:impact,verification,relevance:'unknown',urgency:'unknown',marketReference:null}));
  assert.equal(p.assessment.sourceQuality,quality);assert.equal(p.assessment.potentialImpact,impact);assert.equal(p.assessment.verification,verification);
  const prioritize=impact==='high'&&(['unknown','low'].includes(quality)||verification!=='reviewed-candidate');
  assert.equal(p.priority,prioritize?'priority-review':'needs-context');assert.equal(p.reviewStatus,'unverified');assert.equal(p.modelEligible,false);assert.equal(p.modelWeight,null);assert.equal(p.alertEligible,false);
 }
});
test('display-limited high-impact unverified candidate is retained independently from popularity and shared origin',()=>{
 const low={sourceQuality:'low',potentialImpact:'high',relevance:'unknown',urgency:'unknown',marketReference:null};
 const r=selectResearchReviewCandidates([item(1,{relevance:'low',urgency:'low'},9999),item(2,low,0,[id(9)]),item(3,{},0,[id(9)])],{limit:1});
 assert.equal(r.candidates[0].entryId,id(3));assert.equal(r.omitted[0].entryId,id(2));assert.equal(r.omitted[0].priority,'priority-review');assert.equal(r.omitted[1].entryId,id(1));assert.equal(r.excludedCount,2);assert.deepEqual(r.rootGroups.find(g=>g.rootId===id(9)).entryIds,[id(3),id(2)]);assert.equal(r.independentEvidenceCount,null);assert.equal(r.alertEligible,false);assert.equal(r.modelEligible,false);
});
