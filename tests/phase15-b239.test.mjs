import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MEMORY_SPOT,memorySpotEvidence} from '../src/market/phase15-memory-spot-reference.mjs';
import {evidenceLines} from '../src/market/phase15-public-evidence.mjs';
import {collectionPlan} from '../src/market/phase15-recurring-policy.mjs';
test('B239 exact source data, unique product/board, session date never replaced by retrieval date',()=>{
 assert.deepEqual(MEMORY_SPOT,JSON.parse(readFileSync('docs/phase15-b239-memory-spot-public-20261229.json')));
 assert.equal(MEMORY_SPOT.groups.flatMap(g=>g.rows).length,14);
 assert.equal(MEMORY_SPOT.groups[0].rows.find(r=>r[0]==='DDR4 16Gb (2Gx8) 3200')[1],63.625);
 assert.ok(MEMORY_SPOT.groups.slice(1).every(g=>g.asOf==='2026-12-21T14:40:00+08:00'));
 assert.equal(memorySpotEvidence('nand_price').length,2);
 assert.match(evidenceLines('dram_price')[0].detail,/49.141.*63.625.*기존 BOK/);
 assert.equal(collectionPlan('dram_price').route,'bok-memory-ppi');
 assert.equal(MEMORY_SPOT.formalResult,null);assert.equal(MEMORY_SPOT.accountWrites,0);
});
