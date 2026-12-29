import test from 'node:test';
import assert from 'node:assert/strict';
import {heldScenario} from '../src/phase25/held-scenario.mjs';
import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {bindCurrentSignals,currentAdjustment} from '../src/phase25/current-signals.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {readiness} from '../src/phase25/tracker-readiness.mjs';
import {projectEdition} from '../scripts/phase25-edition.mjs';
import edition from '../src/phase25/reviewed-edition.mjs';

const now=new Date('2026-12-29T12:00:00Z');
function fixture(){
 const indices=new Map(),items=new Map();
 for(const symbol of ['NDX','SPX']){
  const {id,change}=edition.moves.find(v=>v.symbol===symbol);
  const rows=Array.from({length:1250},(_,i)=>({
   date:new Date(Date.parse('2026-12-24')-(1249-i)*86400000).toISOString().slice(0,10),
   close:100+i/100
  }));
  rows.push({date:edition.date,close:rows.find(r=>r.date===edition.start).close*(1+change/100)});
  indices.set(symbol,rows);
  for(const key of [id,'us10y','wti','usdkrw']){
   items.set(key,{...trackerDefinitions.find(d=>d.id===key),status:'정상',estimated:false,
    rows:rows.map(r=>({date:r.date,value:r.close,source:key==='usdkrw'?'Federal Reserve H.10 DEXKOUS':'fixture'}))});
  }
 }
 return {indices,items,model:'contextual'};
}
test('v4 adds exactly six current signals and no historical vote or personal overlap',()=>{
 const market=fixture(),{indices,items}=market;
 bindCurrentSignals(items,indices,edition.reviewed,now);
 for(const rows of indices.values()){
  const v3=forecast(rows,'consensus',items),v4=forecast(rows,'contextual',items);
  assert.equal(v4.estimates.length,10);
  assert.deepEqual(v4.coverage.weights,v3.coverage.weights);
  assert.equal(v4.coverage.used.length,11);
  assert.equal(new Set([...v4.coverage.used,...v4.coverage.excluded].map(r=>r.id)).size,47);
  assert.equal(v4.coverage.excluded.length,36);
  assert.equal(v4.coverage.used.filter(v=>v.currentOnly&&!v.estimated&&v.url&&v.date).length,6);
  assert.notDeepEqual(v4.estimates,v3.estimates);
  assert.equal(forecast(rows,'consensus',items).coverage.used.length,5);
  assert.equal(forecast(rows,'contextual',new Map(items)).estimates.length,0);
  assert.equal(forecast(rows.slice(0,-1),'contextual',items).estimates.length,0);
 }
 const [r]=readiness(market,null,[{symbol:'NDX',added:[{id:'dow'}]}],[]);
 assert.deepEqual([r.used,r.personal,r.held],[11,0,36]);
});
test('both signs are damped by the opposing fraction, flat stays flat',()=>{
 const {items,indices}=fixture();
 bindCurrentSignals(items,indices,edition.reviewed,now);
 const used=['sp500','nasdaq100'].map(id=>({id,date:edition.date}));
 const adjusted=currentAdjustment(items,indices.get('NDX'),{used,excluded:[]},[1,-1,0]);
 assert.ok(Math.abs(adjusted[0]-11/18)<1e-12);
 assert.ok(Math.abs(adjusted[1]+8/9)<1e-12);
 assert.equal(adjusted[2],0);
});
test('stale, not-yet-observed and mismatched benchmark editions cannot issue v4',()=>{
 const {items,indices}=fixture(),rows=indices.get('NDX');
 for(const at of ['2026-12-28','2026-12-29T05:50:00Z','2026-12-30']){
  bindCurrentSignals(items,indices,edition.reviewed,new Date(at));
  assert.equal(forecast(rows,'contextual',items).estimates.length,0);
 }
 bindCurrentSignals(items,indices,edition.reviewed,now);
 indices.get('SPX').at(-1).close+=1;
 bindCurrentSignals(items,indices,edition.reviewed,now);
 assert.match(forecast(rows,'contextual',items).coverage.hold,/보류/);
});
test('report projection rejects duplicate and missing observations',()=>{
 const h={batch:'B212',asOf:edition.reviewed,offline:true,h41:{unit:'USD million',publication:edition.weekly.published,
  source:edition.weekly.url,observation:edition.weekly.date,rows:edition.weekly.averages.map(r=>({id:r.id,weeklyChangeOfAverage:r.change,wednesdayMinusAverage:r.deviation}))}};
 const b={batch:'B222',asOf:edition.reviewed,offline:true,diagnostic:{ends:[null,edition.date],
  periods:[{period:'1m',starts:[null,edition.start],moves:edition.moves.map(r=>({id:r.id,latestPct:r.change}))}],
  sources:Object.fromEntries(edition.moves.map(m=>[m.id,{...m,generatedOn:m.symbol?edition.reviewed:undefined}]))}};
 assert.deepEqual({...JSON.parse(JSON.stringify(projectEdition(h,b))),availableAt:edition.availableAt},edition);
 h.h41.rows.pop();
 assert.throws(()=>projectEdition(h,b));
 h.h41.rows.push(h.h41.rows[0]);
 assert.throws(()=>projectEdition(h,b));
});

