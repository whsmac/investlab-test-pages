import test from 'node:test';import assert from 'node:assert/strict';
import {summarizeInstitutionGroups} from '../src/analysis/phase2-institution-group-summary.mjs';
const a={id:'a',groupId:'g1',institution:'fixture A',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-06-28',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
const b={...a,id:'b',groupId:'g2',institution:'fixture B',value:120};
const options={asOf:'2024-05-01T00:00:00Z',ticker:'SPX',unit:'index_points'};
const run=(rows,o={})=>summarizeInstitutionGroups(rows,{...options,...o});
test('latest supplied forecast per independent group, median and signed revision counts',()=>{const x=run([a,b,{...a,id:'c',publishedAt:'2024-02-01T12:00:00Z',value:110}])[0];assert.deepEqual([x.comparableGroups,x.median,x.min,x.max,x.revisionCount,x.up,x.down],[2,115,110,120,1,1,0]);assert.equal(x.verifiedGroups,0);assert.equal(x.modelEligible,false);});
test('ambiguous same-time or multiple divisions excluded; one group suppresses range',()=>{for(const other of [{...a,id:'c',value:105},{...a,id:'c',institution:'other division',value:105}]){const x=run([a,b,other])[0];assert.deepEqual(x.excludedGroups,['g1']);assert.equal(x.comparableGroups,1);assert.equal(x.median,null);assert.equal(x.min,null);assert.equal(x.max,null);}});
test('target, scenario, as-of and baseline are not pooled',()=>{const x=run([a,b,{...b,id:'c',target:'2024-07-31'},{...b,id:'d',scenario:'bear'},{...b,id:'e',publishedAt:'2024-06-01T12:00:00Z',value:999}]);assert.equal(x.length,3);assert.equal(x.find(v=>v.target===a.target&&v.scenario==='base').median,110);const c={...a,unit:'return_pct',value:10},d={...b,unit:'return_pct',value:15};assert.equal(run([c,d],{unit:'return_pct'})[0].comparableGroups,0);assert.equal(run([{...c,baseDate:'2023-12-29',baseValue:100},{...d,baseDate:'2023-12-29',baseValue:101}],{unit:'return_pct'}).length,2);assert.equal(run([{...c,baseDate:'2023-12-29',baseValue:100},{...d,baseDate:'2023-12-29',baseValue:100}],{unit:'return_pct'})[0].median,12.5);});
test('qualitative forecasts are not converted; duplicate IDs fail closed',()=>{assert.deepEqual(run([{...a,unit:'qualitative',value:'up'}],{unit:'qualitative'}),[]);assert.throws(()=>run([a,a]));});

test('publication window excludes stale groups without discarding earlier revision reference',()=>{const x=run([a,b,{...a,id:'c',publishedAt:'2024-02-01T12:00:00Z',value:110}],{since:'2024-02-01T00:00:00Z'})[0];assert.equal(x.comparableGroups,1);assert.equal(x.median,null);assert.equal(x.up,1);assert.deepEqual(x.excludedGroups,['g2']);});

test('publication window requires offset-aware valid instant rather than browser-dependent local date',()=>{
 for(const since of ['2024-01-01','2024-02-30T00:00:00Z','2024-01-01T00:00:00'])assert.throws(()=>run([a,b],{since}));
 assert.deepEqual(run([a,b],{since:'2024-01-01T21:00:00+09:00'}),run([a,b],{since:'2024-01-01T12:00:00Z'}));
});


test('descriptive mean population variance and revision shares use only eligible comparable groups',()=>{
 const x=run([a,b,{...a,id:'c',publishedAt:'2024-02-01T12:00:00Z',value:110},{...b,id:'d',publishedAt:'2024-02-01T12:00:00Z',value:100},{...b,id:'e',groupId:'g3',institution:'fixture C',value:150}])[0];
 assert.ok(Math.abs(x.mean-120)<1e-9);assert.ok(Math.abs(x.populationVariance-1400/3)<1e-9);assert.ok(Math.abs(x.populationStdDev-Math.sqrt(1400/3))<1e-9);assert.deepEqual([x.revisionCount,x.upPct,x.downPct,x.unchangedPct],[2,50,50,0]);
 const single=run([a])[0];assert.deepEqual([single.mean,single.populationVariance,single.populationStdDev,single.upPct,single.downPct,single.unchangedPct],[null,null,null,null,null,null]);
 const noRevision=run([a,b])[0];assert.ok(Math.abs(noRevision.mean-110)<1e-9);assert.ok(Math.abs(noRevision.populationStdDev-10)<1e-9);assert.equal(noRevision.upPct,null);
 const extreme=run([{...a,value:Number.MAX_VALUE},{...b,value:Number.MAX_VALUE/2}])[0];assert.ok(Number.isFinite(extreme.mean));assert.ok(Number.isFinite(extreme.populationStdDev));assert.equal(extreme.populationVariance,null);
});

test('593 exact comparison membership and exclusion reasons preserve statistics and separate buckets',()=>{
 const recent={...a,id:'recent',publishedAt:'2024-02-01T12:00:00Z',value:110};
 const good={...b,publishedAt:recent.publishedAt};
 const make=(id,groupId,value,over={})=>({...recent,id,groupId,institution:groupId,value,...over});
 const rows=[a,recent,good,make('div1','g3',999),make('div2','g3',888,{institution:'division B'}),make('same1','g4',999),make('same2','g4',888),make('stale','g5',999,{publishedAt:a.publishedAt}),make('month','g6',999,{target:'2024-06',precision:'month'}),make('bear','g7',999,{scenario:'bear'}),make('ndx','g8',999,{ticker:'NDX'}),make('future','g9',999,{publishedAt:'2024-06-01T12:00:00Z'}),make('pct','g10',10,{unit:'return_pct'})];
 const result=run(rows,{since:'2024-02-01T00:00:00Z'}),x=result.find(x=>x.target===a.target&&x.scenario==='base');
 assert.deepEqual([x.receivedGroups,x.comparableGroups,x.median,x.min,x.max,x.up],[5,2,115,110,120,1]);
 assert.deepEqual(x.comparedStatements.map(v=>v.statementId).sort(),['b','recent']);
 assert.deepEqual(Object.fromEntries(x.exclusionDetails.map(v=>[v.groupId,v.reason])),{g3:'multiple-divisions',g4:'same-time-conflict',g5:'outside-window'});
 assert.equal(result.length,3);assert.equal(x.sourceVerified,false);
 const pct=run([{...a,unit:'return_pct',value:10},{...b,unit:'return_pct',value:20}],{unit:'return_pct'})[0];assert.equal(pct.comparableGroups,0);assert.equal(pct.median,null);assert.ok(pct.exclusionDetails.every(v=>v.reason==='missing-baseline'));
});
