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

import {adjacentOutlooks,endpointRatio} from '../src/analysis/phase2-outlook-intervals.mjs';
import {scenarioTargetDate} from '../src/analysis/phase2-scenario-calendar.mjs';
test('endpoint ratios preserve zero, missing, total loss and a zero denominator',()=>{
 assert.equal(endpointRatio(80,100).pct,25);
 assert.equal(endpointRatio(100,100).pct,0);
 assert.equal(endpointRatio(100,0).pct,-100);
 assert.equal(endpointRatio(null,100).status,'missing');
 assert.equal(endpointRatio(0,0).status,'zero-start');
 for(const x of [NaN,-1,Infinity])assert.throws(()=>endpointRatio(100,x));
});
test('only calendar neighbors, identical base and matching ticker are paired regardless of input order',()=>{
 const make=months=>({...context,baseDate:'2024-02-29',months,targetDate:scenarioTargetDate('2024-02-29',months),indexLevel:100});
 const data=new Map([36,6,24,3].map(m=>[m,make(m)]));
 const edges=()=>adjacentOutlooks(data).map(x=>[x.from.months,x.to.months]);
 assert.deepEqual(edges(),[[3,6],[24,36]]);
 data.set(12,make(12));assert.deepEqual(edges(),[[3,6],[6,12],[12,24],[24,36]]);
 for(const bad of [{ticker:'NDX'},{baseDate:'2024-02-28'},{months:6},{indexLevel:90},{targetDate:'2025-03-01'}]){
  data.set(12,{...make(12),...bad});assert.throws(edges);
 }
});

import {scenarioDistances} from '../src/analysis/phase2-outlook-intervals.mjs';
import {buildLongScenario} from '../src/analysis/phase2-long-scenarios.mjs';
const projection=(targetCashPct=50)=>buildLongScenario({...context,portfolio:{total:10000,cash:2000,targetCashPct},
 assumptions:[['optimistic',null,30],['base',0,10],['pessimistic',-15,5]].map(([scenario,indexReturnPct,assetReturnPct])=>({scenario,indexReturnPct,assetReturnPct}))}).rows;
test('scenario distances compare with positive base, not principal, and retain missing index separately',()=>{
 const r=scenarioDistances(projection().reverse());
 assert.deepEqual(r.up,{indexGap:null,current:1600,adjusted:1000,change:-600});
 assert.deepEqual(r.down,{indexGap:15,current:400,adjusted:250,change:-150});
});
test('scenario distances preserve all-cash and expansion cases',()=>{
 assert.equal(scenarioDistances(projection(100)).down.adjusted,0);
 assert.equal(scenarioDistances(projection(0)).up.change,400);
 assert.equal(scenarioDistances(projection(20)).down.change,0);
});
test('scenario distances reject duplicate scenarios and mixed allocations',()=>{
 const [a,b,c]=projection();
 assert.throws(()=>scenarioDistances([a,b,b]));
 assert.throws(()=>scenarioDistances([a,b,projection(0)[2]]));
});

test('missing score does not mask conflicting grounds or double count one release',()=>{
 const evidence=['earnings','credit'].map((ground,i)=>({ground,direction:i?'worsening':'improving',publishedAt:i?'2024-03-01T00:00:00+09:00':at,availableAt:at,source:'test',note:'test'}));
 const input={...source,records:[{...rec,riskScore:null,evidence},source.records[1]]};
 for(const months of [3,6,12,24,36]){
  const r=horizonGroundsSummary({...context,months,rows:[5,0,-10].map(indexReturnPct=>({indexReturnPct}))},['','',''],input);
  assert.equal(r.score,null);assert.equal(r.conflict,true);assert.equal(r.publicationCount,1);
  assert.equal(r.evidenceLabels.filter(x=>x.direction===null).length,6);
 }
});
test('no assessment and empty grounds on a zero assessment remain distinct',()=>{
 const s={...context,rows:[null,null,null].map(indexReturnPct=>({indexReturnPct}))};
 const empty=horizonGroundsSummary(s,[],source),missing=horizonGroundsSummary(s,[],null);
 assert.equal(empty.publicationCount,0);assert.equal(empty.score,0);assert.equal(empty.evidenceLabels.length,8);
 assert.equal(missing.publicationCount,null);assert.deepEqual(missing.evidenceLabels,[]);
});

