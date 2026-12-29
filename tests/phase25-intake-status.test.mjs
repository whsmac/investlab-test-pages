import test from 'node:test';
import assert from 'node:assert/strict';
import {intakeStatus} from '../src/phase25/intake-status.mjs';
import {ndxExclusion} from '../src/phase25/source-gaps.mjs';

test('dated receipt join keeps late observations, estimates and excluded sources separate',()=>{
 const now=new Date('2026-12-29T22:36:05.415Z');
 const audit=intakeStatus('2026-12-28',now);
 assert.equal(audit.rows.length,47);
 assert.equal(audit.fresh,11);
 assert.equal(audit.later,7);
 assert.match(audit.rows.find(r=>r.id==='cdx_hy').kind,/추정/);
 assert.match(audit.rows.find(r=>r.id==='cdx_ig').kind,/보고/);
 assert.notEqual(intakeStatus('2026-12-28',new Date(+now-1))?.completedAt,audit.completedAt);
 assert.equal(ndxExclusion(now),null);
 assert.match(ndxExclusion(new Date('2026-12-29T22:47:12Z')).text,/S&P 500/);
});
