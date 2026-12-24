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

import {quickDraftSources,saveQuickDraft} from '../src/analysis/knowledge-drafts.mjs';
test('17-14·24 출처 없이 본문만 등록하거나 여러 링크에서 하나를 명시적으로 선택한다',()=>{
 const body='투자 가설 검토\nhttps://example.org/news\nhttps://youtu.be/abcdefghijk\nhttps://www.youtube.com/watch?v=abcdefghijk';
 const sources=quickDraftSources(body);
 assert.deepEqual(sources,['https://example.org/news','https://www.youtube.com/watch?v=abcdefghijk']);
 for(const sourceUrl of ['',...sources]){
  const [d]=saveQuickDraft([],body,{id:'note',now,sourceUrl});
  assert.equal(d.sourceUrl,sourceUrl);
  assert.equal(d.body,body);assert.equal(d.title,'투자 가설 검토');
  assert.deepEqual(d.tickers,[]);assert.equal(d.topic,'other');
  assert.equal(d.visibility,'private_tab');assert.equal(d.modelEligible,false);
  const q=makeAIRequest(d,{requestId:'quick',consent:true});
  assert.equal('sourceUrl' in q.context,false);
 }
 assert.throws(()=>saveQuickDraft([],'링크를 지운 본문',{id:'note',now,sourceUrl:sources[0]}));
});
test('간편 입력은 지원하지 않는 링크를 출처로 승격하지 않는다',()=>{
 const body=['http://example.org','https://u:p@example.org/','https://example.org/?a=b','https://example.org/#abc','문장 안 https://example.org/','https://localhost/'].join('\n');
 assert.deepEqual(quickDraftSources(body),[]);
 assert.equal(saveQuickDraft([],body,{id:'note',now})[0].sourceUrl,'');
});

import {appendPrivateReply,privateThread} from '../src/analysis/knowledge-drafts.mjs';
import {exportBackup,restoreBackup} from '../src/analysis/knowledge-backup.mjs';
test('17-29 질문·AI 답변·추가 질문·가설은 원본 수정 후에도 당시 버전에 연결된다',()=>{
 let r=saveDraft([],{...draft,kind:'question'},{id:'q',now});
 for(const kind of ['ai_response','question','idea','research_note']){
  r=appendPrivateReply(r,'본문 '+kind,{parent:r.at(-1),kind,requestId:'ref-'+r.length,id:'reply-'+r.length,now});
 }
 r=saveDraft(r,{...draft,title:'다른 버전'},{id:'q',now,revisionOf:'q'});
 const copy=restoreBackup(exportBackup(r,{consent:true}),[],{consent:true});
 assert.deepEqual(copy,r);
 const group=privateThread(copy,r[3]);
 assert.deepEqual(group.map(x=>x.record.body),[draft.body,'본문 ai_response','본문 question','본문 idea','본문 research_note']);
 assert.equal(group[3].parent,copy[2]);
 assert.equal(group[1].parent.version,1);
 assert.equal(privateThread(copy,r.at(-1)).length,1);
 assert.ok(group.every(x=>x.record.modelEligible===false&&x.record.visibility==='private_tab'));
});
test('17-29 다른 원본 버전, 요청 재사용, 비허용 유형과 끊긴 연결 거절',()=>{
 const opts={id:'reply',now,parent:rows()[0],kind:'idea',requestId:'ref'};
 const r=appendPrivateReply(rows(),'후속',opts);
 for(const patch of [{parent:{id:'local-one',version:2}},{kind:'news'},{requestId:'ref'}])
  assert.throws(()=>appendPrivateReply(r,'두 번째',{...opts,id:'next',requestId:'new',...patch}));
 assert.throws(()=>privateThread(r.slice(1),r[1]));
 assert.equal(r.length,2);
});

