import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareLinkedResearch,prepareFeedbackPromotion} from '../src/analysis/linked-research-compose.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const root={id:id(1),entry_kind:'research'},feedback={id:id(2),entry_kind:'feedback'};
const draft=(kind='feedback')=>({request_id:id(99),entry_kind:kind,title:' 추가 연구 ',body:' 검증용 의견 ',topic:'technology',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]});
test('feedback and replies preserve immediate parent without mutating source or draft',()=>{
 const d=draft(),before=JSON.stringify(d);const a=prepareLinkedResearch(d,{parent:root,consent:true});const b=prepareLinkedResearch(d,{parent:feedback,consent:true});
 assert.deepEqual(a.parent_ids,[root.id]);assert.deepEqual(b.parent_ids,[feedback.id]);assert.equal(a.body,'검증용 의견');assert.equal(JSON.stringify(d),before);
});
test('AI answer and derived research retain canonical multiple source links',()=>{
 for(const kind of ['ai_answer','derived']){
 const a=prepareLinkedResearch(draft(kind),{parent:feedback,additionalParents:[root.id],consent:true});assert.deepEqual(a.parent_ids,[root.id,feedback.id]);assert.equal(a.entry_kind,kind);assert.equal(a.request_id,id(99));
 }
});
test('promotion creates separate derived record referencing original feedback',()=>{
 const d=draft('derived');const a=prepareFeedbackPromotion(d,{feedback,consent:true});assert.deepEqual(a.parent_ids,[feedback.id]);assert.equal(a.entry_kind,'derived');assert.throws(()=>prepareFeedbackPromotion(d,{feedback:root,consent:true}));assert.throws(()=>prepareFeedbackPromotion(draft(),{feedback,consent:true}));
});
test('rejects duplicate or excess parents and multiple parents for one feedback',()=>{
 assert.throws(()=>prepareLinkedResearch(draft('derived'),{parent:root,additionalParents:[root.id],consent:true}));
 assert.throws(()=>prepareLinkedResearch(draft('derived'),{parent:root,additionalParents:Array.from({length:10},(_,i)=>id(10+i)),consent:true}));
 assert.throws(()=>prepareLinkedResearch(draft(),{parent:root,additionalParents:[feedback.id],consent:true}));
});
test('rejects pre-existing links, invalid target, extra private fields and missing consent',()=>{
 assert.throws(()=>prepareLinkedResearch({...draft(),parent_ids:[feedback.id]},{parent:root,consent:true}));
 assert.throws(()=>prepareLinkedResearch(draft(),{parent:{id:'bad',entry_kind:'research'},consent:true}));
 assert.throws(()=>prepareLinkedResearch({...draft(),private_balance:100},{parent:root,consent:true}));
 assert.throws(()=>prepareLinkedResearch(draft(),{parent:root}));
 assert.throws(()=>prepareLinkedResearch(draft('research'),{parent:root,consent:true}));
});
