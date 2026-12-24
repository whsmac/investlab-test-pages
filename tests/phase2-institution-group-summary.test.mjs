import './phase2-stored-institution-revisions.test.mjs';
import './phase2-stored-sep-distribution.test.mjs';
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

test('893 revision denominator and exact immediate predecessor IDs, without falling back through conflict',()=>{
 const at=(id,publishedAt,value,over={})=>({...a,id,publishedAt,value,...over});
 const old=at('old','2023-12-01T12:00:00Z',90);
 const conflict=at('conflict','2024-01-01T21:00:00+09:00',101);
 const latest=at('latest','2024-02-01T12:00:00Z',105);
 const second={...b,publishedAt:latest.publishedAt};
 const third=at('third','2024-01-01T12:00:00Z',130,{groupId:'g3',institution:'fixture C'});
 const next=at('next','2024-02-02T12:00:00Z',130,{groupId:'g3',institution:'fixture C'});
 const future=at('future','2024-06-01T12:00:00Z',500);
 const r=run([old,a,conflict,latest,second,third,next,future],{since:'2024-02-01T00:00:00Z'})[0];
 assert.deepEqual([r.comparableGroups,r.revisionCount,r.revisionUnavailableCount,r.unchangedPct],[3,1,2,100]);
 const by=Object.fromEntries(r.comparedStatements.map(x=>[x.statementId,x]));
 assert.deepEqual(by.latest.previousStatementIds,['a','conflict']);assert.equal(by.latest.change,null);assert.equal(by.latest.revisionStatus,'previous-conflict');
 assert.equal(by.b.revisionStatus,'first-supplied');assert.deepEqual(by.next.previousStatementIds,['third']);assert.equal(by.next.change,0);
 assert.deepEqual(r.revisionStatusCounts,{'first-supplied':1,'previous-conflict':1,'baseline-not-prior':0,'nonfinite-change':0,'comparable-local':1});
 const same=run([conflict,a,b])[0];assert.deepEqual(same.exclusionDetails[0].statementIds,['a','conflict']);
 assert.equal(same.comparableGroups,1);
});
test('893 same-day return base is not a proven prior base; earlier ambiguous baseline blocks revision only',()=>{
 const ret={unit:'return_pct',baseDate:'2024-01-01',baseValue:100};
 const aa={...a,...ret,value:10},bb={...b,...ret,value:12};
 const r=run([aa,bb],{unit:'return_pct'})[0];assert.equal(r.comparableGroups,0);assert.ok(r.exclusionDetails.every(x=>x.reason==='baseline-not-prior'));
 const next={...aa,id:'next',publishedAt:'2024-02-01T12:00:00Z',value:20};
 const r2=run([aa,bb,next],{unit:'return_pct'})[0];assert.equal(r2.comparableGroups,1);assert.equal(r2.revisionCount,0);assert.equal(r2.comparedStatements[0].revisionStatus,'baseline-not-prior');
 assert.equal(r2.modelEligible,false);
});
import {institutionCoverage} from '../src/analysis/phase2-institution-group-summary.mjs';
test('27-26 distinct monitoring, observed and comparable groups, no registry fallback',()=>{
 const records=[a,b,{...b,id:'c',institution:'other desk'}],g=run(records);
 const c=sources=>institutionCoverage(records.map(record=>({record})),g,sources);
 assert.equal(c(null).registered,null);assert.equal(c([]).registered,0);
 const x=c([{groupId:'g2'},{groupId:'g2'},{groupId:'absent'}]);
 assert.deepEqual([x.registered,x.received,x.matched,x.buckets[0].eligible,x.buckets[0].matched],[2,2,1,1,0]);
});
test('registered groups partition by actual input, conflict and eligibility across all targets',()=>{
 const sources=['g1','g1','g2','absent'].map(groupId=>({groupId}));
 const coverage=rows=>institutionCoverage(rows.map(record=>({record})),run(rows),sources);
 const rows=[a,b,{...b,id:'conflict',value:130}];
 assert.deepEqual(coverage(rows).registration,{missing:['absent'],review:['g2'],comparable:['g1']});
 const next=coverage([...rows,{...b,id:'new-target',target:'2024-07-31'}]);
 assert.deepEqual(next.registration,{missing:['absent'],review:[],comparable:['g1','g2']});
 assert.deepEqual(coverage([]).registration,{missing:['g1','g2','absent'],review:[],comparable:[]});
 assert.equal(institutionCoverage([],[]).registration,null);
});