import {readTranscriptPreview,transcriptExcerpt,MAX_TRANSCRIPT_PREVIEW_BYTES} from '../src/analysis/knowledge-drafts.mjs';
test('17-28 긴 대화 원문에서 직접 선택한 범위만 가져오며 잘린 문자와 빈 범위를 거부한다',()=>{
 const bytes=new TextEncoder().encode('가'.repeat(5001)+'\r\n질문😀\r답변');
 const text=readTranscriptPreview(bytes,'AI.TXT');
 assert.equal(transcriptExcerpt(text,5002,text.length),'질문😀\n답변');
 assert.throws(()=>transcriptExcerpt(text,5002,5005));
 assert.throws(()=>transcriptExcerpt(text,5001,5002));
 assert.throws(()=>transcriptExcerpt(text,0,5001));
 assert.throws(()=>transcriptExcerpt(text,0,0));
 assert.throws(()=>readTranscriptPreview(new Uint8Array(MAX_TRANSCRIPT_PREVIEW_BYTES+1),'AI.txt'));
 assert.throws(()=>readTranscriptPreview(bytes,'AI.mp3'));
 assert.throws(()=>readTranscriptPreview(Uint8Array.of(255),'AI.txt'));
});

import {COLLECTION_ROUTES} from '../src/analysis/knowledge-drafts.mjs';
test('nine optional collection routes stay searchable without changing original text',()=>{
 assert.equal(new Set(COLLECTION_ROUTES).size,9);
 for(const route of COLLECTION_ROUTES){
  const records=saveQuickDraft([],'원문',{now,id:'base',route});
  assert.equal(records[0].body,'원문');
  assert.equal(searchDrafts(records,{query:route}).length,1);
  const reply=appendPrivateReply(records,'답글',{parent:records[0],kind:'question',requestId:'ref',id:'q',now,route});
  assert.equal(reply[1].evidence,'수집 경로(직접 선택) · '+route);
 }
 assert.throws(()=>saveQuickDraft([],'원문',{now,id:'base',route:'미지정값'}),/수집 경로/);
});

import {STRATEGIES,comparisonRequest,comparisonReport} from '../src/analysis/knowledge-strategy-comparison.mjs';
test('22-18 every pair compares exactly three scenarios with separate risks and conditions',()=>{
 for(const a of STRATEGIES)for(const b of STRATEGIES){
  if(a===b){assert.throws(()=>comparisonRequest(a,b,'q'));continue;}
  const q=comparisonRequest(a,b,'q');
  const rows=q.rows.map(r=>({...r,benefit:'이점',risk:'위험',condition:'전제'})).reverse();
  const render=(data=rows,token='q')=>comparisonReport(JSON.stringify({token,rows:data}),q);
  assert.ok(render().indexOf('상승')<render().indexOf('급락'));
  assert.equal(render().split('전제조건').length,7);
  assert.throws(()=>render(rows,'other'));
  assert.throws(()=>render(rows.slice(1)));
  for(const patch of [{risk:''},{condition:'a'.repeat(181)},{benefit:'x\ny'},{extra:true},rows[1]]){
   assert.throws(()=>render([{...rows[0],...patch},...rows.slice(1)]));
  }
 }
});

