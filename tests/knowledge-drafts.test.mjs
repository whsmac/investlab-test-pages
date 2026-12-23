import test from 'node:test';import assert from 'node:assert/strict';import {saveDraft,searchDrafts,makeAIRequest,parseAIResponse,normalizeDraft,readQuickTranscript} from '../src/analysis/knowledge-drafts.mjs';
const now='2026-12-10T01:00:00.000Z',draft={kind:'video',topic:'technology',tickers:['TSLA'],title:'로보택시 연구',body:'주장 <img src=x onerror=alert(1)>',sourceUrl:'https://www.youtube.com/watch?v=example',author:'작성자',publishedDate:'2026-12-01',observedDate:'',expiresDate:'2026-12-09',evidence:'추가 확인',counterargument:'반론'};
const rows=()=>saveDraft([],draft,{id:'local-one',now});
test('private append and immutable prior versions',()=>{const r=rows(),next=saveDraft(r,{...draft,title:'새 제목'},{id:'local-one',revisionOf:'local-one',now});assert.equal(r.length,1);assert.equal(r[0].title,draft.title);assert.equal(next[1].version,2);assert.equal(next[1].previousVersion,1);assert.equal(next[1].visibility,'private_tab');assert.equal(next[1].modelEligible,false);assert.equal(searchDrafts(next,{query:'새 제목'}).length,1);assert.equal(searchDrafts(next,{query:'로보택시'}).length,0);});
test('search and expiry',()=>{const r=rows();assert.equal(searchDrafts(r,{ticker:'TSLA',query:'추가 확인',asOf:'2026-12-10'})[0].expired,true);assert.equal(searchDrafts(r,{ticker:'NDX'}).length,0);assert.equal(searchDrafts(r,{topic:'credit'}).length,0);});
test('unsafe URL, bad dates, unknown fields, duplicate ids rejected',()=>{for(const d of [{...draft,sourceUrl:'javascript:alert(1)'},{...draft,sourceUrl:'https://user:pass@example.org/'},{...draft,publishedDate:'2026-02-30'},{...draft,visibility:'public'},{...draft,tickers:['TQQQ']}])assert.throws(()=>normalizeDraft(d));assert.throws(()=>saveDraft(rows(),draft,{id:'local-one',now}));});
test('metadata export only with consent, raw text opt-in',()=>{const r=rows()[0];assert.throws(()=>makeAIRequest(r,{requestId:'r1'}));const q=makeAIRequest(r,{requestId:'r1',consent:true});assert.equal(q.context.title,undefined);assert.equal(q.context.sourceUrl,undefined);assert.equal(q.context.body,undefined);assert.equal(JSON.stringify(q).includes('local-one'),false);assert.equal(makeAIRequest(r,{requestId:'r2',consent:true,includeText:true}).context.body,draft.body);});
test('response matches request and never promotes claim',()=>{const q=makeAIRequest(rows()[0],{requestId:'r1',consent:true}),a={format:'INVESTLAB_KNOWLEDGE_AI_RESPONSE_V1',requestId:'r1',summary:'검토',counterargument:'반론',verificationSteps:'공시 확인'};assert.equal(parseAIResponse(JSON.stringify(a),q).modelEligible,false);for(const x of [{...a,requestId:'r2'},{...a,verified:true},{...a,summary:''}])assert.throws(()=>parseAIResponse(JSON.stringify(x),q));assert.throws(()=>parseAIResponse(' '.repeat(65537),q));});
test('AI response preserves original version linkage',()=>{const r=rows(),related={id:'local-one',version:1,requestId:'r1'};const n=saveDraft(r,{...draft,kind:'ai_response'},{id:'response-one',now,related});assert.deepEqual(n[1].related,related);assert.throws(()=>saveDraft(r,draft,{id:'response-one',now,related:{...related,version:2}}));});

test('historical search uses only versions registered by the selected KST day',()=>{
 const first=saveDraft([],draft,{id:'one',now:'2026-12-09T14:59:59.000Z'});
 const later=saveDraft(first,{...draft,title:'나중 수정'},{id:'one',revisionOf:'one',now:'2026-12-09T15:00:00.000Z'});
 const all=saveDraft(later,{...draft,title:'나중 신규'},{id:'two',now:'2026-12-10T01:00:00.000Z'});
 assert.deepEqual(searchDrafts(all,{asOf:'2026-12-09'}).map(x=>[x.id,x.version]),[['one',1]]);
 assert.equal(searchDrafts(all,{asOf:'2026-12-09',query:'나중'}).length,0);
 assert.equal(searchDrafts(all,{asOf:'2026-12-08'}).length,0);
 assert.equal(searchDrafts(all,{asOf:'2026-12-10'}).length,2);
});
test('related original must exist at the response record timestamp',()=>{
 const r=rows(),related={id:'local-one',version:1,requestId:'r1'};
 assert.throws(()=>saveDraft(r,{...draft,kind:'ai_response'},{id:'response',now:'2026-12-09T01:00:00.000Z',related}),/관련 자료/);
 assert.equal(saveDraft(r,{...draft,kind:'ai_response'},{id:'response',now,related}).length,2);
});

test('local transcript preserves text and normalizes textarea line endings, never parses markup',()=>{const enc=new TextEncoder();assert.equal(readQuickTranscript(enc.encode('  질문\r\n답변 <script>\r  '),'AI.TXT'),'  질문\n답변 <script>\n  ');for(const v of ['','  ','a'.repeat(5001),'a\u0000b'])assert.throws(()=>readQuickTranscript(enc.encode(v),'a.txt'));assert.throws(()=>readQuickTranscript(Uint8Array.of(255),'a.txt'),/UTF-8/);assert.throws(()=>readQuickTranscript(enc.encode('valid text'),'a.pdf'));assert.equal(readQuickTranscript(enc.encode('가'.repeat(5000)),'a.txt').length,5000);});
import './private-research-review.test.mjs';