import {latestInstitutionSources} from '../src/analysis/phase2-institution-group-summary.mjs';
import {inspectTargetDisplay} from '../src/analysis/phase2-institution-outlook.mjs';
test('retain every simultaneous release, select by exact statement and omit prior releases',()=>{
 const rows=[a,b,{...a,id:'t1',publishedAt:'2024-02-01T00:00:00Z',value:101},
  {...a,id:'t2',publishedAt:'2024-02-01T09:00:00+09:00',value:102},
  {...a,id:'another',target:'2024-08-30'}];
 const latest=inspectTargetDisplay(rows,options).latest;
 const list=latestInstitutionSources(latest,rows,run(rows));
 assert.deepEqual(list.map(x=>[x.record.id,x.state]).sort(),[['another','included'],['b','included'],['t1','conflict'],['t2','conflict']]);
 assert.throws(()=>latestInstitutionSources(latest,rows.slice(3),[]));
 assert.ok(latestInstitutionSources(latest,rows,[]).every(x=>['held','conflict'].includes(x.state)));
});

import {institutionScopeOptions,classifyInstitutionScope} from '../src/analysis/phase2-institution-group-summary.mjs';
import {readTargetDisplayPacket} from '../src/analysis/phase2-institution-outlook.mjs';
function slices(rows,opts={}){
 const settings={...options,...opts};
 const {display,scorable}=readTargetDisplayPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:rows},{consent:true,...settings});
 const {latest}=inspectTargetDisplay(display,settings);
 return institutionScopeOptions(latest.filter(x=>!opts.since||Date.parse(x.record.publishedAt)>=Date.parse(opts.since)),run(scorable,opts));
}
const classify=scope=>classifyInstitutionScope(scope,['g1','g1','g2']);
test('scope separates targets, scenarios, registered groups and conflicting releases',()=>{
 const rows=[a,b,{...a,id:'bear',scenario:'bear'},{...a,id:'duplicate',scenario:'bear'},
  {...b,id:'later',target:'2024-12-31'},{...a,id:'outside',groupId:'other',target:'2024-12-31'}];
 const result=slices(rows).map(classify);
 assert.deepEqual(result,[{comparable:['g1','g2'],review:[],missing:[]},{comparable:[],review:['g1'],missing:['g2']},{comparable:['g2'],review:[],missing:['g1']}]);
 assert.deepEqual(slices(rows.reverse()).map(classify),result);
});
test('range-only releases stay visible as held and old releases cannot fill a current gap',()=>{
 const range={...b,id:'range',value:null,targetLow:90,targetHigh:125,publishedAt:'2024-02-01T00:00:00Z'};
 const scopes=slices([a,b,range,{...a,id:'future',publishedAt:'2024-06-01T00:00:00Z'}],{since:range.publishedAt});
 assert.equal(scopes.length,1);
 assert.deepEqual(classify(scopes[0]),{comparable:[],review:['g2'],missing:['g1']});
});
test('returns with distinct bases never fill one another’s registry gaps',()=>{
 const row={...a,unit:'return_pct',value:2,baseDate:'2023-12-28',baseValue:100};
 const result=slices([row,{...row,id:'other',groupId:'g2',baseValue:101},{...row,id:'later',baseDate:'2023-12-29'}],{unit:'return_pct'});
 assert.deepEqual(result.map(x=>classify(x).missing),[['g2'],['g1'],['g2']]);
});

