import test from 'node:test';import assert from 'node:assert/strict';
import {readInstitutionPacket,inspectInstitutionStatements} from '../src/analysis/phase2-institution-outlook.mjs';
const base={id:'a',groupId:'g',institution:'synthetic fixture',ticker:'SPX',publishedAt:'2026-11-01T00:00:00Z',target:'2027',precision:'year',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/fixture',sourceTitle:'synthetic'};
const packet=records=>({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records});
const view=(rows,options={})=>inspectInstitutionStatements(readInstitutionPacket(packet(rows),{consent:true}),{asOf:'2026-12-14T00:00:00Z',ticker:'SPX',...options});
test('requires local consent, scope and real date precision',()=>{assert.throws(()=>readInstitutionPacket(packet([base])));assert.throws(()=>view([{...base,ticker:'TSLA'}]));assert.throws(()=>view([{...base,target:'2027-02-30',precision:'day'}]));});
test('revisions compare only identical group/index/target/scenario/unit',()=>{const r=view([base,{...base,id:'b',publishedAt:'2026-12-01T00:00:00Z',value:110},{...base,id:'c',target:'2028',value:200}]);assert.equal(r.latest.length,2);assert.equal(r.latest.find(x=>x.record.id==='b').change,10);assert.equal(r.latest.find(x=>x.record.id==='c').change,null);assert.equal(r.forecastPath,null);assert.equal(r.verifiedGroupCount,0);});
test('future publication excluded, no made up targets',()=>{const r=view([base,{...base,id:'b',target:'2028',publishedAt:'2027-01-01T00:00:00Z'}]);assert.deepEqual(r.targets,['2027']);assert.equal(view([base],{target:'2026-12-31'}).latest.length,0);});
test('return revisions require same known baseline and give percentage-point change',()=>{const a={...base,unit:'return_pct',value:7,baseDate:'2026-10-30',baseValue:100};const r=view([a,{...a,id:'b',publishedAt:'2026-12-01T00:00:00Z',value:10}],{unit:'return_pct'});assert.equal(r.latest[0].change,3);assert.equal(r.latest[0].changeUnit,'percentage-points');assert.equal(view([a,{...a,id:'b',baseDate:'2026-11-30',publishedAt:'2026-12-01T00:00:00Z',value:10}],{unit:'return_pct'}).latest.length,2);});
test('ambiguous same timestamp never yields revision; qualitative never numeric',()=>{assert.equal(view([base,{...base,id:'b',value:120}]).latest[0].comparisonStatus,'same-time-review');const q=view([{...base,unit:'qualitative',value:'synthetic direction only'}],{unit:'qualitative'});assert.equal(q.latest[0].change,null);assert.equal(q.modelEligible,false);});

test('post-target publication retained in raw history but not counted as prospective revision',()=>{
 const a={...base,target:'2026-11-30',precision:'day'};
 const late={...a,id:'late',publishedAt:'2026-12-01T00:00:00Z',value:999};
 const r=view([a,late]);assert.equal(r.latest[0].record.id,'a');assert.equal(r.afterTargetCount,1);
 assert.equal(readInstitutionPacket(packet([a,late]),{consent:true}).length,2);
 const m=view([{...base,target:'2026-11',precision:'month',publishedAt:'2026-12-01T00:00:00Z'}]);assert.equal(m.latest.length,0);assert.equal(m.afterTargetCount,1);
});

import {reviewInstitutionUnitConversion} from '../src/analysis/phase2-institution-outlook.mjs';
test('587 exact common prior close conversion preserves original unit, missing and incompatible bases',()=>{
 const pct={...base,id:'pct',unit:'return_pct',value:20,baseDate:'2026-10-29',baseValue:100};
 const rows=[{...base,value:120},pct,{...pct,id:'missing',baseDate:null,baseValue:null},{...pct,id:'mismatch',baseValue:99},{...pct,id:'same-day',baseDate:'2026-11-01'},{...pct,id:'zero',value:-100},{...base,id:'other',ticker:'NDX'},{...base,id:'qual',unit:'qualitative',value:'synthetic'},{...base,id:'future',publishedAt:'2027-01-01T00:00:00Z'},{...base,id:'late',target:'2026-10',precision:'month'}];
 const opts={asOf:'2026-12-14T00:00:00Z',ticker:'SPX',referenceDate:'2026-10-30',observations:[{date:'2026-10-29',close:100},{date:'2026-10-30',close:80},{date:'2026-11-01',close:100}],consent:true};
 const before=JSON.stringify(rows),r=reviewInstitutionUnitConversion(rows,opts),at=id=>r.rows.find(x=>x.record.id===id);
 assert.equal(r.rows.length,7);assert.equal(at('a').impliedTarget,120);assert.equal(at('pct').impliedTarget,120);assert.equal(at('a').commonReturn,50);assert.equal(at('pct').commonReturn,50);assert.equal(at('pct').record.value,20);assert.equal(at('pct').record.baseValue,100);assert.equal(at('zero').commonReturn,-100);assert.equal(at('missing').targetStatus,'original-base-missing');assert.equal(at('mismatch').targetStatus,'original-base-unmatched');assert.equal(at('same-day').targetStatus,'original-base-not-prior');assert.equal(at('late').targetStatus,'post-target');
 assert.equal(r.sourceVerified,false);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(rows),before);
 assert.equal(reviewInstitutionUnitConversion(rows,{...opts,referenceDate:'2026-11-01'}).rows.find(x=>x.record.id==='a').returnStatus,'reference-not-prior');
 assert.equal(reviewInstitutionUnitConversion(rows,{...opts,referenceDate:'2026-10-28'}).rows.find(x=>x.record.id==='a').returnStatus,'reference-missing');
 assert.throws(()=>reviewInstitutionUnitConversion(rows,{...opts,referenceDate:'2026-12-14'}));assert.throws(()=>reviewInstitutionUnitConversion(rows,{...opts,consent:false}));
});