import {directionConsensus} from '../src/phase25/current-signals.mjs';
import sentiment from '../src/phase25/reviewed-sentiment.mjs';
import {record} from '../src/phase25/records.mjs';
const available=new Date(edition.availableAt);
test('v5 needs unanimous, closed editions and the report timestamp',()=>{
 const check=r=>directionConsensus({...sentiment,...r},'2026-12-24',edition.date,edition.reviewed,available);
 assert.equal(check({}).sign,-1);
 for(const bad of [{includedProvisional:true},{moves:[1,-1,-1]},{moves:[0,0,0]},
  {moves:[1,1]},{moves:[1,1,Infinity]},{previousDate:'2026-12-23'},{distinctRating:2},
  {asOf:'2026-12-29'},{availableAt:'2026-12-29T13:00:00Z'}])assert.equal(check(bad),null);
});
test('v5 counts revisions once, preserves historical weights and never issues an expired edition',()=>{
 const market=fixture(),{indices,items}=market;
 market.model='sentiment';
 bindCurrentSignals(items,indices,edition.reviewed,new Date(available.getTime()-1));
 assert.match(forecast(indices.get('NDX'),'sentiment',items).coverage.hold,/v5 보류/);
 bindCurrentSignals(items,indices,edition.reviewed,available);
 for(const [symbol,rows] of indices){
  const v4=forecast(rows,'contextual',items),v5=forecast(rows,'sentiment',items);
  assert.equal(v5.estimates.length,10);
  assert.deepEqual(v4.coverage.weights,v5.coverage.weights);
  assert.equal(v5.coverage.used.length,12);
  assert.equal(v5.coverage.excluded.length,35);
  const signals=v5.coverage.used.filter(s=>s.id==='cnn_fear_greed');
  assert.equal(signals.length,1);
  assert.ok(signals[0].estimated&&signals[0].currentOnly);
  assert.notDeepEqual(v4.estimates,v5.estimates);
  assert.equal(forecast(rows,'sentiment',new Map(items)).estimates.length,0);
  record(symbol,rows,new Date('2026-12-30'),v5); // must return before touching storage
 }
 assert.ok(readiness(market,null,null,[]).every(v=>v.used===12&&v.held===35&&v.version==='v5'));
});
test('recheck B222 availability on every calculation in a long-lived tab',()=>{
 const {indices,items}=fixture(),rows=indices.get('SPX');
 let time=available;
 bindCurrentSignals(items,indices,edition.reviewed,time,()=>time);
 for(const model of ['contextual','sentiment']){
  time=available;
  assert.equal(forecast(rows,model,items).estimates.length,10);
  for(time of [new Date(+available-1),new Date('2026-12-30')])
   assert.equal(forecast(rows,model,items).estimates.length,0);
 }
 assert.equal(forecast(rows,'consensus',items).estimates.length,10);
});

import scenario from '../src/phase25/reviewed-scenario.mjs';
import {scenarioGroups} from '../src/phase25/scenario.mjs';
test('B229 requires distinct forecasts, correct target and nonambiguous contract ranges',()=>{
 const time=new Date(scenario.availableAt);
 const read=r=>scenarioGroups(r,edition.reviewed,time);
 const [chips,flows]=read(scenario);
 assert.deepEqual(chips.map(r=>r.sign),[1,-1]);
 assert.deepEqual(flows.map(r=>r.fields),[[32],[140]]);
 for(const edit of [r=>r.pop(),r=>r[1]=r[0],r=>r[2].range=[-1,1],r=>r[2].target='2027-Q2',
  r=>r[2].kind='보고',r=>r[3].publishedOn='2026-12-30',r=>r[0].asOf=r[0].publishedOn]){
  const copy=structuredClone(scenario);edit(copy.rows);
  assert.equal(read(copy),null);
 }
});
test('v6 never backfills, keeps four scenario roles distinct and drops year-end flow after session one',()=>{
 const market=fixture(),{indices,items}=market;
 market.model='scenario';
 const time=new Date(scenario.availableAt);
 bindCurrentSignals(items,indices,edition.reviewed,new Date(+time-1));
 assert.equal(forecast(indices.get('SPX'),'scenario',items).estimates.length,0);
 bindCurrentSignals(items,indices,edition.reviewed,time);
 for(const rows of indices.values()){
  const f=forecast(rows,'scenario',items);
  assert.equal(f.estimates.length,10);
  assert.equal(f.coverage.used.filter(s=>s.estimated&&s.scenario&&!s.previousDate).length,4);
  assert.equal(new Set([...f.coverage.used,...f.coverage.excluded].map(v=>v.id)).size,47);
  const coverage=forecast(rows,'consensus',items).coverage;
  const [a,b]=currentAdjustment(items,rows,coverage,[-1,-1],6);
  assert.ok(Math.abs(a-b)>0.001);
  assert.equal(forecast(rows,'scenario',new Map(items)).estimates.length,0);
 }
 assert.ok(readiness(market,null,null,[]).every(v=>v.used===16&&v.held===31&&v.version==='v6'));
});

import {annual,earningsSignal} from '../src/phase25/earnings.mjs';
test('B207 profit and sales growth set a single direction, margin is a level',()=>{
 const signal=patch=>earningsSignal({...annual,...patch},edition.reviewed);
 assert.deepEqual(signal({}).fields,[16.4,9.9,16.4]);
 assert.equal(signal({margin:1}).sign,1);
 assert.equal(signal({earnings:8}).sign,0);
 assert.equal(signal({earnings:-2}).sign,-1);
 for(const bad of [{margin:0},{target:'2027-Q1'},{published:'2026-12-30'},{revenue:null}])assert.equal(signal(bad),null);
});
test('v7 uses 17 distinct inputs, including 5 scenarios, and no new historical votes',()=>{
 const market=fixture(),{indices,items}=market;
 market.model='earnings';
 bindCurrentSignals(items,indices,edition.reviewed,new Date(scenario.availableAt));
 for(const rows of indices.values()){
  const v6=forecast(rows,'scenario',items),v7=forecast(rows,'earnings',items);
  assert.equal(v7.estimates.length,10);
  assert.notDeepEqual(v7.estimates,v6.estimates);
  assert.deepEqual(v7.coverage.weights,v6.coverage.weights);
  assert.equal(v7.coverage.used.filter(r=>r.scenario).length,5);
  assert.equal(new Set(v7.coverage.used.map(r=>r.id)).size,17);
  assert.equal(forecast(rows,'earnings',new Map(items)).estimates.length,0);
 }
 assert.ok(readiness(market,null,null,[]).every(r=>r.version==='v7'&&r.held===30));
});
test('loss of an optional feed reduces actual v7 coverage, loss of required anchors blocks it',()=>{
 const market=fixture(),{indices,items}=market;
 market.model='earnings';
 bindCurrentSignals(items,indices,edition.reviewed,new Date(scenario.availableAt));
 items.delete('wti');
 assert.ok(readiness(market,null,null,[]).every(r=>r.used===16&&r.held===31));
 items.delete('sp500');
 assert.ok(readiness(market,null,null,[]).every(r=>r.used===0&&r.held===47));
});

