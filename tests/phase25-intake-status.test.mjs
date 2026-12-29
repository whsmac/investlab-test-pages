import test from 'node:test';
import assert from 'node:assert/strict';
import {intakeStatus,restoredIntake} from '../src/phase25/intake-status.mjs';
import {ndxExclusion,ndxConstituents} from '../src/phase25/source-gaps.mjs';

test('dated receipt join keeps late observations, estimates and excluded sources separate',()=>{
 const now=new Date('2026-12-29T22:36:05.415Z');
 const audit=intakeStatus('2026-12-28',now);
 assert.equal(audit.rows.length,47);
 assert.equal(audit.fresh,11);
 assert.equal(audit.later,7);
 assert.deepEqual(audit.rows.flatMap(r=>r.extra.map(d=>[r.id,d.date,d.kind])).sort(),
  [["nasdaq","2026-12-23","보고"],["nasdaq","2026-12-24","보고"]]);
 assert.equal(intakeStatus("2026-12-28",new Date(+now-1)).rows.flatMap(r=>r.extra).length,0);
 assert.match(audit.rows.find(r=>r.id==='cdx_hy').kind,/추정/);
 assert.match(audit.rows.find(r=>r.id==='cdx_ig').kind,/보고/);
 assert.notEqual(intakeStatus('2026-12-28',new Date(+now-1))?.completedAt,audit.completedAt);
 assert.equal(ndxExclusion(now),null);
 assert.match(ndxExclusion(new Date('2026-12-29T22:47:12Z')).text,/S&P 500/);
});

test('owner receipts require matching date, source and CDX quote type, never export values',()=>{
 const now=new Date('2026-12-29T22:36:05.415Z');
 const a=intakeStatus('2026-12-28',now),r=a.rows.find(x=>x.id==='cdx_hy');
 const row={date:r.date,sourceUrl:r.url,kind:'보고',value:99999};
 const items=new Map([[r.id,{rows:[row]}]]);
 assert.equal(restoredIntake(a,items,[]).matched,0);
 row.kind='추정';
 const result=restoredIntake(a,items,[]);
 assert.equal(result.matched,1);
 assert.ok(!JSON.stringify(result).includes('99999'));
 row.sourceUrl='https://example.org';
 assert.equal(restoredIntake(a,items,[]).matched,0);
 assert.equal(ndxConstituents(now),null);
 assert.match(ndxConstituents(new Date('2026-12-29T23:01:12Z')).text,/종목별/);
});