import {readResearchTable,researchTableExcerpt,TABLE_PREVIEW_LIMIT} from '../src/analysis/knowledge-table-preview.mjs';
const tableBytes=text=>new TextEncoder().encode(text);
const readTable=(text,name='selected.csv')=>readResearchTable(tableBytes(text),name,{consent:true});
test('research table preserves quoted delimiters, multiline cells, empty/trailing and duplicate header fields',()=>{
 const parsed=readTable('\uFEFF제목,제목,금액\r\n"셀,내용","따옴표 ""예""","줄1\r\n줄2"\r\n,,0\r\n\r\n끝,');
 assert.deepEqual(parsed.rows,[['제목','제목','금액'],['셀,내용','따옴표 "예"','줄1\r\n줄2'],['','','0'],[''],['끝','']]);
 assert.equal(parsed.columns,3);
 const tsv=readTable('숫자\t수식\t태그\n001\t=1+2\t<script>','test.tsv');
 assert.deepEqual(tsv.rows[1],['001','=1+2','<script>']);
});
test('research table consent, UTF-8, file extension, bounded rows and columns fail closed',()=>{
 assert.throws(()=>readResearchTable(tableBytes('a,b'),'a.csv'),/권한/);
 assert.throws(()=>readResearchTable(new Uint8Array([0xff]),'a.csv',{consent:true}),/UTF-8/);
 for(const ext of ['a.xlsx','a.xls','a.pdf','a.csv.exe'])assert.throws(()=>readTable('a,b',ext),/CSV 또는 TSV/);
 for(const s of ['"unclosed','"quoted"bad','a"b','a\u0000b','\n,\n'])assert.throws(()=>readTable(s));
 assert.throws(()=>readTable(Array(1001).fill('1').join('\n')),/1,000행/);
 assert.throws(()=>readTable(Array(51).fill('1').join(',')),/50열/);
 assert.throws(()=>readResearchTable(new Uint8Array(TABLE_PREVIEW_LIMIT+1),'a.csv',{consent:true}),/512KB/);
});
test('research table extraction selects exact range with missing cells distinct, no formulas or numbers interpreted',()=>{
 const table=readTable('h1,h2,h3\n001,=1+2,<img>\nend,\nlast');
 const result=researchTableExcerpt(table,{firstRow:2,lastRow:4,firstColumn:2,lastColumn:3});
 assert.match(result,/원본 행 2~4 · 열 2~3/);
 assert.ok(result.endsWith('2행: ["=1+2","<img>"]\n3행: ["",null]\n4행: [null,null]'));
 assert.ok(!result.includes('001'));
 for(const bounds of [{firstRow:0,lastRow:4,firstColumn:2,lastColumn:3},{firstRow:2,lastRow:5,firstColumn:1,lastColumn:1},{firstRow:2,lastRow:2,firstColumn:3,lastColumn:2},{firstRow:1,lastRow:1,firstColumn:1.5,lastColumn:3}])assert.throws(()=>researchTableExcerpt(table,bounds),/범위/);
 assert.throws(()=>researchTableExcerpt(readTable('x'.repeat(5000)),{firstRow:1,lastRow:1,firstColumn:1,lastColumn:1}),/5,000자/);
});

import {openResearchXlsxZip,readXlsxResearchWorkbook,xlsxCrc32} from '../src/analysis/knowledge-xlsx-preview.mjs';
import {researchZip,researchXlsx} from './fixtures/research-xlsx.mjs';
test('XLSX bounded archive verifies CRC, central path, expanded size and cancellation',async()=>{
 assert.equal(xlsxCrc32(Buffer.from('123456789')),0xcbf43926);
 const fixture=researchZip([['xl/a.xml','hello']]);
 const zip=openResearchXlsxZip(fixture);assert.equal(Buffer.from(await zip.read('xl/a.xml')).toString(),'hello');
 assert.throws(()=>openResearchXlsxZip(researchZip([['../bad','x']])),/XLSX/);
 assert.throws(()=>openResearchXlsxZip(researchZip([['xl/a.xml','x'],['xl/a.xml','y']])),/XLSX/);
 assert.throws(()=>openResearchXlsxZip(researchZip([['xl/a.xml','x'.repeat(1024*1024+1)]])),/XLSX/);
 const damaged=Buffer.from(fixture);damaged[damaged.length-22-('xl/a.xml'.length+46)+16]^=1;damaged[14]^=1;
 await assert.rejects(openResearchXlsxZip(damaged).read('xl/a.xml'),/XLSX/);
 await assert.rejects(openResearchXlsxZip(fixture,{active:()=>false}).read('xl/a.xml'),/조건/);
 await assert.rejects(readXlsxResearchWorkbook(researchXlsx(),'own.xlsx'),/권한/);
});

