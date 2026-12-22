import test from 'node:test';
import assert from 'node:assert/strict';
import {outlookGrounds,horizonGroundsSummary} from '../src/ui/phase2-outlook-grounds.mjs';
const context={baseDate:'2024-03-01',ticker:'SPX',months:3};
const at='2024-02-29T15:00:00Z';
const rec={id:'at',ticker:'SPX',asOf:at,methodVersion:'m',candidate:'growth',riskScore:0,evidence:[]};
const source={ticker:'SPX',methodVersion:'m',records:[rec,{...rec,id:'after',asOf:'2024-02-29T15:00:01Z',riskScore:90}]};
test('all horizons keep zero score and exclude records after start of Korean date',()=>{
 for(const months of [3,6,12,24,36]){
  const x=outlookGrounds({...context,months},source);
  assert.equal(x.long,months>=24);
  assert.equal(x.assessment.score,0);
  assert.equal(x.assessment.change,null);
  assert.equal(x.assessment.evidence.length,8);
  assert.equal(x.assessment.at,at);
 }
});
test('mismatched index, date, method or missing source cannot provide a risk score',()=>{
 for(const s of [null,{...source,ticker:'NDX'},{...source,methodVersion:'next'}])assert.equal(outlookGrounds(context,s).assessment,null);
 assert.equal(outlookGrounds({...context,baseDate:'2024-02-29'},source).assessment,null);
});
test('unavailable evidence is not accepted as contemporary',()=>{
 const e={ground:'credit',direction:'worsening',publishedAt:at,availableAt:'2024-02-29T16:00:00Z',source:'example',note:'later'};
 assert.throws(()=>outlookGrounds(context,{...source,records:[{...rec,evidence:[e]}]}));
});

test('period matrix keeps missing endpoints separate from zero and excludes later evidence',()=>{
 const run=(months,x)=>horizonGroundsSummary({...context,months,targetDate:'2025-01-01',rows:[x,0,-15].map(indexReturnPct=>({indexReturnPct}))},[' A ','B',''],source);
 const r=run(6,10);
 assert.equal(r.gap,25);assert.equal(r.score,0);assert.equal(r.at,at);
 assert.deepEqual(r.rows,[10,0,-15]);assert.deepEqual(r.notes,['A','B','']);
 assert.equal(run(24,null).gap,null);assert.equal(run(36,0).long,true);
 assert.equal(run(12,0).gap,15);assert.equal(r.modelEligible,false);
});