import {retailScenario} from '../src/phase25/scenario.mjs';
test('a smaller cumulative estimate is not evidence of a full-year decline',()=>{
 const time=new Date(scenario.availableAt);
 const read=patch=>retailScenario({...scenario,retail:{...scenario.retail,...patch}},edition.reviewed,time);
 const row=read({});
 assert.deepEqual(row.fields,[289.5,336.4]);
 assert.ok(row.reportEstimate&&row.estimated&&row.sign===1&&row.previousDate===null);
 for(const patch of [{value:280},{value:289.5},{value:Infinity},{priorYear:2024},{asOf:'2026-12-23'},
   {target:'2026-11-18~24'},{kind:'보고'},{unit:'USD 백만'}])assert.equal(read(patch),null);
 assert.equal(retailScenario(scenario,edition.reviewed,new Date(+time-1)),null);
});
test('v8 adds one retail assumption without backdating or changing historical weights',()=>{
 const market=fixture(),{indices,items}=market;
 market.model='retail';
 bindCurrentSignals(items,indices,edition.reviewed,new Date(scenario.availableAt));
 for(const rows of indices.values()){
  const before=forecast(rows,'earnings',items),after=forecast(rows,'retail',items);
  assert.equal(after.estimates.length,10);
  assert.notDeepEqual(after.estimates,before.estimates);
  assert.deepEqual(after.coverage.weights,before.coverage.weights);
  assert.equal(after.coverage.used.filter(v=>v.id==='retail_buying').length,1);
  assert.equal(after.coverage.used.filter(v=>v.scenario&&!v.reportEstimate).length,5);
  assert.equal(forecast(rows,'retail',new Map(items)).estimates.length,0);
 }
 assert.ok(readiness(market,null,null,[]).every(r=>r.version==='v8'&&r.used===18&&r.held===29));
});
import margin from '../src/phase25/reviewed-margin.mjs';
import {marginSignal} from '../src/phase25/scenario.mjs';
test('B235 takes one monthly direction and never substitutes annual, quarterly or unconfirmed data',()=>{
 const read=patch=>marginSignal({...margin,...patch},edition.reviewed,new Date(margin.availableAt));
 const s=read({});
 assert.equal(s.sign,-1);
 assert.equal(s.estimated,false);
 assert.equal(s.fields[0].toFixed(2),'-6.05');
 for(const patch of [{kind:'추정'},{source:'Z.1'},{unit:'USD'},{rows:margin.rows.slice(1)},
  {rows:[margin.rows[1],margin.rows[0],margin.rows[2]]},{checkedOn:'2026-12-30'}])assert.equal(read(patch),null);
});
test('v9 needs all dated evidence, holds before B235, and leaves historical votes intact',()=>{
 const market=fixture(),{indices,items}=market;
 market.model='margin';
 const at=new Date(margin.availableAt);
 bindCurrentSignals(items,indices,edition.reviewed,new Date(+at-1));
 assert.equal(forecast(indices.get('NDX'),'margin',items).estimates.length,0);
 bindCurrentSignals(items,indices,edition.reviewed,at);
 for(const rows of indices.values()){
  const prior=forecast(rows,'retail',items),f=forecast(rows,'margin',items);
  assert.equal(f.estimates.length,10);
  assert.notDeepEqual(f.estimates,prior.estimates);
  assert.deepEqual(f.coverage.weights,prior.coverage.weights);
  assert.equal(f.coverage.used.filter(r=>r.id==='margin_debt').length,1);
  assert.equal(f.coverage.adjustment.availableAt,margin.availableAt);
 }
 assert.ok(readiness(market,null,null,[]).every(r=>r.version==='v9'&&r.used===19&&r.held===28));
});

import snapshot from '../src/phase25/reviewed-spot.mjs';
import {spotSignal,quarterlySignal} from '../src/phase25/spot.mjs';
test('B239 isolates one dated board and B224 retains partial quarterly evidence',()=>{
 const {spot,eps}=snapshot,d=edition.reviewed;
 assert.deepEqual(spotSignal(spot,d).fields,[0,5,2]);
 for(const patch of [{board:'Flash Spot Price'},{asOf:'2026-12-21'},{changes:[0]},{kind:'추정'}])
  assert.equal(spotSignal({...spot,...patch},d),null);
 const q=quarterlySignal(eps,d);
 assert.ok(q.partial&&q.estimated&&q.sign===-1);
 assert.deepEqual(q.fields,[35,13]);
 for(const patch of [{publication:'2026-12'},{observations:eps.observations.slice().reverse()},
  {observations:[eps.observations[0],{...eps.observations[1],value:null}]}])
  assert.equal(quarterlySignal({...eps,...patch},d),null);
});
test('v10 and v11 replace DRAM once and separate partial EPS from historical comparisons',()=>{
 const {indices,items}=fixture(),at=new Date(snapshot.availableAt);
 for(const [model,count] of [['spot',19],['quarterly',20]]){
  for(const t of [new Date(+at-1),new Date('2026-12-30')]){
   bindCurrentSignals(items,indices,edition.reviewed,t);
   assert.equal(forecast(indices.get('NDX'),model,items).estimates.length,0);
  }
  bindCurrentSignals(items,indices,edition.reviewed,at);
  for(const rows of indices.values()){
   const prior=forecast(rows,model==='spot'?'margin':'spot',items),f=forecast(rows,model,items);
   assert.equal(f.estimates.length,10);
   assert.notDeepEqual(f.estimates,prior.estimates);
   assert.deepEqual(f.coverage.weights,prior.coverage.weights);
   const used=f.coverage.used;
   assert.equal(used.length,count);
   assert.equal(new Set(used.map(r=>r.id)).size,count);
   assert.equal(used.find(r=>r.id==='dram_price').estimated,false);
   assert.equal(used.find(r=>r.id==='nand_price').scenario,true);
   assert.equal(used.filter(r=>r.partial).length,count-19);
   assert.equal(f.coverage.adjustment.availableAt,snapshot.availableAt);
  }
 }
});