test('754 conversion revisions use exact original comparison slots before visibility window, never cross unit/base/ambiguity',()=>{
 const item=(id,publishedAt,value,other={})=>({...base,id,publishedAt,value,...other});
 const a=item('a','2026-10-04T12:00:00Z',100),b=item('b','2026-11-01T12:00:00Z',110.125),c=item('c','2026-11-02T12:00:00Z',115),d=item('d','2026-11-02T12:00:00Z',116),e=item('e','2026-11-03T12:00:00Z',120);
 const ret={unit:'return_pct',baseDate:'2026-10-01',baseValue:80},r1=item('r1','2026-10-03T12:00:00Z',10,ret),r2=item('r2','2026-11-01T12:00:00Z',20,ret),wrong=item('wrong','2026-11-02T12:00:00Z',25,{...ret,baseDate:'2026-10-02',baseValue:100});
 const opts={asOf:'2026-12-13T12:00:00Z',ticker:'SPX',referenceDate:'2026-10-02',since:'2026-11-01T00:00:00Z',observations:[{date:'2026-10-01',close:80},{date:'2026-10-02',close:100}],consent:true};
 const rows=[a,b,c,d,e,r1,r2,wrong],before=JSON.stringify(rows),v=reviewInstitutionUnitConversion(rows,opts),at=id=>v.rows.find(x=>x.record.id===id);
 assert.equal(at('b').previousRecordId,'a');assert.equal(at('b').targetChange,10.125);assert.equal(at('b').commonReturnChange,10.125);assert.equal(at('r2').previousRecordId,'r1');assert.ok(Math.abs(at('r2').targetChange-8)<1e-8);assert.ok(Math.abs(at('r2').commonReturnChange-8)<1e-8);
 for(const id of ['c','d','e','wrong']){assert.equal(at(id).targetChange,null);assert.equal(at(id).commonReturnChange,null);}
 assert.equal(JSON.stringify(rows),before);assert.equal(v.rows.some(x=>x.record.id==='a'),false);assert.equal(v.rows.some(x=>x.record.id==='r1'),false);
 const noPrior=reviewInstitutionUnitConversion(rows,{...opts,referenceDate:'2026-10-04'}).rows.find(x=>x.record.id==='b');assert.equal(noPrior.targetChange,10.125);assert.equal(noPrior.commonReturnChange,null);
});

