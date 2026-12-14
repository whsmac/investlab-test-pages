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