import cryptoMood from '../src/phase25/reviewed-crypto.mjs';
import {cryptoDirection} from '../src/phase25/current-signals.mjs';
test('B250 admits exactly one dated Alternative.me report after review, without using private series',()=>{
 const at=new Date(cryptoMood.availableAt);
 const read=(patch={},t=at)=>cryptoDirection({...cryptoMood,...patch},edition.date,edition.reviewed,t);
 assert.deepEqual(read().fields,[13,12]);
 assert.equal(read().sign,-1);
 assert.equal(read().estimated,false);
 assert.equal(read({},new Date(+at-1)),null);
 assert.equal(read({},new Date('2026-12-30')),null);
 for(const patch of [{source:'repost'},{value:101},{priorProviderReported:null},{value:1.5},
  {priorCommittedThrough:'2026-12-27'},{observedAt:cryptoMood.availableAt},{kind:'추정'},{url:'https://example.com'}])
  assert.equal(read(patch),null);
});
test('v12 uses two mood inputs with unchanged joint weight for agreement and rejects overlaps',()=>{
 const market=fixture(),{indices,items}=market;
 market.model='sentimentPair';
 const at=new Date(cryptoMood.availableAt);
 bindCurrentSignals(items,indices,edition.reviewed,new Date(+at-1));
 assert.equal(forecast(indices.get('SPX'),market.model,items).estimates.length,0);
 bindCurrentSignals(items,indices,edition.reviewed,at);
 for(const rows of indices.values()){
  const f=forecast(rows,market.model,items),prior=forecast(rows,'quarterly',items);
  assert.equal(f.estimates.length,10);
  assert.deepEqual(f.estimates,prior.estimates);
  assert.deepEqual(f.coverage.weights,prior.coverage.weights);
  assert.equal(f.coverage.adjustment.availableAt,cryptoMood.availableAt);
  assert.equal(f.coverage.used.filter(r=>r.id==='fear_greed').length,1);
  const overlap={used:['sp500','nasdaq100','fear_greed'].map(id=>({id,date:edition.date})),excluded:[]};
  assert.equal(currentAdjustment(items,rows,overlap,[1],12),null);
 }
 assert.ok(readiness(market,null,null,[]).every(r=>r.version==='v12'&&r.used===21&&r.held===26));
});

test('v13 uses history without carrying reviewed signals to a new close',()=>{
 const {indices,items}=fixture();
 for(const rows of indices.values())rows.push({date:'2026-12-29',close:rows.at(-1).close+1});
 for(const item of items.values())item.rows.push({...item.rows.at(-1),date:'2026-12-29'});
 bindCurrentSignals(items,indices,'2026-12-30',new Date('2026-12-30T12:00Z'));
 for(const rows of indices.values()){
  const result=forecast(rows,'rolling',items);
  assert.equal(result.estimates.length,10);
  assert.equal(result.coverage.used.length,5);
  assert.ok(result.coverage.used.every(r=>!r.currentOnly));
  assert.equal(forecast(rows,'sentimentPair',items).estimates.length,0);
 }
});

test('보류 가정은 개인 비교 원본을 변경하지 않고 반대 방향만 조정한다',()=>{
 const entries=['cpi_core','cpi_headline','m2'].map(id=>({id,usage:'양쪽 보류'}));
 const result={base:100,adjusted:[110,90]};
 assert.deepEqual(heldScenario(entries,new Map(),result).path,[110,90]);
 assert.deepEqual(heldScenario(entries,new Map([['m2',-1]]),result).path,[108.75,90]);
 assert.deepEqual(result.adjusted,[110,90]);
 assert.throws(()=>heldScenario(entries,new Map([['spx',1]]),result));
});

test('v17 keeps blended ASP separate from quotes and expires it on the next publication',()=>{
 const {items,indices}=fixture();
 const run=()=>forecast(indices.get('NDX'),'memoryMix',items);
 bindCurrentSignals(items,indices,edition.reviewed,new Date('2026-12-29T14:24:39Z'));
 assert.equal(run().estimates.length,0);
 bindCurrentSignals(items,indices,edition.reviewed,new Date('2026-12-29T14:24:40Z'));
 const result=run();
 assert.equal(result.estimates.length,10);
 const mix=result.coverage.used.filter(r=>r.id==='hbm_price');
 assert.equal(mix.length,1);
 assert.ok(mix[0].mix&&mix[0].scenario&&mix[0].estimated&&mix[0].currentOnly);
 assert.equal(mix[0].sign,1);
 assert.equal(result.coverage.used.length,24);
 assert.equal(forecast(indices.get('NDX'),'rateEvents',items).coverage.used.length,23);
 for(const rows of indices.values())rows.push({date:'2026-12-29',close:rows.at(-1).close+1});
 for(const item of items.values())item.rows.push({...item.rows.at(-1),date:'2026-12-29'});
 bindCurrentSignals(items,indices,'2026-12-30',new Date('2026-12-30T12:00Z'));
 const next=run();
 assert.equal(next.coverage.rolling,'history');
 assert.equal(next.estimates.length,10);
 assert.equal(next.coverage.used.length,5);
 assert.ok(next.coverage.used.every(r=>!r.currentOnly));
 assert.equal(next.coverage.adjustment,undefined);
});

import {signalBuckets} from '../src/phase25/opposition.mjs';
test('v17 opposition omits first-session flows later and leaves a flat projection neutral',()=>{
 const {items,indices}=fixture();
 bindCurrentSignals(items,indices,edition.reviewed,new Date('2026-12-29T14:25:00Z'));
 const {coverage:{used}}=forecast(indices.get('NDX'),'memoryMix',items);
 const first=signalBuckets(used,-1,1),later=signalBuckets(used,-1,2);
 assert.ok(first.against.some(r=>r.id==='hbm_price'));
 assert.deepEqual(used.filter(r=>r.firstOnly).map(r=>r.id),['pension_buying','institutional_buying']);
 assert.equal(Object.values(first).flat().length-Object.values(later).flat().length,2);
 assert.equal(signalBuckets(used,0,1).against.length,0);
});

test('v20 separates announcement sessions, rolls beyond the calendar and rejects stale input',()=>{
 const {items,indices}=fixture();
 const run=()=>forecast(indices.get('NDX'),'rollingBreadth',items);
 bindCurrentSignals(items,indices,edition.reviewed,new Date('2026-12-29T14:25:00Z'));
 const start=run();
 assert.equal(start.coverage.used.length,24);
 const {sessions,other}=start.coverage.events;
 assert.equal(new Set([...sessions,...other].map(r=>r.date)).size,sessions.length+other.length);
 assert.ok(sessions.length>=3&&other.length>=3);
 for(let i=1;i<=21;i++){
  const date='2027-01-'+String(i).padStart(2,'0');
  for(const rows of indices.values())rows.push({date,close:rows.at(-1).close+1});
  for(const [id,item] of items)item.rows.push({...item.rows.at(-1),date,value:item.rows.at(-1).value+(id==='us10y'?-0.01:1)});
 }
 const now=new Date('2027-01-22T12:00Z');
 bindCurrentSignals(items,indices,'2027-01-22',now);
 const later=run();
 assert.equal(later.coverage.events.sessions.length,0);
 assert.equal(later.coverage.events.other.length,20);
 assert.equal(later.estimates.length,10);
 assert.ok(later.coverage.used.every(r=>!r.currentOnly));
 items.get('us10y').private=true;
 assert.equal(run().estimates.length,0);
});