const ground=(ground,source,publishedAt='2024-02-01T00:00:00Z',availableAt=at)=>({
 ground,source,publishedAt,availableAt,note:'local',direction:'improving'
});
const audited=records=>outlookGrounds(context,{...source,records}).assessment.audit;
test('one declaration with multiple release times and a shared timestamp across sources',()=>{
 const evidence=[ground('credit','A'),ground('earnings','A','2024-02-01T09:00:00+09:00','2024-02-02T00:00:00Z'),
  ground('flows','A',at),ground('technical','B')];
 const a=audited([{...rec,evidence}]);
 assert.equal(a.groups.length,2);
 assert.deepEqual(a.groups.map(g=>g.releases.length),[2,1]);
 assert.equal(a.groups[0].releases[0].grounds.length,2);
 assert.equal(new Set(a.groups[0].releases[0].grounds.map(x=>x.availableAt)).size,2);
 assert.equal(a.independentSourcesVerified,false);
 assert.equal(a.observationDateVerified,false);
});
test('reuse follows the release across gaps, changing grounds and time offsets',()=>{
 const old='2024-02-12T12:00:00Z';
 const prior={...rec,id:'old',asOf:old,evidence:[ground('credit','A',undefined,old)]};
 const current={...rec,evidence:[ground('flows','A','2024-02-01T09:00:00+09:00'),ground('technical','A')]};
 const a=audited([current,{...rec,id:'gap',asOf:'2024-02-20T00:00:00Z'},prior]);
 assert.equal(a.reused,1);
 assert.equal(a.groups[0].releases[0].previousUse,old);
});
test('other versions, indices and future assessments cannot supply prior use',()=>{
 const current={...rec,evidence:[ground('credit','A')]};
 const a=audited([current,{...current,id:'b',ticker:'NDX'},{...current,id:'c',methodVersion:'other'},
  {...source.records[1],evidence:current.evidence}]);
 assert.equal(a.reused,0);assert.equal(a.groups[0].releases[0].previousUse,null);
 assert.deepEqual(audited([rec]).groups,[]);
});
test('same release uses last matching field even when the latest use concerned another field',()=>{
 const old='2024-02-12T12:00:00Z',later='2024-02-20T00:00:00Z';
 const prior={...rec,id:'old',asOf:old,evidence:[ground('credit','A',undefined,old)]};
 const middle={...rec,id:'middle',asOf:later,evidence:[ground('flows','A',undefined,later)]};
 const current={...rec,evidence:[{...ground('credit','A'),direction:'worsening'},
  ground('flows','A',undefined,'2024-02-20T09:00:00+09:00'),ground('technical','A')]};
 const a=audited([current,middle,prior]);
 const release=a.groups[0].releases[0];
 assert.equal(release.previousUse,later);
 const credit=release.grounds.find(g=>g.state==='reinterpreted');
 assert.equal(credit.previous.at,old);assert.equal(credit.previous.direction,'improving');
 assert.equal(credit.availabilityChanged,true);
 assert.equal(release.grounds.find(g=>g.state==='retained').availabilityChanged,false);
 assert.equal(release.grounds.find(g=>g.state==='added-ground').previous,null);
 assert.equal(a.reused,1);
});
test('a different publication by the same source cannot inherit a prior interpretation',()=>{
 const old='2024-02-12T12:00:00Z';
 const a=audited([{...rec,id:'old',asOf:old,evidence:[ground('credit','A',undefined,old)]},
  {...rec,evidence:[ground('credit','A',at)]}]);
 const g=a.groups[0].releases[0].grounds[0];
 assert.equal(g.state,'first');assert.equal(g.previous,null);assert.equal(g.availabilityChanged,false);
});

const since='2024-02-15T00:00:00Z';
const sinceRecord={...rec,asOf:since,id:'since'};
test('prior boundary is exclusive and split availability excludes the complete release',()=>{
 const evidence=[ground('credit','A',undefined,since),ground('technical','A'),
  ground('flows','B',undefined,'2024-02-15T09:00:00+09:00'),ground('liquidity','C')];
 const r=audited([sinceRecord,{...rec,evidence}]).recent;
 assert.deepEqual(r,{since,reused:0,alreadyAvailable:1,splitAvailability:1,eligible:1,
  sourceNames:1,grounds:1,conflict:false});
});
test('reused declarations never become new by moving their availability time',()=>{
 const prior={...sinceRecord,evidence:[ground('credit','A',undefined,since)]};
 const a=audited([prior,{...rec,evidence:[ground('flows','A')]}]);
 assert.equal(a.recent.reused,1);assert.equal(a.recent.conflict,null);
 assert.equal(a.recent.eligible,0);assert.equal(audited([rec]).recent,null);
});
test('conflicting fields of one newly available release are retained together',()=>{
 const evidence=[ground('credit','A'),{...ground('flows','A'),direction:'worsening'},ground('liquidity','A',at)];
 const r=audited([sinceRecord,{...rec,evidence}]).recent;
 assert.equal(r.conflict,true);assert.equal(r.sourceNames,1);assert.equal(r.eligible,2);
 assert.equal(r.grounds,3);
 assert.equal(audited([sinceRecord,{...rec,evidence:[{...evidence[0],direction:'mixed'}]}]).recent.conflict,true);
});
test('excluding older evidence leaves the original conflict and risk score intact',()=>{
 const evidence=[ground('credit','A'),{...ground('flows','B',undefined,since),direction:'worsening'}];
 const a=outlookGrounds(context,{...source,records:[sinceRecord,{...rec,evidence}]}).assessment;
 assert.equal(a.conflict,true);assert.equal(a.audit.recent.conflict,false);assert.equal(a.score,0);
});