import {compareInstitutionPackets} from '../src/analysis/institution-packet-diff.mjs';
const packet=records=>({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records});
const diff=(old,now,o={})=>compareInstitutionPackets(packet(old),packet(now),{...options,consent:true,...o});
test('same count with different groups, source correction and equivalent timestamps',()=>{
 const other={...b,id:'c',groupId:'g3'};
 const x=diff([a,b],[other,{...a,publishedAt:'2024-01-01T21:00:00+09:00',sourceTitle:'amended',value:121}]);
 assert.deepEqual(x.changes.map(r=>[r.id,r.state,r.changed]),[['a','changed',['value','sourceTitle']],['b','missing',[]],['c','added',[]]]);
 assert.deepEqual(x.samples.map(s=>[s.previous,s.current,s.lost,s.gained]),[[2,2,['g2'],['g3']]]);
 assert.equal(diff([a,b],[b,a]).unchanged,2);
 assert.equal(x.modelEligible,false);
});
test('ranges and conflicts remove eligibility without treating the release as missing',()=>{
 const x=diff([a,b],[{...a,value:null,targetLow:80,targetHigh:120},b,{...b,id:'b2'}]);
 assert.deepEqual(x.changes[0].changed,['value','targetLow','targetHigh']);
 assert.deepEqual(x.samples[0].lost,['g1','g2']);
 assert.equal(x.changes.some(c=>c.state==='missing'),false);
 assert.deepEqual(diff([a,{...a,id:'c',publishedAt:'2024-02-01T00:00:00Z'}],[a]).samples,[]);
});
test('diff respects publication bounds, excludes post-target and future data, and needs consent',()=>{
 const additional=[{...b,id:'other',ticker:'NDX'},{...b,id:'late',target:'2023-12-31'},
  {...b,id:'future',publishedAt:'2024-06-01T00:00:00Z'},{...a,id:'old',publishedAt:'2023-12-31T23:59:59Z'}];
 const x=diff([a],[a,...additional],{since:a.publishedAt});
 assert.deepEqual([x.unchanged,x.changes,x.samples],[1,[],[]]);
 assert.throws(()=>diff([a],[b],{consent:false}));
 assert.throws(()=>diff([a,a],[b]));
 assert.throws(()=>diff([a],[a],{since:'invalid'}));
});
test('same membership exposes older release fallback, same-time corrections and desk changes',()=>{
 const recent={...a,id:'recent',publishedAt:'2024-02-01T00:00:00Z',value:112};
 const x=diff([a,recent,b],[b,a]);
 assert.deepEqual(x.samples,[]);
 assert.deepEqual(x.replacements.map(r=>[r.reason,r.prev.statementId,r.next.statementId]),[['older','recent','a']]);
 assert.equal(diff([a],[a,recent]).replacements[0].reason,'newer');
 assert.equal(diff([a],[{...a,value:111}]).replacements[0].reason,'same-time');
 assert.equal(diff([a],[{...a,institution:'desk 2'}]).replacements[0].reason,'desk');
 assert.deepEqual(diff([a],[{...a,scenario:'bear'}]).replacements,[]);
 assert.deepEqual(diff([a],[{...a,sourceTitle:'correction'}]).replacements,[]);
 assert.deepEqual(diff([a],[{...a,value:101}],{scenario:'bear'}).changes,[]);
});

test('27-29 separate registered holds by target, keep old range restrictions and avoid duplicate desks',()=>{
 const range={...a,id:'range',value:null,targetLow:90,targetHigh:125};
 const latestPoint={...a,id:'new',publishedAt:'2024-02-01T00:00:00Z'};
 const rows=[range,latestPoint,b,{...a,id:'other',scenario:'bear'},
  {...b,id:'v',scenario:'bear'},{...b,id:'w',scenario:'bear'},
  {...a,id:'low',scenario:'low',value:null,targetLow:70,targetHigh:80},
  {...a,id:'d1',scenario:'multi'},{...a,id:'d2',scenario:'multi',institution:'Desk 2'}];
 const {display,scorable}=readTargetDisplayPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:rows},{consent:true,...options});
 const {latest}=inspectTargetDisplay(display,options);
 const scopes=institutionScopeOptions(latest,run(scorable),{scorable});
 const get=name=>scopes.find(x=>x.scenario===name);
 assert.deepEqual([...get('base').holds.get('g1')],['range-family']);
 assert.deepEqual([...get('low').holds.get('g1')],['range-only']);
 assert.deepEqual([...get('bear').holds.get('g2')],['same-time-conflict']);
 assert.deepEqual([...get('multi').holds.get('g1')],['multiple-divisions']);
 assert.deepEqual(classify(get('bear')),{missing:[],comparable:['g1'],review:['g2']});
 assert.equal(get('low').holds.has('g2'),false);
});

import {visibleInstitutionComparisons} from '../src/analysis/phase2-institution-group-summary.mjs';
test('27-29 stale-only scenario hidden without losing exclusions, conflicts or revision history',()=>{
 const recent={...a,id:'recent',publishedAt:'2024-02-01T00:00:00Z',value:110};
 const tie={...recent,id:'t1',scenario:'bear'};
 const rows=[a,b,recent,tie,{...tie,id:'t2'}, {...b,id:'old',scenario:'expired'}];
 const groups=run(rows,{since:recent.publishedAt});
 const {latest}=inspectTargetDisplay(rows,options);
 const visible=visibleInstitutionComparisons(latest.filter(x=>x.record.publishedAt>=recent.publishedAt),groups);
 assert.deepEqual(visible.map(g=>g.scenario),['base','bear']);
 assert.deepEqual(visible[0].excludedGroups,['g2']);
 assert.equal(visible[0].up,1);
 assert.equal(visible[1].comparableGroups,0);
 assert.equal(visibleInstitutionComparisons([],groups).length,0);
 assert.equal(visibleInstitutionComparisons(latest,groups).length,3);
});

