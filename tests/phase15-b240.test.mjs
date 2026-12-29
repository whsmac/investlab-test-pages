import test from 'node:test';
import assert from 'node:assert/strict';
import {MEMORY_SPOT} from '../src/market/phase15-memory-spot-reference.mjs';
import {parseSpotBoard,reviewMemorySpot} from '../scripts/phase15-memory-spot-review.mjs';
import {scheduledSourceGate,publicHttpFailure} from '../scripts/phase15-source-gate.mjs';
const now=new Date('2026-12-29T12:00:00Z');
const board=groups=>groups.map(g=>'<h2>'+g.board+' Last Update: Dec.'+g.asOf.slice(8,10)+' 2026 '+g.asOf.slice(11,16)+' (GMT+8)</h2><table><tr><th>Session Average</th></tr>'+g.rows.map(([sku,p,c])=>'<tr><td>'+sku.replace(/ wafer$/,'')+'</td><td>'+[p+1,p-1,p+1,p-1,p].join('</td><td>')+'</td><td>'+c+' %</td></tr>').join('')+'</table>').join('');
const load=groups=>async url=>({url,body:Buffer.from(board(groups)),retrievedAt:now.toISOString()});
test('B240 exact board endpoint; three independently dated boards and no duplicate staged rows',async()=>{
 assert.equal(scheduledSourceGate(undefined,{now,mode:'tracker'}).authorize(MEMORY_SPOT.url),MEMORY_SPOT.url);
 assert.deepEqual(parseSpotBoard(board(MEMORY_SPOT.groups),now.toISOString()),MEMORY_SPOT.groups.map(({id,board,asOf,rows})=>({id,board,asOf,rows})));
 const r=await reviewMemorySpot({now,load:load(MEMORY_SPOT.groups)});assert.equal(r.pending,null);assert.ok(r.audit.every(a=>a.status==='no-new-session'));
});
test('B240 newer session or same-session revision isolated; invalid definitions and source failure fail closed',async()=>{
 const g=structuredClone(MEMORY_SPOT.groups);g[0].rows[0][1]++;
 const r=await reviewMemorySpot({now,load:load(g)});assert.equal(r.pending.groups.length,1);assert.equal(r.pending.groups[0].rows.length,1);assert.equal(r.pending.groups[0].status,'revision-review');
 assert.equal(r.pending.stored,false);
 g[0].rows[0][0]='unrecognized';assert.equal((await reviewMemorySpot({now,load:load(g)})).pending,null);
 const bad=await reviewMemorySpot({now,load:async()=>{throw publicHttpFailure(403)}});assert.equal(bad.audit[0].reason,'access-denied-http');
});

test('B240 malformed NAND section cannot discard valid newer DRAM session',async()=>{
 const g=structuredClone(MEMORY_SPOT.groups);g[0].asOf='2026-12-29T19:10:00+08:00';g[1].rows[0][0]='unrecognized';
 const r=await reviewMemorySpot({now,load:load(g)});assert.equal(r.pending.groups.length,1);assert.equal(r.pending.groups[0].status,'candidate-review');assert.equal(r.pending.groups[0].rows.length,7);assert.equal(r.audit[1].status,'retry');assert.equal(r.audit[2].status,'no-new-session');
});