test('859 optional scenario condition retains exact source wording, omitted legacy values, isolation and PIT',()=>{
 const condition='  원발표 조건: fixture <tag>\n두 번째 조건  ';
 const v={...base,scenario:'기관 원문 기준',scenarioCondition:condition},revision={...v,id:'revision',publishedAt:'2026-12-01T00:00:00Z',value:110,scenarioCondition:'수정 조건'},optimistic={...v,id:'optimistic',scenario:'기관 원문 낙관',value:130,scenarioCondition:null},future={...v,id:'future',scenario:'미공표 비관',publishedAt:'2027-01-01T00:00:00Z'};
 const input=readInstitutionPacket(packet([v,revision,optimistic,{...base,id:'legacy'}]),{consent:true});
 assert.equal(input[0].scenarioCondition,condition);assert.equal(Object.hasOwn(input[3],'scenarioCondition'),false);assert.equal(input[2].scenarioCondition,null);
 const r=view([v,revision,optimistic,future]);assert.deepEqual(r.latest.map(x=>x.record.scenario).sort(),['기관 원문 기준','기관 원문 낙관'].sort());assert.equal(r.latest.find(x=>x.record.id==='revision').record.scenarioCondition,'수정 조건');assert.equal(r.latest.find(x=>x.record.id==='revision').change,10);assert.equal(r.modelEligible,false);
 for(const invalid of ['', '   ', 42, ['condition'], {}, 'x'.repeat(2001),'\u0000'])assert.throws(()=>readInstitutionPacket(packet([{...v,scenarioCondition:invalid}]),{consent:true}),/시나리오 조건 오류/);
 assert.throws(()=>readInstitutionPacket(packet([{...v,unexpected:'no'}]),{consent:true}));
});
test('wording changes preserve immediate previous publication and converted delta',()=>{
 const rows=[base,{...base,id:'mid',publishedAt:'2026-11-15T00:00:00Z',scenarioCondition:'other'}, {...base,id:'end',publishedAt:'2026-12-01T00:00:00Z',value:110}];
 const current=view(rows).latest[0];
 assert.equal(current.revisionStatus,'comparable-local');assert.equal(current.change,10);
 const converted=reviewInstitutionUnitConversion(rows,{consent:true,ticker:'SPX',asOf:'2026-12-14T00:00:00Z',referenceDate:'2026-10-30',observations:[{date:'2026-10-30',close:100}]});
 assert.equal(converted.rows[0].previousRecordId,'mid');assert.equal(converted.rows[0].targetChange,10);
});
test('27 known closure or weekend cannot supply either conversion base, even with an exact close',()=>{
 const opts={asOf:'2025-01-08T10:00:00Z',ticker:'SPX',consent:true};
 for(const date of ['2025-01-01','2025-01-04']){
  const a={...base,publishedAt:'2025-01-06T00:00:00Z'};
  const ret={...a,id:'pct',unit:'return_pct',baseDate:date,baseValue:100,value:10};
  const r=reviewInstitutionUnitConversion([a,ret],{...opts,referenceDate:date,observations:[{date,close:100},{date:'2024-12-31',close:99}]});
  assert.equal(r.referenceValue,null);
  const [raw,pct]=r.rows;
  assert.equal(raw.impliedTarget,100);assert.equal(raw.returnStatus,'reference-closed');
  assert.equal(pct.targetStatus,'original-base-closed');assert.equal(pct.impliedTarget,null);
  assert.equal(pct.record.value,10);assert.equal(r.modelEligible,false);
 }
});
test('27 early close remains usable without substituting an adjacent session',()=>{
 const date='2024-11-29';
 const r=reviewInstitutionUnitConversion([base],{asOf:'2026-12-14T00:00:00Z',ticker:'SPX',consent:true,referenceDate:date,observations:[{date,close:80}]});
 assert.equal(r.referenceClosed,false);assert.equal(r.rows[0].commonReturn,25);
});
import './phase2-outlook-comparison.test.mjs';