test('v21 compares earlier daily signs without using the subsequent case returns or the last vote',async()=>{
 const {pathAgreement}=await import('../src/phase25/tracker-model.mjs');
 const {items,indices}=fixture();
 bindCurrentSignals(items,indices,edition.reviewed,new Date('2026-12-29T14:25:00Z'));
 const rows=indices.get('NDX'),r=forecast(rows,'crossPath',items);
 assert.equal(r.estimates.length,10);
 const {cross}=r.coverage;
 const matches=cross.cases.map(c=>({start:c.start,end:c.end,futurePathPct:[-100]}));
 const original=pathAgreement(rows,matches,items,r.coverage);
 assert.deepEqual(original,cross);
 assert.ok(original.cases.every(c=>c.factor>=.5&&c.factor<=1));
 items.get('wti').rows.at(-1).value=1;
 assert.deepEqual(pathAgreement(rows,matches,items,r.coverage),original);
 items.get('wti').private=true;
 items.get('usdkrw').modelEligible=false;
 assert.equal(pathAgreement(rows,matches,items,r.coverage),null);
});

test('v22 reports ordered historical quartiles only with an eligible forecast',()=>{
 const {items,indices}=fixture();
 bindCurrentSignals(items,indices,edition.reviewed,new Date('2026-12-29T14:25:00Z'));
 const run=()=>forecast(indices.get('NDX'),'releaseMix',items);
 const r=run();
 assert.equal(r.coverage.distribution.length,10);
 assert.ok(r.coverage.distribution.every(d=>d.low<=d.middle&&d.middle<=d.high));
 items.get('us10y').private=true;
 assert.equal(run().coverage.distribution,undefined);
});

test('v24 sensitivity bounds keep assigned IDs fixed across both signs and flat days',async()=>{
 const {scenarioBounds,heldScenario}=await import('../src/phase25/held-scenario.mjs');
 const rows=['on_rrp','srf','cpi_core'].map(id=>({id,usage:'양쪽 보류'}));
 const result={base:100,adjusted:[120,100,80]},fixed=new Map([['on_rrp',1]]);
 const {ranges,pending}=scenarioBounds(rows,fixed,result);
 for(const a of [1,-1])for(const b of [1,-1]){
  const {path}=heldScenario(rows,new Map([...fixed,['srf',a],['cpi_core',b]]),result);
  assert.ok(path.every((v,i)=>ranges[i].low<=v&&v<=ranges[i].high));
 }
 assert.equal(fixed.size,1);
 assert.equal(ranges[1].high,100);
 assert.equal(pending.reduce((sum,r)=>sum+r.width,0),ranges[2].high-ranges[2].low);
});

test('v25 reuses exactly the same publication and can roll without dated signals',async()=>{
 const {MARKET_SECTORS}=await import('../src/market/market-trends-model.mjs');
 const {items,indices}=fixture(),rows=indices.get('NDX');
 const run=()=>forecast(rows,'sectorBreadth',items);
 const publish=(now,day=now.toISOString().slice(0,10))=>{
  const quotes={generatedOn:day,source:'Yahoo Finance',series:new Map(MARKET_SECTORS.map(({ticker})=>[ticker,rows]))};
  bindCurrentSignals(items,indices,now.toISOString().slice(0,10),now,()=>now,quotes);
  return quotes;
 };
 const now=new Date('2026-12-29T14:25:00Z');
 publish(now,'2026-12-28');
 assert.match(run().coverage.hold,/게시일 불일치/);
 const quotes=publish(now);
 assert.equal(run().estimates.length,10);
 quotes.series.delete('XLE');
 const missing=run();
 assert.equal(missing.estimates.length,0);
 assert.match(missing.coverage.hold,/종가 누락/);
 for(let i=1;i<=21;i++){
  const date='2027-01-'+String(i).padStart(2,'0');
  for(const series of indices.values())series.push({date,close:series.at(-1).close+1});
  for(const [id,item] of items)item.rows.push({...item.rows.at(-1),date,value:item.rows.at(-1).value+(id==='us10y'?-.01:1)});
 }
 publish(new Date('2027-01-22T12:00Z'));
 const later=run();
 assert.equal(later.estimates.length,10);
 assert.equal(later.coverage.events.sessions.length,0);
 assert.ok(later.coverage.events.other.every(d=>d.sectors.up===11&&d.sectors.support===1&&d.share===.05));
 assert.ok(later.coverage.used.every(r=>!r.currentOnly));
});

test('v26 substitutes chip quotes once and excludes wafer and contract assumptions',async()=>{
 const {MARKET_SECTORS}=await import('../src/market/market-trends-model.mjs');
 const {items,indices}=fixture(),rows=indices.get('NDX');
 const now=new Date('2026-12-29T14:25:00Z');
 const quotes={generatedOn:edition.reviewed,source:'Yahoo Finance',series:new Map(MARKET_SECTORS.map(({ticker})=>[ticker,rows]))};
 bindCurrentSignals(items,indices,edition.reviewed,now,()=>now,quotes);
 const {coverage,estimates}=forecast(rows,'flashSpot',items);
 assert.equal(estimates.length,10);
 assert.equal(new Set(coverage.used.map(r=>r.id)).size,24);
 const chips=coverage.used.filter(r=>r.id==='nand_price');
 assert.equal(chips.length,1);
 assert.deepEqual(chips[0].fields,[1,2,1]);
 assert.equal(chips[0].strength,.25);
 assert.equal(chips[0].date,'2026-12-21');
 assert.equal(chips[0].estimated,false);
 assert.ok(forecast(rows,'sectorBreadth',items).coverage.used.find(r=>r.id==='nand_price').estimated);
});

