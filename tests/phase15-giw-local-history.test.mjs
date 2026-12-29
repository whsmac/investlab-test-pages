import test from 'node:test';import assert from 'node:assert/strict';
import {GIW_RECEIPTS,parseGiwHistorySheet,createGiwLocalReader,readGiwWorkbook} from '../src/market/phase15-giw-local-history.mjs';
import {renderGiwLocalHistory} from '../src/ui/phase15-giw-local-history-ui.mjs';
import {LOCAL_HISTORY_SPECS,historyChunk,compareLocalHistory} from '../src/market/phase15-local-history-compare.mjs';
import {periodView} from '../src/market/phase15-model.mjs';import {byId} from '../src/market/phase15-registry.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const day='2026-12-29',serial=d=>(Date.parse(d+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000;
// Synthetic values and markup, no licensed workbook content in repository.
const cells=(r,vals,header=false)=>vals.map((v,i)=>'<c r="'+String.fromCharCode(65+i)+r+'" s="'+(header?3:i===0?1:2)+'"'+(header?' t="s"':'')+'><v>'+v+'</v></c>').join('');
const row=(n,body)=>'<row r="'+n+'">'+body+'</row>';
const fixture=()=>'<worksheet><sheetData>'+row(1,cells(1,[0,1,2,3,4],true))+row(2,cells(2,[serial('2026-12-24'),101.123456789,1,105,99]))+row(3,cells(3,[serial('2026-12-23'),100.123456789,1,110,90]))+row(4,['A','B','C','D','E'].map((c,i)=>'<c r="'+c+'4" s="'+(i?2:1)+'"/>').join(''))+'</sheetData></worksheet>';
test('B171 GIW exact layout uses Index Value and preserves original precision, chronology, source and dates for each symbol',()=>{
 for(const id of ['nasdaq','sox']){const rows=parseGiwHistorySheet(fixture(),id,day);assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>r.date),['2026-12-23','2026-12-24']);assert.equal(rows[1].value,101.123456789);assert.equal(rows[1].source,GIW_RECEIPTS[id].source);assert.equal(rows[1].estimated,false);}
 for(const bad of [fixture().replace('101.123456789','0'),fixture().replace('101.123456789','999'),fixture().replace(String(serial('2026-12-24')),String(serial('2026-12-26'))),fixture().replace(String(serial('2026-12-24')),String(serial('2026-12-23'))),fixture().replace('r="B2"','r="A2"'),fixture().replace('t="s"',''),fixture().replace('<v>101.123456789</v>','<f>A1</f><v>101.123456789</v>')])assert.throws(()=>parseGiwHistorySheet(bad,'nasdaq',day));
 assert.throws(()=>parseGiwHistorySheet(fixture(),'nasdaq','2026-12-23'));
});
test('B171 exact workbook SHA required before decompressing, wrong symbol or cancelled read cannot revive file',async()=>{
 for(const id of ['nasdaq','sox']){
  const r=GIW_RECEIPTS[id],rd=createGiwLocalReader(id),b=new Uint8Array(r.bytes);await rd.open({size:b.length,arrayBuffer:async()=>b.buffer});
  assert.equal(rd.view('3y').status,'error');assert.equal(rd.summary(),null);assert.deepEqual(rd.nativeHistory(),[]);
  let finish;const run=rd.open({size:b.length,arrayBuffer:()=>new Promise(res=>finish=res)});rd.clear();finish(b.buffer);await run;assert.equal(rd.view('3y').status,'idle');
  const other=GIW_RECEIPTS[id==='nasdaq'?'sox':'nasdaq'];await assert.rejects(readGiwWorkbook({size:other.bytes,arrayBuffer:async()=>{throw Error('must not read');}},id,day));
 }
});
test('B171 separate COMP and SOX DOM retains exact private scope and explicit reported precision',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{for(const id of ['nasdaq','sox']){const r=GIW_RECEIPTS[id],rows=parseGiwHistorySheet(fixture(),id,day),v=periodView(byId.get(id),rows,'1d');
 const dom=renderGiwLocalHistory(id,{view:()=>({status:'ready',message:'synthetic',summary:{periods:1},readAt:'test',view:v})},'1d');
 assert.match(dom.textContent,/공식 과거 종가\(보고\)/);assert.match(dom.textContent,/고정 SHA 판본만 읽음/);assert.match(dom.textContent,id==='nasdaq'?/소수 둘째 자리 표기 기준 일치 245일/:/B194 FRED\/GIW 759일 소수 둘째 자리 일치/);assert.ok(descendants(dom).some(n=>n.tag==='svg'));assert.equal(descendants(dom).filter(n=>n.tag==='input').length,1);
 }}finally{globalThis.document=old;}
});
test('B171 raw GIW rows are compared only against exact same report coordinate, never mixed with FRED or rounded values',()=>{
 const id='nasdaq',key='giw-nasdaq-b171',rows=parseGiwHistorySheet(fixture(),id,day),s=LOCAL_HISTORY_SPECS[key],base={...s,asOf:rows[0].date,values:[rows[0].value]},c=historyChunk(key,'exact-receipt',rows);
 let result=compareLocalHistory([base],[c]);assert.equal(result.groups[0].counts.same,1);assert.equal(result.formalAccepted,0);
 result=compareLocalHistory([{...base,source:'Nasdaq, Inc. via FRED'}],[c]);assert.equal(result.groups[0].counts.basisGap,1);
 result=compareLocalHistory([{...base,values:[100.12]}],[c]);assert.equal(result.groups[0].counts.different,1);assert.equal(result.merged,false);
});

