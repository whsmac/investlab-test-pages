import test from 'node:test';
import assert from 'node:assert/strict';
import {parseIratesCdxSnapshot,validIratesCdxRow,IRATES_CDX_SOURCE,IRATES_CDX_FIELDS} from '../src/market/phase15-irates-cdx-policy.mjs';
const day=(exp,ig,hy)=>({idx:{'CDX.NA.IG':{'5y':{exp,n:17,bp:ig,model:'field',price:100}},'CDX.NA.HY':{'5y':{exp,n:19,bp:hy,model:'price',price:105}}}});
const fixture={_meta:{built:'2026-09-23T07:32:23',conventions:'Spread-Leg 1; price; R=40%; SOFR; DTCC cap'},_defs:{},_schedule_db:{},'2026-09-17':day('2031-06-20',49.3,291.8),'2026-09-18':{idx:{}},'2026-09-21':day('2031-12-20',50.2,294.7),'2026-09-22':day('2031-12-20',51.2,295.6),'2026-09-23':{idx:{}}};
const args={first:'2026-09-17',cutoff:'2026-09-22',asOf:'2026-09-23',anchors:{cdx_ig:'51',cdx_hy:'296'}};
test('irates CDX derived history uses only prior actual observations, exact bp, roll and blank dates; retains rounded screen observation',()=>{
 const p=parseIratesCdxSnapshot(fixture,args);assert.equal(p.sourceUrl,IRATES_CDX_SOURCE);assert.deepEqual(IRATES_CDX_FIELDS,['observationDate','spreadBp','expiration','printCount','quoteModel']);
 for(const x of Object.values(p.items)){assert.equal(x.rows.length,2);assert.deepEqual(x.missing,['2026-09-18']);assert.deepEqual(x.breaks,['2026-09-21']);assert.equal(x.anchor.roundedMatches,true);assert.equal(x.anchor.keptExisting,true);assert.equal(x.complete,false);assert.ok(x.rows.every(r=>r[0]<args.cutoff));}
 assert.equal(p.items.cdx_ig.rows[0][1],'49.3');assert.equal(p.items.cdx_hy.rows[0][1],'291.8');assert.equal(p.items.cdx_hy.rows[0][4],'price');
});
test('irates CDX fail closed for model, low prints, expiry, unexpected precision inputs, future observation, wrong source shape, inconsistent rounded anchor',()=>{
 for(const patch of [q=>q.model='price',q=>q.n=4,q=>q.exp='2036-06-20',q=>q.bp=-1,q=>q.bp='49.3',q=>delete q.bp]){const x=structuredClone(fixture);patch(x['2026-09-17'].idx['CDX.NA.IG']['5y']);assert.throws(()=>parseIratesCdxSnapshot(x,args));}
 assert.throws(()=>parseIratesCdxSnapshot({...fixture,'2027-01-01':{idx:{}}},args));
 assert.throws(()=>parseIratesCdxSnapshot({...fixture,_new:{}},args));
 assert.throws(()=>parseIratesCdxSnapshot({...fixture,_meta:{...fixture._meta,conventions:'new definition'}},args));
 assert.throws(()=>parseIratesCdxSnapshot(fixture,{...args,anchors:{...args.anchors,cdx_hy:'295'}}));
 assert.equal(validIratesCdxRow('cdx_hy',['2026-09-17','291.8','2031-06-20',19,'field']),false);
 assert.equal(validIratesCdxRow('cdx_ig',['2026-09-17','49.3','2031-06-20',17,'field']),true);
});