test('v27 weekly cross-check can only dampen a vote and leaves v26 unchanged',async()=>{
 const {MARKET_SECTORS}=await import('../src/market/market-trends-model.mjs');
 const {items,indices}=fixture(),rows=indices.get('NDX');
 const now=new Date('2026-12-29T14:25:00Z');
 const quotes={generatedOn:edition.reviewed,source:'Yahoo Finance',series:new Map(MARKET_SECTORS.map(({ticker})=>[ticker,rows]))};
 bindCurrentSignals(items,indices,edition.reviewed,now,()=>now,quotes);
 const run=key=>forecast(rows,key,items);
 const prior=run('flashSpot');
 const r=run('weeklyClose');
 assert.equal(r.estimates.length,10);
 const used=r.coverage.used;
 assert.equal(new Set(used.map(s=>s.id)).size,24);
 assert.equal(used.find(s=>s.id==='bank_reserves').sign,0);
 assert.equal(used.find(s=>s.id==='tga').strength,22849/50698);
 assert.deepEqual(run('flashSpot').estimates,prior.estimates);
 const comparisons=r.coverage.sensitivity;
 assert.equal(comparisons.length,21);
 assert.equal(comparisons[0].ids.length,8);
 assert.deepEqual(comparisons[1].ids,['nasdaq100_growth_margin','hbm_price']);
 assert.equal(prior.coverage.sensitivity,undefined);
 const base=rows.at(-1).close;
 for(const {key,closes} of comparisons){
  const signal=used.find(s=>s.id===key);
  r.estimates.forEach(({close},i)=>{
   assert.ok(Math.abs(closes[i]-base)+1e-8>=Math.abs(close-base));
   if(signal&&(signal.firstOnly&&i>0||!signal.sign))assert.ok(Math.abs(closes[i]-close)<1e-8);
  });
 }
});

test('B307 separates reviewed references from observations and acquisition attempts',async()=>{
 const {default:notes}=await import('../src/phase25/reviewed-notes.mjs');
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const time=Date.parse(notes.completedAt);
 assert.throws(()=>parseIntakeAuditPreview(notes,time-1));
 const data=parseIntakeAuditPreview(notes,time);
 assert.equal(data.researchOnly,true);
 assert.equal(data.research.size,10);
 assert.equal(data.research.get('inventory').length,2);
 assert.equal([...data.items.values()].flat().length,0);
});

test('v29 requires all 24 stock pairs and only discounts sector support',async()=>{
 const {MARKET_SECTORS}=await import('../src/market/market-trends-model.mjs');
 const {items,indices}=fixture(),rows=indices.get('NDX');
 const now=new Date('2026-12-29T14:25:00Z');
 const series=new Map(MARKET_SECTORS.map(({ticker})=>[ticker,rows]));
 bindCurrentSignals(items,indices,edition.reviewed,now,()=>now,{generatedOn:edition.reviewed,source:'Yahoo Finance',series});
 const run=()=>forecast(rows,'stockBreadth',items);
 assert.equal(run().estimates.length,0);
 for(const {stocks} of MARKET_SECTORS)for(const [id] of stocks)series.set(id,rows);
 const prior=forecast(rows,'weeklyClose',items);
 assert.equal(run().estimates.length,10);
 assert.deepEqual(run().estimates,prior.estimates);
 series.set('AAPL',rows.map(r=>({...r,close:1})));
 const next=run();
 assert.ok(next.coverage.events.factors.every((v,i)=>v>=prior.coverage.events.factors[i]));
 assert.equal(next.coverage.used.length,24);
 series.set('AAPL',rows.slice(0,-1));
 assert.equal(run().estimates.length,0);
});

test('v32 rolls onto new matched closes without old signals or expired issues',async()=>{
 const {MARKET_SECTORS}=await import('../src/market/market-trends-model.mjs');
 const {record}=await import('../src/phase25/records.mjs');
 const {indices,items}=fixture(),rows=indices.get('NDX');
 function append(day){
  for(const list of indices.values())list.push({date:day,close:list.at(-1).close+1});
  for(const item of items.values())item.rows.push({...item.rows.at(-1),date:day,value:item.rows.at(-1).value+.1});
 }
 const series=new Map(MARKET_SECTORS.flatMap(s=>[s.ticker,...s.stocks.map(r=>r[0])]).map(id=>[id,rows]));
 const run=()=>forecast(rows,'rollingRelease',items);
 const bind=day=>{
  const clock=new Date(day+'T12:00Z');
  bindCurrentSignals(items,indices,day,clock,()=>clock,{source:'Yahoo Finance',generatedOn:day,series});
 };
 append('2026-12-29');
 bind('2026-12-30');
 const rolling=()=>forecast(rows,'rollingFollow',items);
 const nextFollow=rolling();
 const nextDecline=forecast(rows,"rollingDecline",items);
 const nextYear=forecast(rows,'yearFollow',items);
 assert.equal(nextYear.estimates.length,10);
 assert.equal(nextYear.coverage.stability.sessions.length,10);
 assert.equal(nextYear.coverage.adjustment,undefined);
 const {readiness}=await import('../src/phase25/tracker-readiness.mjs');
 const {weeklyBridge}=await import('../src/phase25/weekly-bridge.mjs');
 const paths=[];
 readiness({indices,items,model:'yearFollow'},null,null,[],p=>paths.push(p));
 const weeks={first:'2026-12-02',through:'2026-12-16',start:'2026-12-16',end:'2026-12-23',n:2,
  profiles:[{n:2,policy:0,up:2,down:1,btc:1,us2y:-1,fed_assets:0}]};
 const bridge=weeklyBridge(weeks,paths);
 assert.ok(bridge);
 assert.equal(bridge.used+bridge.observed+bridge.residual.length,47);
 assert.equal(bridge.sets[0].total,2*2**bridge.residual.length);
 assert.ok(paths.every(p=>!p.ids.includes('nasdaq100_forward_pe')));
 assert.equal(forecast(rows,'yearReview',items).estimates.length,0);
 assert.equal(nextDecline.estimates.length,10);
 assert.equal(nextDecline.coverage.cross.downside,true);
 assert.equal(nextDecline.coverage.adjustment,undefined);
 assert.ok(nextDecline.coverage.used.every(r=>!r.currentOnly));
 assert.equal(forecast(rows,"jointDecline",items).estimates.length,0);
 assert.equal(nextFollow.estimates.length,10);
 assert.equal(nextFollow.coverage.adjustment,undefined);
 assert.ok(nextFollow.coverage.events.sessions.every(d=>d.follow));
 assert.ok(nextFollow.coverage.used.every(r=>!r.currentOnly));
 const nextLeadership=forecast(rows,'relativeLeadership',items);
 assert.equal(nextLeadership.estimates.length,10);
 assert.equal(nextLeadership.coverage.cross.leadership,true);
 assert.equal(nextLeadership.coverage.rolling,'history');
 assert.equal(nextLeadership.coverage.used.length,5);
 assert.equal(nextLeadership.coverage.adjustment,undefined);
 const first=run();
 assert.equal(first.estimates.length,10);
 assert.equal(first.coverage.publicationDay,'2026-12-30');
 assert.equal(first.coverage.adjustment,undefined);
 assert.equal(first.coverage.used.length,5);
 assert.ok(first.coverage.used.every(r=>!r.currentOnly));
 assert.equal(forecast(rows,'releaseExcess',items).estimates.length,0);
 assert.doesNotThrow(()=>record('NDX',rows,new Date('2026-12-31T00:01Z'),first));
 for(let i=1;i<=24;i++)append(new Date(Date.parse('2026-12-29')+i*86400000).toISOString().slice(0,10));
 bind('2027-01-23');
 const after=run();
 assert.equal(after.estimates.length,10);
 assert.equal(after.coverage.events.sessions.length,0);
 assert.equal(after.coverage.events.other.length,20);
 const thin=rolling();
 assert.equal(thin.estimates.length,10);
 assert.equal(thin.coverage.events.sparseFollow,true);
 assert.equal(thin.coverage.events.sessions.length,0);
 assert.ok(thin.coverage.events.other.every(r=>r.previous!=='2026-12-28'));
 assert.ok(thin.coverage.events.other.length>=10);
 series.delete('NVDA');
 assert.equal(run().estimates.length,0);
});

