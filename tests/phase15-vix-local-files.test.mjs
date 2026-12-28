import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalVixReader,projectExistingVixFiles} from '../src/market/phase15-vix-local-files.mjs';
import {renderVixLocalFiles} from '../src/ui/phase15-vix-local-files-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const c='DATE,OPEN,HIGH,LOW,CLOSE\n12/01/2026,11,15,10,13\n12/07/2026,12,16,11,14\n12/08/2026,13,17,12,15\n12/09/2026,14,18,13,16\n';
const f='observation_date,VIXCLS\n2026-12-01,13\n2026-12-07,14\n2026-12-08,15\n';
const file=s=>({size:s.length,text:async()=>s}),now=()=>new Date('2026-12-28T12:00:00Z');
test('local viewer uses only matching B125-format closes, same period engine, no latest-date fill or actual collection',async()=>{
 const audit=projectExistingVixFiles(c,f,'2026-12-28');
 assert.equal(audit.rows.length,3);assert.equal(audit.audit.overlap.cboeOnly,1);assert.equal(audit.rows.at(-1).date,'2026-12-08');
 const reader=createLocalVixReader({now});await reader.open(file(c),file(f));
 const result=reader.view('1d');assert.equal(result.status,'ready');assert.equal(result.view.latest.date,'2026-12-08');assert.equal(result.view.change.value,1);assert.equal(result.view.change.unit,'pt');
 assert.match(reader.summary(),/정기 수집 아님/);assert.equal(result.audit.collectionPerformed,false);
 reader.clear();assert.equal(reader.view('1d').view,null);assert.equal(reader.summary(),null);
});
test('no stale data after cleared pending selection, latest common conflict, oversized/wrong file',async()=>{
 const reader=createLocalVixReader({now});
 let resolve;const pending=new Promise(r=>resolve=r);const read=reader.open({size:c.length,text:()=>pending},file(f));
 reader.clear();resolve(c);await read;assert.equal(reader.view('1d').status,'idle');
 await reader.open(file(c),file(f.replace('2026-12-08,15','2026-12-08,99')));assert.equal(reader.view('1d').status,'error');assert.equal(reader.view('1d').view,null);
 await reader.open({size:2_000_001,text:()=>{throw Error('must not read')}},file(f));assert.equal(reader.view('1d').status,'error');
 await reader.open(file(f),file(c));assert.equal(reader.view('1d').status,'error');
});
test('local VIX chart renders separate actual dates and file status, no external source link or upload form',async()=>{
 const reader=createLocalVixReader({now});const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const pre=renderVixLocalFiles(reader,'1d');assert.equal(descendants(pre).filter(x=>x.tag==='input'&&x.type==='file').length,2);
  assert.ok(!descendants(pre).some(x=>x.tag==='svg'||x.tag==='form'));
  await reader.open(file(c),file(f));const chart=renderVixLocalFiles(reader,'1d');assert.match(chart.textContent,/2026-12-08/);assert.match(chart.textContent,/장치 파일/);
  assert.ok(descendants(chart).some(x=>x.tag==='polyline'));assert.ok(descendants(chart).filter(x=>x.tag==='a').every(x=>x.hidden));
  reader.clear();assert.ok(!descendants(renderVixLocalFiles(reader,'1d')).some(x=>x.tag==='svg'));
 }finally{globalThis.document=old;}
});
test('B186 separate last actual observations, not trailing missing FRED date or unilateral Cboe as common current close',async()=>{
 const newerFred=f+'2026-12-09,\n2026-12-10,\n';
 const reader=createLocalVixReader({now});await reader.open(file(c),file(newerFred));
 const {audit,view}=reader.view('1d');assert.equal(audit.fredFormat.last,'2026-12-10');assert.equal(audit.fredFormat.lastObserved,'2026-12-08');assert.equal(audit.cboeFormat.lastObserved,'2026-12-09');
 assert.equal(audit.overlap.tailCboeOnly,1);assert.equal(audit.overlap.tailFredOnly,0);assert.equal(view.latest.date,'2026-12-08');
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderVixLocalFiles(reader,'1d');assert.match(root.textContent,/Cboe 종가 종료 2026-12-09 · FRED 종가 종료 2026-12-08/);assert.match(root.textContent,/공통 종료 이후 Cboe만 1일/);assert.doesNotMatch(root.textContent,/2026-12-10/);}finally{globalThis.document=old;}
});
