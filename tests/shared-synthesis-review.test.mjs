import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSynthesisWorksheet,prepareSynthesisDraft,suggestSynthesisTasks,summarizeSynthesisStances,resolveSynthesisRevisionSelection} from '../src/analysis/shared-synthesis-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const record=(n,kind='research',parents=[])=>({id:id(n),request_id:id(n+100),entry_kind:kind,title:'합성 자료 '+n,body:'합성 근거 '+n,topic:'other',ticker:null,source_module:'13',published_date:null,parent_ids:parents.map(id),author_id:'A',created_at:new Date(Date.UTC(2026,0,n)).toISOString()});
const records=[record(1),record(2),record(3,'feedback',[1]),record(4,'ai_answer',[3]),record(5,'derived',[1,2])];
const selection=[1,3,4,5].map(id);
test('transitive shared roots grouped, distinct roots never claimed independent',()=>{
 const w=buildSynthesisWorksheet(records,selection);
 assert.equal(w.selectedCount,4);assert.equal(w.distinctRootCount,2);assert.equal(w.independentEvidenceCount,null);
 assert.deepEqual(w.rootGroups,[{rootId:id(1),sourceIds:selection,sharedOrigin:true},{rootId:id(2),sourceIds:[id(5)],sharedOrigin:false}]);
 assert.equal(w.modelEligible,false);assert.equal(w.reviewStatus,'unverified');assert.equal(w.requiresUserReview,true);
});
test('conflicting notes are preserved, not inferred from popularity',()=>{
 const w=buildSynthesisWorksheet(records,selection,{annotations:[{entryId:id(1),stance:'support',note:' 지지 '},{entryId:id(3),stance:'challenge',note:' 반론 '}]});
 assert.equal(w.sources[0].stance,'support');assert.equal(w.sources[1].note,'반론');assert.equal(w.sources[2].stance,'unclassified');assert.equal(w.hypothesis,'');assert.equal(w.commonPoints,'');
 assert.throws(()=>buildSynthesisWorksheet(records,selection,{annotations:[{entryId:id(2),stance:'support',note:'not selected'}]}));
});
test('missing or invalid genealogy rejected rather than inventing independent sources',()=>{
 assert.throws(()=>buildSynthesisWorksheet(records.filter(r=>r.id!==id(1)),[id(3),id(4)]));
 assert.throws(()=>buildSynthesisWorksheet(records,[id(1),id(1)]));
 assert.throws(()=>buildSynthesisWorksheet([...records,records[0]],selection));
 assert.throws(()=>buildSynthesisWorksheet([record(1,'derived',[3]),record(3,'derived',[1])],[id(1),id(3)]));
});
test('draft preserves all selected references and requires human hypothesis, plan and consent',()=>{
 const w=buildSynthesisWorksheet(records,selection);
 const options={requestId:id(99),title:'합성 가설',hypothesis:'검증 대상 가설',verificationPlan:'기간·지표·반증 조건',differences:'상반된 주장',consent:true};
 const d=prepareSynthesisDraft(w,options);
 assert.equal(d.entry_kind,'derived');assert.deepEqual(d.parent_ids,selection);assert.match(d.body,/미검증 연구가설/);assert.match(d.body,/상반된 주장/);
 assert.throws(()=>prepareSynthesisDraft(w,{...options,consent:false}));assert.throws(()=>prepareSynthesisDraft(w,{...options,hypothesis:''}));assert.throws(()=>prepareSynthesisDraft(w,{...options,verificationPlan:''}));
 assert.throws(()=>prepareSynthesisDraft({...w,modelEligible:true},options));
});

test('454-455 task suggestions use only selected lineage and editable issue or hypothesis, without inferred results',()=>{
 const w=buildSynthesisWorksheet(records,selection),before=structuredClone(w);
 const defaults=suggestSynthesisTasks(w);assert.equal(defaults.length,3);assert.match(defaults[0],/공유 원본에 연결된 4개/);assert.match(defaults[1],/합성 자료 3/);assert.match(defaults[2],/합성 자료 5/);
 const changed=suggestSynthesisTasks(w,{differences:'다른 쟁점',openIssues:' 물가  영향 ',hypothesis:'합성 가설'});
 assert.match(changed[1],/입력 쟁점 「물가 영향」/);assert.ok(!changed[1].includes('다른 쟁점'));assert.match(changed[2],/입력 가설 「합성 가설」/);
 assert.equal(suggestSynthesisTasks(w,{openIssues:'가'.repeat(100)})[1].includes('가'.repeat(65)),false);
 assert.deepEqual(w,before);assert.equal(w.modelEligible,false);assert.equal(w.independentEvidenceCount,null);assert.throws(()=>suggestSynthesisTasks({...w,modelEligible:true}));
 const distinct=buildSynthesisWorksheet(records,[id(1),id(2)]);assert.match(suggestSynthesisTasks(distinct)[0],/원본별 외부 출처/);
});

