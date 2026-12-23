import test from 'node:test';import assert from 'node:assert/strict';
import {reviewMacroCredit,MACRO_FORMAT} from '../src/analysis/phase2-macro-credit.mjs';
const a='2024-01-01',b='2024-02-01',unit={I06:'percent',I07:'percent',I08:'percent',I13:'percent',I16:'percent',I18:'percent',I20:'index-points','index-close':'index-points','inflation-yoy':'percent','cdx-ig':'bp'};
const rec=(seriesId,d,value,extra={})=>({seriesId,sourceId:'fixture-'+seriesId,versionId:'v'+d,value,observationDate:d,publishedAt:d+'T10:00:00Z',availableAt:d+'T11:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true,...extra});
const packet=(stress=false)=>{const core={I06:[5,4.75],I07:[4.8,4],I08:[4.9,4.16],I13:stress?[3,5]:[3,2],I16:[5,6],I18:stress?[4,5]:[4,3.9],I20:stress?[100,95]:[100,101]},ex={'index-close':[7000,6700],'inflation-yoy':[3,2.5],'cdx-ig':[70,81]};const bind=ids=>ids.map(seriesId=>({seriesId,sourceId:'fixture-'+seriesId,unit:unit[seriesId],maxAgeDays:40})),rs=o=>Object.entries(o).flatMap(([id,[v,w]])=>[rec(id,a,v),rec(id,b,w)]);return {format:MACRO_FORMAT,ticker:'SPX',from:a+'T23:00:00Z',to:b+'T23:00:00Z',risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:bind(Object.keys(core)),records:rs(core)},extras:{bindings:bind(Object.keys(ex)),records:rs(ex)},thresholds:{spreadBp:16,indexBelow:6800,cdxAboveBp:80}};};
const opts={consent:true,asOf:'2024-03-01T00:00:00Z'};
test('separate CDX, synchronized yield spread and competing policy-cut hypotheses',()=>{const r=reviewMacroCredit(packet(),opts);assert.ok(Math.abs(r.snapshots[1].spreadBp-16)<1e-9);assert.deepEqual(r.combined,{spread:true,index:true,credit:true});assert.equal(r.all,true);assert.deepEqual(r.templates.map(x=>x.state),[true,false,true,false]);assert.ok(Math.abs(r.indexReturnPct-(-300/70))<1e-9);assert.deepEqual(reviewMacroCredit(packet(true),opts).templates.map(x=>x.state),[false,true,false,true]);assert.equal(r.actualRegime,null);assert.equal(r.modelEligible,false);});
test('missing CDX never substituted, mismatched yield dates and future data excluded',()=>{const p=packet();p.extras.records=p.extras.records.filter(v=>v.seriesId!=='cdx-ig');p.risk.records=p.risk.records.filter(v=>!(v.seriesId==='I07'&&v.observationDate===b));const r=reviewMacroCredit(p,opts);assert.equal(r.combined.credit,null);assert.equal(r.combined.spread,null);assert.equal(r.all,null);const q=packet();q.extras.records.push(rec('inflation-yoy',b,99,{versionId:'later',availableAt:'2024-02-03T00:00:00Z'}));assert.equal(reviewMacroCredit(q,opts).changes.find(x=>x.id==='inflation-yoy').after.value,2.5);assert.throws(()=>reviewMacroCredit(q,{...opts,consent:false}));});
test('stale and ambiguous latest do not silently fall back; wrong units rejected',()=>{const p=packet();p.extras.bindings.find(x=>x.seriesId==='cdx-ig').maxAgeDays=0;p.extras.records=p.extras.records.filter(x=>!(x.seriesId==='cdx-ig'&&x.observationDate===b));assert.equal(reviewMacroCredit(p,opts).combined.credit,null);const q=packet();q.extras.records.push(rec('cdx-ig',b,99,{versionId:'different'}));assert.equal(reviewMacroCredit(q,opts).combined.credit,null);q.extras.bindings.find(x=>x.seriesId==='cdx-ig').unit='percent';assert.throws(()=>reviewMacroCredit(q,opts));});
test('curve changes reconcile both legs and distinguish joint threshold entry and exit',()=>{
 const p=packet(),r=reviewMacroCredit(p,opts);
 assert.deepEqual([r.previousAll,r.all,r.transition],[false,true,'entered']);
 assert.deepEqual(r.alignment,[true,true]);
 assert.ok(Math.abs(r.curve.longContributionBp+r.curve.shortContributionBp-r.spreadChangeBp)<1e-9);
 assert.deepEqual(r.transitions.map(x=>x.state),['unchanged','entered','entered']);
 p.thresholds.indexBelow=7100;
 for(const x of p.extras.records)if(x.seriesId==='cdx-ig')x.value=x.observationDate===a?81:80;
 assert.equal(reviewMacroCredit(p,opts).transition,'exited');
});
test('same-day revisions change levels without introducing a new observation or transition',()=>{
 const p=packet();p.extras.records=p.extras.records.filter(x=>x.seriesId!=='cdx-ig'||x.observationDate===a);
 assert.equal(reviewMacroCredit(p,opts).transitions[2].basis,'reused');
 p.extras.records.push(rec('cdx-ig',a,90,{versionId:'revised',publishedAt:p.to,availableAt:p.to}));
 const r=reviewMacroCredit(p,opts);
 assert.deepEqual([r.all,r.transition,r.alignment[1]],[true,'uncomparable',false]);
 assert.equal(r.changes.find(x=>x.id==='cdx-ig').delta,null);
 assert.equal(r.transitions[2].state,'revision');
});
test('missing yield leg and threshold equality are not inferred as joint crossings',()=>{
 const p=packet();p.risk.records=p.risk.records.filter(x=>x.seriesId!=='I08'||x.observationDate===a);
 p.thresholds.indexBelow=6700;
 const r=reviewMacroCredit(p,opts);
 assert.equal(r.curve,null);assert.equal(r.transition,'unknown');assert.equal(r.combined.index,false);
 assert.equal(r.alignment[1],null);
});
test('landing and rate explanations stay independent of subsequent returns',()=>{
 for(const stress of [false,true]){
  const p=packet(stress),before=reviewMacroCredit(p,opts);
  p.followupAt=opts.asOf;
  p.extras.records.push(rec('index-close','2024-02-20',7370));
  const r=reviewMacroCredit(p,opts);
  assert.deepEqual(r.causes.map(c=>c.result),Array(2).fill(stress?'hard':'soft'));
  assert.deepEqual(r.landing.map(t=>t.state),[!stress,stress]);
  assert.deepEqual({...r,followup:null},before);
  assert.ok(Math.abs(r.followup.returnPct-10)<1e-8);
 }
});
test('no return from revisions, late or stale observations, or future cutoffs',()=>{
 const p=packet();p.followupAt=opts.asOf;
 p.extras.records.push(rec('index-close',b,500,{versionId:'revised',availableAt:'2024-02-20T12:00:00Z'}),rec('index-close','2024-02-28',500,{availableAt:'2024-03-02T00:00:00Z'}));
 assert.equal(reviewMacroCredit(p,opts).followup.returnPct,null);
 p.extras.bindings[0].maxAgeDays=1;
 assert.equal(reviewMacroCredit(p,opts).followup.close,null);
 for(const followupAt of [p.to,'2024-03-02T00:00:00Z',null])assert.throws(()=>reviewMacroCredit({...p,followupAt},opts));
});
test('opposing signals, missing employment and unchanged policy',()=>{
 const p=packet(),set=(id,n)=>p.risk.records.find(x=>x.seriesId===id&&x.observationDate===b).value=n;
 set('I20',97);set('I06',5);
 assert.deepEqual(reviewMacroCredit(p,opts).causes.map(c=>c.result),['mixed','noFall']);
 set('I18',null);
 assert.equal(reviewMacroCredit(p,opts).causes[0].result,'unknown');
});
