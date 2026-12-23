import test from 'node:test';import assert from 'node:assert/strict';import {createOverviewCaseCollector,overviewCaseList,readOverviewCase} from '../src/analysis/overview-case-detail.mjs';
const features=Array.from({length:10},(_,i)=>({date:'2024-01-'+String(i+1).padStart(2,'0'),close:100+i,segment:0,ma:{20:null,60:null,120:null},environment:null}));
const c={start:features[0].date,end:features[2].date,outcomeEnd:features[4].date,score:2,components:[1,2,3],futurePathPct:[100*(103/102-1),100*(104/102-1)]};
const result={asOf:features[9].date,window:3,horizon:2,models:{A:{matchCount:1,matches:[c]}}};
function make(){const col=createOverviewCaseCollector(features,features);return {ticker:'NDX',asOf:result.asOf,close:109,periods:[{id:'short',window:3,horizon:2,models:[{id:'A',count:1,medianPath:null}],caseWindow:col.collect(result)}],caseEvidence:col.evidence()};}
test('exact cohort, compact evidence, actual dates and no invented current outcome',()=>{const s=make(),d=readOverviewCase(s,'short','A',1);assert.equal(s.caseEvidence.length,8);assert.equal(d.actual.length,5);assert.equal(d.currentStart,'2024-01-08');assert.equal(d.comparison[2].current,100);assert.equal(d.comparison[2].historical,100);assert.equal(d.comparison[4].current,null);assert.equal(d.terminal,c.futurePathPct.at(-1));assert.equal(d.aggregated,false);assert.equal(d.volumeAvailable,false);assert.equal(d.modelEligible,false);assert.equal(d.caseMA[240],null);});
test('reject changed outcome, overlap, mismatched sample count and missing evidence',()=>{const col=createOverviewCaseCollector(features,features);assert.throws(()=>col.collect({...result,models:{A:{matchCount:1,matches:[{...c,futurePathPct:[0,0]}]}}}));assert.throws(()=>col.collect({...result,asOf:features[5].date}));const s=make();s.periods[0].models[0].count=2;assert.equal(overviewCaseList(s,'short','A').length,0);assert.throws(()=>readOverviewCase(s,'short','A',1));const t=make();t.caseEvidence.pop();assert.throws(()=>readOverviewCase(t,'short','A',1));});
test('same data shared across model references, 240-day warmup and missing price guard',()=>{const rows=Array.from({length:500},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i===20?null:100+i,segment:0,ma:{}}));const f=rows.filter(r=>r.close!==null),m={start:f[240].date,end:f[242].date,outcomeEnd:f[244].date,score:1,components:[1,1,1],futurePathPct:[100*(f[243].close/f[242].close-1),100*(f[244].close/f[242].close-1)]};const col=createOverviewCaseCollector(f,rows);col.collect({asOf:f.at(-1).date,window:3,horizon:2,models:{A:{matchCount:1,matches:[m]},B:{matchCount:1,matches:[m]}}});assert.equal(col.evidence().length,8);assert.equal(col.evidence()[0].ma[240],null);assert.ok(col.evidence().at(-1).ma[240]>0);});

test('rejects invalid or non-increasing interior observation dates even if endpoints match',()=>{for(const [index,date] of [[1,'2024-01-01'],[1,'2024-02-30'],[3,'2024-01-02'],[8,'2024-01-10']]){const s=make();s.caseEvidence.find(x=>x.index===index).date=date;assert.throws(()=>readOverviewCase(s,'short','A',1));}});

import {overviewPatternLink} from '../src/analysis/overview-case-reopen.mjs';
import {parsePatternReopen,preparePatternReopen,findReopenedPattern} from '../src/analysis/pattern-reopen-context.mjs';
test('historical and current dates independently gate daily and monthly evidence',()=>{
 const s=make();
 const e={dailyDate:'2024-01-04',yieldPct:0,m2DocumentDate:'2024-01-03',m2PeriodEnd:'2023-12-31',m2YoyPct:0};
 for(const row of s.caseEvidence)row.environment=e;
 const d=readOverviewCase(s,'short','A',1);
 assert.equal(d.caseEnvironment.yieldPct,null);
 assert.equal(d.currentEnvironment.yieldPct,0);
 assert.equal(d.caseEnvironment.m2YoyPct,0);
 assert.equal(d.currentEnvironment.sourceVerified,false);
 for(const m2PeriodEnd of ['2024-01-04','2023-02-29',null]){
  e.m2PeriodEnd=m2PeriodEnd;
  const x=readOverviewCase(s,'short','A',1);
  assert.equal(x.currentEnvironment.m2YoyPct,null);
  assert.equal(x.currentEnvironment.yieldPct,0);
 }
});
test('overview sends coordinates only and reopening requires all three historical dates',()=>{
 const d=readOverviewCase(make(),'short','A',1);
 assert.equal(overviewPatternLink(d),null);
 const rows=Array.from({length:14},(_,i)=>({date:'2024-01-'+String(i+1).padStart(2,'0')}));
 const match={...d.caseRef,outcomeEnd:rows[7].date,futurePathPct:[1,2,3,4,5]};
 const example={...d,currentStart:rows[11].date,currentEnd:rows[13].date,caseRef:match};
 assert.equal(overviewPatternLink(example,{sample:true}),null);
 const url=overviewPatternLink(example);
 assert.doesNotMatch(url,/rank|price|score|model|close|components/i);
 const x=parsePatternReopen(new URL(url,'https://research.invalid/').hash);
 assert.equal(preparePatternReopen(rows,x).range.length,3);
 const find=outcomeEnd=>findReopenedPattern({...x,matches:[{...match,outcomeEnd}]},x,{ticker:x.ticker,searchFrom:x.searchFrom});
 assert.equal(find(rows[8].date).coordinateMatch,false);
 assert.equal(find(rows[7].date).coordinateMatch,true);
});
import {compareCaseVolume} from '../src/analysis/overview-case-detail.mjs';
test('case volume matches exact dated closes, separates missing from zero and never modifies the snapshot',()=>{
 const s=make(),d=readOverviewCase(s,'short','A',1),before=JSON.stringify(s);
 const opts={ticker:'NDX',consent:true,volumeDefinition:'fixture volume',volumeUnit:'shares',source:'synthetic'};
 const csv=(a,b,price=102)=>'Date,Close,Volume\n2024-01-03,'+price+','+a+'\n2024-01-10,109,'+b;
 const r=compareCaseVolume(d,csv(100,125),opts);
 assert.equal(r.changePct,25);assert.equal(r.modelEligible,false);
 assert.equal(compareCaseVolume(d,csv(100,0),opts).changePct,-100);
 for(const pair of [[0,125],[100,''],['',100]])assert.equal(compareCaseVolume(d,csv(...pair),opts).changePct,null);
 for(const raw of [csv(100,125,101),csv(1,2).replace('01-03','01-04'),csv(1,2)+'\n2024-01-11,110,9'])assert.throws(()=>compareCaseVolume(d,raw,opts));
 for(const x of [{consent:false},{ticker:'SPX'},{volumeUnit:''}])assert.throws(()=>compareCaseVolume(d,csv(1,2),{...opts,...x}));
 assert.equal(JSON.stringify(s),before);
});