test('27-29 packet differences distinguish unavailable, conflicting and range-only evidence in either direction',()=>{
 const third={...a,groupId:'g3',id:'third'};
 const changed=[{...a,value:null,targetLow:90,targetHigh:122},b,{...b,id:'b2'}];
 const expected=[{groupId:'g1',reason:'range-history',ids:['a']},
  {groupId:'g2',reason:'same-time-conflict',ids:['b','b2']},
  {groupId:'g3',reason:'not-in-scope',ids:[]}];
 assert.deepEqual(diff([a,b,third],changed).samples[0].lostReasons,expected);
 assert.deepEqual(diff(changed,[a,b,third]).samples[0].gainedReasons,expected);
});
test('27-29 hidden publication IDs stay outside the sample explanations',()=>{
 const prior={...a,id:'hidden',publishedAt:'2023-12-01T01:00:00Z'};
 const o={since:a.publishedAt};
 const read=old=>diff([a],[old],o).samples[0].lostReasons[0];
 assert.deepEqual(read(prior),{groupId:'g1',reason:'outside-window',ids:[]});
 assert.deepEqual(read({...prior,value:null,targetLow:90,targetHigh:120}),{groupId:'g1',reason:'range-history',ids:[]});
 assert.equal(read({...prior,publishedAt:'2024-05-02T01:00:00Z'}).reason,'not-in-scope');
});

test('27-29 changing membership cannot move matched medians; newer publication from same desk can',()=>{
 const other={...b,id:'third',groupId:'g3',value:30};
 const newer={...a,id:'next',publishedAt:'2024-02-01T00:00:00Z',value:110};
 const gained={...other,id:'fourth',groupId:'g4',value:300};
 const [x]=diff([a,b,other],[a,b,newer,gained]).matched;
 assert.deepEqual([x.fullPrevious,x.fullCurrent,x.previous,x.current],[100,120,110,115]);
 assert.deepEqual(x.members.map(x=>x.next.groupId).sort(),['g1','g2']);
 assert.equal(diff([a,b],[a,gained]).matched[0].previous,null);
});
test('27-29 suppress rebased, re-dated and conflicting same-time values from matched medians',()=>{
 const changed={...a,institution:'desk B',publishedAt:'2023-12-01T12:00:00Z'};
 const [x]=diff([a,b],[changed,{...b,value:135}]).matched;
 assert.equal(x.current,null);
 assert.deepEqual(x.excluded.map(y=>y.reasons),[['desk','older','redated'],['same-time']]);
 const pct=[a,b].map(x=>({...x,baseDate:'2023-12-20',baseValue:110,unit:'return_pct'}));
 assert.deepEqual(diff(pct,pct.map(x=>({...x,baseValue:105})),{unit:'return_pct'}).matched,[]);
});

import {registryScopeCoverage} from '../src/analysis/phase2-institution-group-summary.mjs';
test('27-29 partial coverage counts a held scope as received and deduplicates registered desks',()=>{
 const scopes=[{received:new Set(['outside','a','b']),eligible:new Set(['outside','a'])},
  {received:new Set(['b']),eligible:new Set(['b'])}];
 const r=registryScopeCoverage(scopes,['a','b','c','c']);
 assert.deepEqual(r,{counts:[{index:0,comparable:1,review:1,missing:1},{index:1,comparable:1,review:0,missing:2}],
  complete:1,partial:1,absent:1});
 assert.deepEqual(registryScopeCoverage([],['a']),{counts:[],complete:0,partial:0,absent:null});
 assert.equal(JSON.stringify(r).includes('outside'),false);
});
test('27-29 wording comparison is within group and missing premises never count as exact',()=>{
 const old=[{...a,scenarioCondition:'x'},{...b,scenarioCondition:'y'},{...a,id:'c',groupId:'g3',value:90}];
 const now=old.map(x=>({...x}));
 now[0].sourceTitle='new title';
 now[1].sourceUrl='https://example.org/new';
 const [x]=diff(old,now).matched;
 assert.deepEqual(x.wording,{same:2,different:0,missing:1,previous:110,current:110});
 assert.equal(x.members[0].evidence.titleChanged,true);
 assert.equal(x.members[1].evidence.urlChanged,true);
 now[0].scenarioCondition='X';
 const [y]=diff(old,now).matched;
 assert.deepEqual(y.wording,{same:1,different:1,missing:1,previous:null,current:null});
 assert.equal(y.current,100);
});
