import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateResearchActivity} from '../src/analysis/research-activity-metrics.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const entryId=id(1),other=id(2),a=id(11),b=id(12);
const view=(user,n,entry=entryId)=>({user_id:user,request_id:id(n),entry_id:entry});
const read=(user,entry=entryId)=>({user_id:user,entry_id:entry});
const linked=(n,author,kind,parents=[entryId])=>({id:id(n),author_id:author,entry_kind:kind,parent_ids:parents});
const input={entryId,views:[],reads:[],entries:[]};
test('empty metrics do not imply research importance or model eligibility',()=>{
 assert.deepEqual(aggregateResearchActivity(input),{entryId,viewCount:0,uniqueReaders:0,feedbackCount:0,discussionParticipants:0,derivedCount:0,researchImportance:null,modelEligible:false});
});
test('retries deduplicate while separate views and distinct readers are counted independently',()=>{
 const v=view(a,21);
 const x=aggregateResearchActivity({...input,views:[v,{...v},view(a,22),view(b,23),view(b,24,other)],reads:[read(a),read(a),read(b),read(b,other)]});
 assert.equal(x.viewCount,3);assert.equal(x.uniqueReaders,2);assert.ok(!Object.hasOwn(x,'user_id'));
});
test('feedback and direct derived lineage counted separately without double counting participants',()=>{
 const x=aggregateResearchActivity({...input,entries:[linked(31,a,'feedback'),linked(32,a,'feedback'),linked(33,b,'feedback'),linked(34,a,'derived',[entryId,other]),linked(35,a,'ai_answer'),linked(36,b,'feedback',[other])]});
 assert.equal(x.feedbackCount,3);assert.equal(x.discussionParticipants,2);assert.equal(x.derivedCount,1);assert.equal(x.researchImportance,null);assert.equal(x.modelEligible,false);
});
test('rejects conflicting retries, duplicate entries and duplicate parent references',()=>{
 assert.throws(()=>aggregateResearchActivity({...input,views:[view(a,21),view(a,21,other)]}),/conflicting/);
 const e=linked(31,a,'feedback');assert.throws(()=>aggregateResearchActivity({...input,entries:[e,e]}),/lineage/);
 assert.throws(()=>aggregateResearchActivity({...input,entries:[linked(34,a,'derived',[entryId,entryId])]}),/lineage/);
 assert.throws(()=>aggregateResearchActivity({...input,reads:[read('invalid')]}),/invalid read/);
});