test('declared stances distinguish opposed, mixed, unclassified and retain every source without inferred consensus',()=>{
 const empty=buildSynthesisWorksheet(records,selection);assert.deepEqual(summarizeSynthesisStances(empty).counts,{support:0,challenge:0,mixed:0,unclassified:4});assert.equal(summarizeSynthesisStances(empty).opposedDeclarations,false);assert.equal(summarizeSynthesisStances(empty).unclassifiedIsNotAgreement,true);
 const w=buildSynthesisWorksheet(records,selection,{annotations:[{entryId:id(1),stance:'support',note:'지지 근거'},{entryId:id(3),stance:'challenge',note:'반증 근거'},{entryId:id(4),stance:'mixed',note:'혼합 근거'}]});
 const summary=summarizeSynthesisStances(w);assert.deepEqual(summary.counts,{support:1,challenge:1,mixed:1,unclassified:1});assert.equal(summary.opposedDeclarations,true);assert.equal(summary.needsCounterReview,true);assert.equal(summary.independentEvidenceCount,null);assert.equal(summary.modelEligible,false);
 const d=prepareSynthesisDraft(w,{requestId:id(99),hypothesis:'가설',verificationPlan:'검증 계획',consent:true});for(const s of w.sources)assert.ok(d.body.includes(s.id));for(const note of ['지지 근거','반증 근거','혼합 근거','미분류는 합의 또는 반론 없음이 아님'])assert.ok(d.body.includes(note));assert.deepEqual(d.parent_ids,selection);
 assert.throws(()=>summarizeSynthesisStances({...w,sources:[w.sources[0],w.sources[0]]}));
 const mixed=buildSynthesisWorksheet(records,[id(1),id(2)],{annotations:[{entryId:id(1),stance:'mixed',note:''}]});assert.equal(summarizeSynthesisStances(mixed).opposedDeclarations,false);assert.equal(summarizeSynthesisStances(mixed).needsCounterReview,true);
});
test('overlength annotated body rejects rather than truncating counterevidence',()=>{
 const many=Array.from({length:10},(_,i)=>record(i+1)),ids=many.map(r=>r.id),w=buildSynthesisWorksheet(many,ids,{annotations:ids.map(entryId=>({entryId,stance:'challenge',note:'가'.repeat(2000)}))});
 assert.throws(()=>prepareSynthesisDraft(w,{requestId:id(99),hypothesis:'가'.repeat(4000),verificationPlan:'가'.repeat(4000),differences:'나'.repeat(4000),consent:true}),/제목\/본문 길이 오류/);
});
test('revision selection preserves previous derived record, all original parents, additional declared evidence and no omissions',()=>{
 const ids=resolveSynthesisRevisionSelection(records,id(5),[id(3),id(1)]);assert.deepEqual(ids,[id(5),id(1),id(2),id(3)]);
 const w=buildSynthesisWorksheet(records,ids,{revisionOf:id(5)});assert.equal(w.revisionOf,id(5));assert.equal(w.sources[0].body,records[4].body);
 const options={requestId:id(99),hypothesis:'수정 가설',verificationPlan:'후속 검증',consent:true};
 assert.throws(()=>prepareSynthesisDraft(w,options),/재검토 이유/);
 const d=prepareSynthesisDraft(w,{...options,differences:'반증 결과로 결론 재검토'});assert.match(d.body,new RegExp('이전 연구기록: '+id(5)));assert.match(d.body,/반증 결과로 결론 재검토/);assert.match(d.body,/이전 기록 유지/);assert.deepEqual(d.parent_ids,[id(1),id(2),id(3),id(5)]);assert.equal(records[4].body,'합성 근거 5');
 assert.throws(()=>buildSynthesisWorksheet(records,[id(5),id(1)],{revisionOf:id(5)}),/직접 원본/);
 assert.throws(()=>resolveSynthesisRevisionSelection(records,id(1)),/파생 연구/);assert.throws(()=>resolveSynthesisRevisionSelection(records,id(5),[id(99)]),/미확보/);
 const many=Array.from({length:10},(_,i)=>record(i+1)),derived=record(11,'derived',many.map((_,i)=>i+1));assert.throws(()=>resolveSynthesisRevisionSelection([...many,derived],derived.id),/10개 이하/);
});
