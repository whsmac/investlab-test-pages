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
 assert.match(dom.textContent,/공식 과거 종가\(보고\)/);assert.match(dom.textContent,/고정 SHA 판본만 읽음/);assert.match(dom.textContent,id==='nasdaq'?/소수 둘째 자리 표기 기준 일치 245일/:/FRED 원판과 실제 행별 수치 대조 미실시/);assert.ok(descendants(dom).some(n=>n.tag==='svg'));assert.equal(descendants(dom).filter(n=>n.tag==='input').length,1);
 }}finally{globalThis.document=old;}
});
test('B171 raw GIW rows are compared only against exact same report coordinate, never mixed with FRED or rounded values',()=>{
 const id='nasdaq',key='giw-nasdaq-b171',rows=parseGiwHistorySheet(fixture(),id,day),s=LOCAL_HISTORY_SPECS[key],base={...s,asOf:rows[0].date,values:[rows[0].value]},c=historyChunk(key,'exact-receipt',rows);
 let result=compareLocalHistory([base],[c]);assert.equal(result.groups[0].counts.same,1);assert.equal(result.formalAccepted,0);
 result=compareLocalHistory([{...base,source:'Nasdaq, Inc. via FRED'}],[c]);assert.equal(result.groups[0].counts.basisGap,1);
 result=compareLocalHistory([{...base,values:[100.12]}],[c]);assert.equal(result.groups[0].counts.different,1);assert.equal(result.merged,false);
});