test('v33 caps all extra votes together, excludes duplicate sources and bounds every unset sign',async()=>{
 const {jointStudy}=await import('../src/phase25/held-scenario.mjs');
 const data={date:'2026-12-28',symbol:'NDX',base:100,path:Array.from({length:10},(_,i)=>i%2?80:120)};
 const ledger={...data,version:'v32',entries:trackerDefinitions.map(({id},i)=>({id,usage:i<24?'공개 모델':i<31?'개인 비교 전용':'양쪽 보류'}))};
 const verified=ledger.entries.slice(24,31).map(({id})=>({id,sign:-1}));
 const run=(choices,extra=[])=>jointStudy(ledger,data,verified,extra,choices);
 const all=new Map(ledger.entries.slice(31).map(({id})=>[id,-1]));
 assert.equal(run(all).unset,0);
 assert.equal(run(all).ranges[0].value,115);
 assert.equal(run(all).ranges[1].value,80);
 const pending=run(new Map());
 assert.equal(pending.unset,16);
 assert.equal(pending.ranges[0].low,115);
 assert.throws(()=>run(new Map([[verified[0].id,1]])));
 assert.throws(()=>run(new Map([[ledger.entries[0].id,1]])));
 assert.throws(()=>run(all,[{id:'us2y',sign:-1}]));
});

test('B320 is separate from forecast evidence and only visible after the review',async()=>{
 const {sourceGap,reviewedAt}=await import('../src/phase25/source-gaps.mjs');
 const t=Date.parse(reviewedAt);
 assert.equal(sourceGap('cdx_hy',t-1),null);
 const ids=trackerDefinitions.filter(r=>sourceGap(r.id,t));
 assert.equal(ids.length,14);
 assert.equal(sourceGap('inventory',t).availability,'paid-detail-observed');
 assert.equal(sourceGap('cdx_hy',t).availability,'free-exact-unconfirmed');
 assert.equal(sourceGap('vix',t),null);
});

test('v36–37 preserve assumptions, exclude reviewed signals once and account for the entire interval',async t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-12-29T17:00:00.000Z'));
 const {jointStudy}=await import('../src/phase25/held-scenario.mjs');
 const {sourceGap}=await import('../src/phase25/source-gaps.mjs');
 const data={symbol:'NDX',date:'2026-12-28',base:100,path:Array(10).fill(120)};
 const entries=trackerDefinitions.map(({id},i)=>({id,usage:i<24?'공개 모델':i<31?'개인 비교 전용':'양쪽 보류'}));
 const ledger={...data,entries,version:'v32'};
 const personal=entries.slice(24,31).map(({id})=>({id,sign:-1}));
 const choices=new Map([[entries[31].id,-1]]);
 const ids=entries.slice(0,24).map(r=>r.id).filter(id=>sourceGap(id));
 const closes=Array(10).fill(80);
 const run=ids=>jointStudy(ledger,{...data,gapStudy:{ids,closes}},personal,[],choices);
 const result=run(ids);
 assert.deepEqual(result.ranges,jointStudy(ledger,data,personal,[],choices).ranges);
 assert.deepEqual(result.withoutGaps.ranges,jointStudy(ledger,{...data,path:closes},
  personal.map(v=>sourceGap(v.id)?{...v,sign:0}:v),[],choices).ranges);
 assert.equal(result.unresolved.length,15);
 result.ranges.forEach(({low,high},i)=>assert.ok(Math.abs(high-low-result.unresolved.reduce((n,r)=>n+r.widths[i],0))<1e-9));
 assert.throws(()=>run([...ids,ids[0]]));
 assert.throws(()=>run(ids.slice(1)));
});

test('v43 isolates post-release dates and v47 requires the dated FINRA edition',async()=>{
 const {MARKET_SECTORS}=await import('../src/market/market-trends-model.mjs');
 const {items,indices}=fixture(),rows=indices.get('NDX');
 const series=new Map(MARKET_SECTORS.flatMap(s=>[s.ticker,...s.stocks.map(r=>r[0])]).map(id=>[id,rows]));
 const time=new Date('2026-12-29T17:00Z');
 bindCurrentSignals(items,indices,edition.reviewed,time,()=>time,{generatedOn:edition.reviewed,source:'Yahoo Finance',series});
 const prior=forecast(rows,'bufferedRelease',items),next=forecast(rows,'marginHistory',items);
 assert.equal(prior.estimates.length,10);
 assert.equal(next.estimates.length,10);
 const {sessions,other,buffer}=prior.coverage.events;
 assert.ok(buffer.length>0);
 assert.ok(other.every(o=>!sessions.some(s=>s.date===o.previous)));
 assert.ok(sessions.some(d=>d.date==='2026-12-10'));
 // withoutClose includes each model's distinct margin adjustment.
 const observations=days=>days.map(({withoutClose,...row})=>row);
 assert.deepEqual(observations(sessions),observations(next.coverage.events.sessions));
 for(const d of next.coverage.events.sessions)
  assert.ok(Math.abs(d.withoutClose-(rows.at(-1).close+(next.estimates.at(-1).close-rows.at(-1).close)*d.withoutLast/next.coverage.events.factors.at(-1)))<1e-9);
 const credit=next.coverage.used.filter(s=>s.id==='margin_debt');
 assert.equal(credit.length,1);
 assert.ok(credit[0].strength>0&&credit[0].strength<1);
 assert.equal(prior.coverage.used.find(s=>s.id==='margin_debt').strength,undefined);
 time.setUTCHours(14,35);
 assert.equal(forecast(rows,'marginHistory',items).estimates.length,0);
});