import {verifyGiwNextOverlap,giwLatestCandidateDay,parseGiwNextHistorySheet} from '../src/market/phase15-giw-local-history.mjs';
import {inspectGiwZip,readGiwNextSheet} from '../src/market/phase15-giw-next-zip.mjs';
const syntheticBase=()=>Array.from({length:45},(_,i)=>({date:new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10),value:100+i/17})).filter(x=>![0,6].includes(new Date(x.date).getUTCDay()));
test('B180 candidate requires full raw overlap including last old date, 20 common days and newer observations',()=>{
 const base=syntheticBase(),extension={date:'2026-11-16',value:110},next=[...base.slice(-20),extension];
 assert.equal(verifyGiwNextOverlap(base,next).common,20);assert.equal(verifyGiwNextOverlap(base,next).newRows,1);
 for(const bad of [[...base.slice(-19),extension],base,[...next.slice(1),extension],
  next.filter((_,i)=>i!==4),next.map((x,i)=>i===3?{...x,value:x.value+0.000001}:x),
  [...next.slice(0,-2),extension],next.map((x,i)=>i===4?{...x,date:'2026-10-09'}:x)])assert.throws(()=>verifyGiwNextOverlap(base,bad));
});
test('B180 candidate date boundary is New York time rather than KST or browser timezone',()=>{
 assert.equal(giwLatestCandidateDay(new Date('2026-12-28T20:59:59Z')),'2026-12-27');
 assert.equal(giwLatestCandidateDay(new Date('2026-12-28T21:00:00Z')),'2026-12-28');
 assert.equal(giwLatestCandidateDay(new Date('2026-07-06T19:59:59Z')),'2026-07-05');
 assert.equal(giwLatestCandidateDay(new Date('2026-07-06T20:00:00Z')),'2026-07-06');
});
test('B180 bounded parser rejects arbitrary zip and oversize before reading',async()=>{
 for(const bytes of [new ArrayBuffer(22),new ArrayBuffer(524289),new ArrayBuffer(10)])assert.throws(()=>inspectGiwZip(bytes));
 await assert.rejects(readGiwNextSheet({size:524289,arrayBuffer:()=>{assert.fail('oversize');}}));
 const reader=createGiwLocalReader('nasdaq');await reader.openNext({size:2,arrayBuffer:()=>{assert.fail('no exact base');}});assert.equal(reader.view('3y').status,'idle');assert.deepEqual(reader.nativeHistory(),[]);
});
test('B180 separate candidate UI does not promote source, preserves base and separate release',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const rows=parseGiwHistorySheet(fixture(),'nasdaq',day),view=periodView(byId.get('nasdaq'),rows,'1d');
  const root=renderGiwLocalHistory('nasdaq',{view:()=>({status:'ready',message:'base',summary:{periods:1},readAt:'base',view,newer:{status:'ready',message:'원천 미대조',overlap:{common:20,first:'2026-11-01',last:'2026-12-23',newRows:1},view,readAt:'candidate'}})},'1d');
  assert.match(root.textContent,/신규 1행/);assert.match(root.textContent,/원천 미대조/);assert.match(root.textContent,/새 판본만 해제/);assert.equal(descendants(root).filter(n=>n.tag==='input').length,2);assert.equal(descendants(root).filter(n=>n.tag==='svg').length,2);
 }finally{globalThis.document=old;}
});
const pendingFixture=(date='2026-12-28',prices=[0,0,0,0])=>'<worksheet><sheetData>'+row(1,cells(1,[0,1,2,3,4],true))+row(2,cells(2,[serial(date),...prices]))+row(3,cells(3,[serial('2026-12-24'),101.123456789,1,105,99]))+row(4,cells(4,[serial('2026-12-23'),100.123456789,1,110,90]))+row(5,['A','B','C','D','E'].map((c,i)=>'<c r="'+c+'5" s="'+(i?2:1)+'"/>').join(''))+'</sheetData></worksheet>';
test('B185 newest complete zero EOD row is pending, never a price; strict original and all malformed variants fail closed',()=>{
 for(const id of ['nasdaq','sox']){
  const p=parseGiwNextHistorySheet(pendingFixture(),id,day);
  assert.equal(p.pendingDate,'2026-12-28');assert.deepEqual(p.rows,parseGiwHistorySheet(fixture(),id,day));
  assert.throws(()=>parseGiwHistorySheet(pendingFixture(),id,day));
  for(const bad of [pendingFixture('2026-12-28',[0,1,0,0]),pendingFixture('2026-12-26'),pendingFixture('2026-12-30'),pendingFixture('2026-12-24'),pendingFixture().replace('101.123456789','0'),pendingFixture().replace(cells(3,[serial('2026-12-24'),101.123456789,1,105,99]),cells(3,[serial('2026-12-24'),0,0,0,0]))])assert.throws(()=>parseGiwNextHistorySheet(bad,id,day));
  assert.throws(()=>parseGiwNextHistorySheet(pendingFixture(),id,'2026-12-27'));
  assert.equal(parseGiwNextHistorySheet(fixture(),id,day).pendingDate,null);
 }
});
test('B185 identical history can report pending without new values, but no mismatch or short overlap is waived',()=>{
 const base=syntheticBase();
 assert.equal(verifyGiwNextOverlap(base,base,{allowNoNew:true}).newRows,0);
 assert.equal(verifyGiwNextOverlap(base,base,{allowNoNew:true}).common,base.length);
 assert.throws(()=>verifyGiwNextOverlap(base,base));
 for(const bad of [base.slice(-19),base.slice(0,-1),base.map((x,i)=>i===4?{...x,value:x.value+0.01}:x)])assert.throws(()=>verifyGiwNextOverlap(base,bad,{allowNoNew:true}));
});
test('B185 pending UI shows missing date and keeps base chart, never plots a zero or marks update success',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  for(const id of ['nasdaq','sox']){
   const view=periodView(byId.get(id),parseGiwHistorySheet(fixture(),id,day),'1d');
   const root=renderGiwLocalHistory(id,{view:()=>({status:'ready',message:'base',summary:{periods:1,last:'2026-12-24'},readAt:'base',view,newer:{status:'pending',message:'확정 종가 미확보',overlap:{common:759,newRows:0},pendingDate:'2026-12-28',readAt:'candidate',view:null}})},'1d');
   assert.match(root.textContent,/미확정 파일 날짜 2026-12-28/);assert.match(root.textContent,/신규 유효 관측 0행/);assert.match(root.textContent,/기존 원본 종료 2026-12-24/);assert.match(root.textContent,/갱신 성공 아님/);
   assert.equal(descendants(root).filter(n=>n.tag==='svg').length,1);
  }
 }finally{globalThis.document=old;}
});

test('B195 new confirmed source receipts retain distinct B171 and B195 history coordinates',async()=>{
 const {GIW_B195_RECEIPTS}=await import('../src/market/phase15-giw-local-history.mjs');
 for(const id of ['nasdaq','sox']){
  const r=GIW_B195_RECEIPTS[id],b=GIW_RECEIPTS[id];
  assert.notEqual(r.sha,b.sha);assert.equal(r.count,b.count+1);assert.equal(r.overlap,b.count);assert.equal(r.last,'2026-12-28');
  const old=LOCAL_HISTORY_SPECS['giw-'+id+'-b171'],next=LOCAL_HISTORY_SPECS['giw-'+id+'-b195'];
  assert.equal(next.source,old.source);assert.equal(next.edition,'B195');assert.equal(old.edition,'B171');
 }
});
