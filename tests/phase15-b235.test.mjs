import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FINRA_REFERENCE,finraEvidence} from '../src/market/phase15-finra-reference.mjs';
import {evidenceLines} from '../src/market/phase15-public-evidence.mjs';
import {collectionPlan} from '../src/market/phase15-recurring-policy.mjs';
test('B235 FINRA independent monthly observations and exact original provenance',()=>{
 assert.deepEqual(FINRA_REFERENCE,JSON.parse(readFileSync('docs/phase15-b235-finra-public-20261229.json')));
 assert.equal(FINRA_REFERENCE.rows.length,13);assert.equal(new Set(FINRA_REFERENCE.rows.map(r=>r[0])).size,13);
 assert.equal(FINRA_REFERENCE.rows[0][1],1360714);assert.equal(FINRA_REFERENCE.publishedOn,null);
 assert.match(finraEvidence().detail,/1,360,714.*-6.05%.*12.06%.*공식 게시일 미확인/);
 assert.equal(evidenceLines('margin_debt').length,1);assert.equal(collectionPlan('margin_debt').route,'z1-margin');
 assert.equal(FINRA_REFERENCE.accountWrites,0);assert.equal(FINRA_REFERENCE.formalResult,null);
});