test('v52 weights only supported blocks and never uses the final move twice',async()=>{
 const {pathAgreement}=await import('../src/phase25/tracker-model.mjs');
 const {items,indices}=fixture(),rows=indices.get('NDX');
 bindCurrentSignals(items,indices,edition.reviewed,new Date('2026-12-29T17:00Z'));
 const coverage=forecast(rows,'crossPath',items).coverage;
 const matches=coverage.cross.cases;
 const prices=items.get('wti').rows;
 for(let i=0;i<6;i++)prices.at(-19+i).value=200-i;
 const result=pathAgreement(rows,matches,items,coverage,true);
 const s=result.cases[0].signals.find(r=>r.id==='wti');
 assert.equal(s.confirmed,2);
 assert.equal(s.blocks.reduce((n,b)=>n+b.net,0),s.aligned-s.opposed);
 prices.at(-1).value=1;
 assert.deepEqual(pathAgreement(rows,matches,items,coverage,true),result);
});

test('v67 checks both calendars and ignores final movement, ties and missing closes',async()=>{
 const {relativeLeaders}=await import('../src/phase25/tracker-model.mjs');
 const rows=Array.from({length:40},(_,i)=>({date:new Date(Date.UTC(2025,1,i+1)).toISOString().slice(0,10),close:100+i}));
 const peer=rows.map(r=>({...r,close:100}));
 const read=()=>relativeLeaders(rows,peer)(19);
 assert.deepEqual(read(),{paired:18,same:18,opposite:0,weight:1});
 peer.at(-1).close=999;
 assert.equal(read().same,18);
 peer.splice(3,1);
 assert.equal(read().paired,16);
 assert.equal(relativeLeaders(rows,rows)(19).weight,0);
 assert.equal(relativeLeaders(rows,peer.slice(0,-1)),null);
});

test('v74 generates public forecasts only at a common cutoff, with model cases available for 09',async()=>{
 const {modelAppendix}=await import('../src/phase25/model-appendix.mjs');
 const m=fixture();
 m.model='median';
 const report=modelAppendix(m);
 assert.match(report,/SPX 보고 종가/);
 assert.equal(report.match(/\+10거래일 추정/g).length,2);
 const cases=forecast(m.indices.get('NDX'),m.model,m.items,true);
 assert.equal(cases.cases.length,cases.matches);
 m.indices.get('SPX').pop();
 assert.equal(modelAppendix(m),null);
});

test('v79 takes weaker median ratio without final or future price leakage',async()=>{
 const {relativeLeaders}=await import('../src/phase25/tracker-model.mjs');
 const rows=Array.from({length:40},(_,i)=>({date:new Date(Date.UTC(2025,1,i+1)).toISOString().slice(0,10),close:100*1.02**i}));
 const peer=rows.map((r,i)=>({...r,close:100*1.01**Math.min(i,19)*1.005**Math.max(0,i-19)}));
 const read=()=>relativeLeaders(rows,peer,true)(19);
 const result=read();
 assert.ok(Math.abs(result.weight-.5)<1e-10);
 rows[19].close=1;
 peer.at(-1).close=9;
 assert.deepEqual(read(),result);
 for(const r of peer)r.close=1;
 assert.equal(read().weight,0);
});

test('v112 replaces the owner SOX direction once without changing any other slot',async()=>{
 const {jointStudy,jointSox}=await import('../src/phase25/held-scenario.mjs');
 const path=Array(10).fill(110),paths=[path,Array(10).fill(90)];
 const r={date:'2026-12-28',symbol:'NDX',base:100,path,soxStudy:{paths}};
 const ordered=trackerDefinitions.filter(t=>t.id!=='sox_forward_pe').map(t=>t.id);
 ordered.splice(25,0,'sox_forward_pe');
 const ledger={...r,version:'v99',entries:ordered.map((id,i)=>({id,usage:i<25?'공개 모델':i<32?'개인 비교 전용':'양쪽 보류'}))};
 const signals=ordered.slice(25,32).map(id=>({id,sign:-1}));
 const choices=new Map([[ordered[32],1]]);
 const arms=jointSox(ledger,r,signals,[],choices);
 const neutral=signals.map((s,i)=>i?s:{...s,sign:0});
 assert.deepEqual(arms,paths.map(path=>jointStudy(ledger,{...r,path},neutral,[],choices).ranges));
 assert.equal(signals[0].sign,-1);
 assert.equal(jointSox(ledger,r,signals.slice(1),[],choices),null);
});

test('v118 and v119 shrink only prior support and ignore endpoint and later returns',async()=>{
 const {relativeLeaders}=await import('../src/phase25/tracker-model.mjs');
 const rows=Array.from({length:50},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),close:200-i}));
 const peer=rows.map((r,i)=>({...r,close:300-i}));
 peer[35].close=peer[34].close+1;
 const read=()=>relativeLeaders(rows,peer,true,true)(19);
 const before=read(),old=relativeLeaders(rows,peer,true)(19);
 assert.deepEqual(before.downside,{earlier:18,recent:17,both:17,different:1,consistency:17/18});
 assert.ok(Math.abs(before.weight-old.weight*17/18)<1e-12);
 for(const i of [19,20,49])rows[i].close=1000;
 assert.deepEqual(read(),before);
 rows[35].breakBefore=true;
 assert.equal(read().paired,17);
 assert.equal(read().downside.different,0);
});

test('v120 requires the same cases and an isolated multiplier change',async()=>{
 const {declineContrast}=await import('../src/phase25/rolling.mjs');
 const row={start:'2026-01-02',end:'2026-01-30',factor:1};
 const a={compareMoves:true,cases:[row]};
 const b={compareMoves:true,downside:true,cases:[{...row,factor:.875,leadership:{downside:{consistency:.5}}}]};
 assert.equal(declineContrast(b,a).changed,1);
 assert.equal(declineContrast(a,{...b,cases:[{...b.cases[0],start:'2026-01-03'}]}),null);
 assert.equal(declineContrast(a,{...b,cases:[{...b.cases[0],factor:.85}]}),null);
});