import {inspectResearchPhoto,boundedPhotoDimensions} from '../src/analysis/knowledge-photo-preflight.mjs';
test('photo header preflight requires real PNG/JPEG signature and bounds raster dimensions before browser decode',()=>{
 const png=Buffer.alloc(24);Buffer.from([137,80,78,71,13,10,26,10]).copy(png);png.writeUInt32BE(13,8);png.write('IHDR',12);png.writeUInt32BE(3000,16);png.writeUInt32BE(4000,20);
 assert.deepEqual(inspectResearchPhoto(png,'image/png'),{width:3000,height:4000});
 assert.throws(()=>inspectResearchPhoto(png,'image/jpeg'),/JPEG/);
 const large=Buffer.from(png);large.writeUInt32BE(9000,16);large.writeUInt32BE(9000,20);assert.throws(()=>inspectResearchPhoto(large,'image/png'),/크기/);
 const invalid=Buffer.from(png);invalid.writeUInt32BE(0,16);assert.throws(()=>inspectResearchPhoto(invalid,'image/png'),/크기/);
 const jpg=Buffer.alloc(24);Buffer.from([255,216,255,192,0,11,8,0,2,0,3,1,1,17,0,255,217]).copy(jpg);
 assert.deepEqual(inspectResearchPhoto(jpg,'image/jpeg'),{width:3,height:2});
 const broken=Buffer.from(jpg);broken.writeUInt16BE(65535,4);assert.throws(()=>inspectResearchPhoto(broken,'image/jpeg'),/구간/);
 assert.throws(()=>inspectResearchPhoto(Buffer.from('not an image'),'image/png'));
 assert.throws(()=>inspectResearchPhoto(png,'image/gif'));
 assert.equal(boundedPhotoDimensions(12001,1),false);assert.equal(boundedPhotoDimensions(6000,5000),true);
});

import {inspectPrivatePdf,privatePdfReference,readPrivatePdfReferences,appendPrivatePdfReference} from '../src/analysis/knowledge-pdf-reference.mjs';
test('private PDF identity only: same-byte renamed original matches, changed bytes do not, canonical reference preserves existing body',async()=>{
 const bytes='%PDF-1.7\nsynthetic original';
 const a=await inspectPrivatePdf(new File([bytes],'original.pdf',{type:'application/pdf'}));
 const b=await inspectPrivatePdf(new File([bytes],'renamed.PDF',{type:''}));
 assert.deepEqual(a,b);assert.equal(a.sha256.length,64);assert.equal(a.size,bytes.length);
 assert.notEqual((await inspectPrivatePdf(new File([bytes+'!'],'other.pdf',{type:'application/pdf'}))).sha256,a.sha256);
 await assert.rejects(()=>inspectPrivatePdf(new File(['invalid'],'bad.pdf',{type:'application/pdf'})));
 await assert.rejects(()=>inspectPrivatePdf(new File([bytes],'bad.txt',{type:'application/pdf'})));
 await assert.rejects(()=>inspectPrivatePdf(new File([bytes],'bad.pdf',{type:'image/jpeg'})));
 const line=privatePdfReference(a),body=appendPrivatePdfReference('연구 내용',a);
 assert.equal(body,'연구 내용\n'+line);assert.deepEqual(readPrivatePdfReferences(body),[a]);assert.equal(appendPrivatePdfReference(body,a),body);
 assert.equal(appendPrivatePdfReference('',a),'PDF 연구자료\n'+line);
 assert.equal(appendPrivatePdfReference('x'.repeat(5000),a),null);
 assert.equal(appendPrivatePdfReference(body,{...a,size:a.size+1}),null);
 assert.equal(readPrivatePdfReferences(body+'\n'+line),null);
 assert.equal(readPrivatePdfReferences('PDF 원본 지문: invalid'),null);
 assert.equal(readPrivatePdfReferences(' PDF 원본 지문: '+a.sha256+' / '+a.size+' bytes'),null);
 assert.doesNotMatch(body,/original\.pdf|synthetic original/);
 let three=body;for(const c of ['b','c'])three=appendPrivatePdfReference(three,{sha256:c.repeat(64),size:1});
 assert.equal(readPrivatePdfReferences(three).length,3);assert.equal(appendPrivatePdfReference(three,{sha256:'d'.repeat(64),size:1}),null);
});
