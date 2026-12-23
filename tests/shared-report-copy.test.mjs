import test from 'node:test';import assert from 'node:assert/strict';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
import {reportCopyText} from '../src/analysis/shared-report-copy.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const base={entry_kind:'research',title:'합성 원본',body:'원본 근거',topic:'rates',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]};
let records=appendDemoShared([],{...base,request_id:id(11)},{id:id(1),author:'A',now:'2024-01-01T00:00:00Z',consent:true}).records;
records=appendDemoShared(records,{...base,request_id:id(12),entry_kind:'derived',parent_ids:[id(1)],title:'후속 연구',body:'합성 반론'},{id:id(2),author:'B',now:'2024-01-02T00:00:00Z',consent:true}).records;
records=appendDemoShared(records,{...base,request_id:id(13),title:'미선택 연구',body:'미선택 본문'},{id:id(3),author:'A',now:'2024-01-02T01:00:00Z',consent:true}).records;
const r=assembleSharedReport({records,kind:'daily',end:'2024-01-02',asOf:'2024-01-03T00:00:00Z',id:'copy-test',selectedIds:[id(2)],stances:{[id(2)]:'counter'},agenda:'추가 검증'},{consent:true});
test('copy only selected report and ancestors with source IDs, stance and limitations',()=>{const t=reportCopyText(r,{consent:true});for(const v of ['합성 연구자료','후속 연구','반대 근거','합성 반론','원본 근거',id(1),id(2),'추가 검증','모델 반영·경보·자동 전송 없음'])assert.ok(t.includes(v),v);assert.ok(!t.includes('미선택 본문'));assert.ok(t.indexOf('후속 연구')<t.indexOf('연결 원본 (선택 외 계보)'));});
test('consent and exact validated snapshot required',()=>{assert.throws(()=>reportCopyText(r));assert.throws(()=>reportCopyText({...r,rootCount:100},{consent:true}));assert.throws(()=>reportCopyText({...r,account:'private'},{consent:true}));});

import {reportDiscussionSummary} from '../src/analysis/shared-report-discussion-summary.mjs';
test('451-452 discussion summary counts only explicit selected classifications and deduplicates unclassified linked discussion',()=>{
 let rr=records;rr=appendDemoShared(rr,{...base,request_id:id(14),entry_kind:'ai_answer',parent_ids:[id(1),id(2)],title:'합성 연결 의견',body:'분류하지 않은 의견'},{id:id(4),author:'B',now:'2024-01-02T02:00:00Z',consent:true}).records;
 rr=appendDemoShared(rr,{...base,request_id:id(15),entry_kind:'feedback',parent_ids:[id(4)],title:'합성 단일 원본 의견',body:'후속 의견 원문'},{id:id(5),author:'A',now:'2024-01-02T03:00:00Z',consent:true}).records;
 const q=assembleSharedReport({records:rr,kind:'weekly',end:'2024-01-02',asOf:'2024-01-03T00:00:00Z',id:'summary-test',selectedIds:[id(1),id(2)],stances:{[id(1)]:'support',[id(2)]:'counter'},includeDiscussion:true,agenda:'반증 확인'},{consent:true});
 const s=reportDiscussionSummary(q);assert.deepEqual(s.groups.map(g=>g.rows.map(x=>x.id)),[[id(1)],[id(2)],[]]);assert.deepEqual(s.unclassified.map(x=>x.id),[id(4),id(5)]);assert.equal(s.independentEvidenceCount,null);assert.equal(s.modelEligible,false);
 const t=reportCopyText(q,{consent:true});assert.match(t,/지지 근거 1건/);assert.match(t,/반대 근거 1건/);assert.match(t,/미분류 연결 의견·AI 답변 2건/);assert.ok(!t.includes('미선택 본문'));assert.match(t,/반증 확인/);
});

test('456-457 weekly and monthly draft copy includes summary, evidence, agenda and missing-data disclaimer',()=>{for(const kind of ['weekly','monthly']){const q=assembleSharedReport({records,kind,end:'2024-01-02',asOf:'2024-01-03T00:00:00Z',id:'draft-'+kind,selectedIds:[id(2),id(1)],stances:{[id(2)]:'counter',[id(1)]:'support'},agenda:'합성 안건 검토'},{consent:true});const text=reportCopyText(q,{consent:true});assert.match(text,kind==='weekly'?/주간 종합 연구자료/:/월간 토의자료/);for(const v of ['1. 후속 연구','2. 합성 원본','합성 반론','원본 근거','지지 근거 1건','반대 근거 1건','핵심 토의 안건','합성 안건 검토','실제 자료 연결 미완료'])assert.ok(text.includes(v),v);assert.ok(!text.includes('미선택 본문'));}});

test('기간 확인을 위해 보존한 미선택 후속 자료는 복사하지 않는다',()=>{
 for(const includeDiscussion of [false,true]){
  const saved=assembleSharedReport({records,kind:'daily',end:'2024-01-02',asOf:r.asOf,id:'older',selectedIds:[id(1)],includeDiscussion},{consent:true});
  assert.deepEqual(saved.records.map(x=>x.id),[id(1),id(2)]);
  const copy=reportCopyText(saved,{consent:true});
  assert.match(copy,/원본 근거/);
  assert.doesNotMatch(copy,/합성 반론|후속 연구/);
  assert.ok(!copy.includes(id(2)));
 }
});
test('기간 확인용 의견은 의견 포함을 직접 선택할 때만 복사한다',()=>{
 const reply=appendDemoShared(records.slice(0,1),{...base,request_id:id(14),entry_kind:'feedback',parent_ids:[id(1)],title:'당시 의견',body:'후속 의견 내용'},{id:id(4),author:'B',now:'2024-01-02T01:00:00Z',consent:true}).records;
 for(const includeDiscussion of [false,true]){
  const saved=assembleSharedReport({records:reply,kind:'daily',end:'2024-01-02',asOf:r.asOf,id:'reply',selectedIds:[id(1)],includeDiscussion},{consent:true});
  assert.equal(saved.records.length,2);
  const copy=reportCopyText(saved,{consent:true});
  assert.equal(copy.includes('후속 의견 내용'),includeDiscussion);
  assert.equal(copy.includes(id(4)),includeDiscussion);
 }
});

test('주간·월간·지정 기간에서 복원용 후속 글과 그 글의 다른 원본을 함께 제외한다',()=>{
 const older=appendDemoShared(records.slice(0,1),{...base,request_id:id(15),title:'후속 글 전용 부모',body:'다른 원문'},{id:id(5),author:'A',now:'2024-01-03T00:00:00Z',consent:true}).records;
 const all=appendDemoShared(older,{...base,request_id:id(16),entry_kind:'derived',title:'기간 증빙',body:'후속 글',parent_ids:[id(1),id(5)]},{id:id(6),author:'B',now:'2024-02-15T00:00:00Z',consent:true}).records;
 for(const kind of ['weekly','monthly','custom']){
  const saved=assembleSharedReport({records:all,kind,...(kind==='custom'?{start:'2024-02-10'}:{}),end:'2024-02-15',asOf:'2024-02-16T00:00:00Z',id:'old-'+kind,selectedIds:[id(1)],includeDiscussion:true},{consent:true});
  assert.equal(saved.records.length,3);
  const copy=reportCopyText(saved,{consent:true});
  assert.match(copy,/원본 근거/);
  assert.doesNotMatch(copy,/후속 글|기간 증빙|다른 원문/);
  assert.ok(!copy.includes(id(5))&&!copy.includes(id(6)));
 }
});
