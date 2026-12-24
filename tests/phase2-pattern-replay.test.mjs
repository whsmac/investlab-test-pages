import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePatternInputs} from '../src/analysis/phase2-pattern-replay.mjs';
const rows=[1,2,3,4].map(n=>({date:'2024-01-0'+n,close:100+n,volume:10}));
const data={asOf:rows[3].date,calendar:'same',source:'same',series:{NDX:{priceBasis:'index_close',status:'ok',rows}}};
const diff=prior=>comparePatternInputs(prior,data,'NDX',rows[2].date);
test('input comparison stops at the previous checkpoint, even if later prices differ',()=>{
 const x=structuredClone(data);x.series.NDX.rows[3].close=80;
 assert.deepEqual(diff(x),{through:rows[2].date,previous:3,current:3,differences:[],firstAvailableVerified:false});
});
test('missing, inserted, and revised observations do not cancel each other',()=>{
 const x=structuredClone(data);
 x.series.NDX.rows[0].date='2023-12-29';
 Object.assign(x.series.NDX.rows[1],{high:120,close:99,volume:0});
 assert.deepEqual(diff(x).differences.map(v=>v.changed),[['removed'],['added'],['high','close','volume']]);
});
test('a different source, newer vintage or missing checkpoint blocks comparison',()=>{
 for(const patch of [{calendar:'other'},{source:'other'},{asOf:'2024-01-05'},{series:{}}])assert.throws(()=>diff({...data,...patch}));
 const x=structuredClone(data);x.series.NDX.rows.splice(2,1);
 assert.throws(()=>diff(x),/기록일/);
});

import {patternReplayCapacity} from '../src/analysis/phase2-pattern-replay.mjs';
test('full tracking archive never suggests a date that cannot be appended',()=>{
 const dates=rows.map(r=>r.date);
 const plan=used=>patternReplayCapacity(rows,dates[0],dates[3],used);
 assert.deepEqual(plan(30),{start:0,end:3,requested:3,remaining:0,lastAllowed:null});
 assert.equal(plan(29).lastAllowed,dates[1]);
 assert.equal(plan(27).lastAllowed,dates[3]);
 assert.equal(plan(0).lastAllowed,dates[3]);
 for(const bad of [-1,31,2.5])assert.throws(()=>plan(bad));
 assert.throws(()=>patternReplayCapacity(rows,dates[0],dates[0],1));
});

import {patternGapPlan} from '../src/analysis/phase2-pattern-replay.mjs';
const saved=(...indices)=>indices.map(i=>({queryEnd:rows[i].date}));
test('gap preview counts only interior observations from the supplied file',()=>{
 assert.deepEqual(patternGapPlan(rows,saved(0,2)),{start:0,end:2,missing:[rows[1].date],remaining:29});
 assert.deepEqual(patternGapPlan(rows,saved(1)).missing,[]);
 assert.deepEqual(patternGapPlan([rows[0],rows[2],rows[3]],saved(0,2)).missing,[]);
});
test('gap preview rejects lost checkpoints, duplicate dates and out of order observations',()=>{
 assert.throws(()=>patternGapPlan([rows[0],rows[3]],saved(0,2,3)),/시세/);
 for(const input of [[rows[0],rows[0],rows[3]],[rows[0],rows[2],rows[1],rows[3]]])
  assert.throws(()=>patternGapPlan(input,saved(0,3)),/순서/);
});
test('gap preview leaves the full archive intact even when an earlier date is available',()=>{
 const input=Array.from({length:32},(_,i)=>({date:String(i).padStart(2,'0')}));
 const history=input.filter((_,i)=>i!==1).map(x=>({queryEnd:x.date}));
 const plan=patternGapPlan(input,history);
 assert.equal(plan.remaining,0);
 assert.deepEqual(plan.missing,['01']);
 assert.equal(history.length,31);
});

import {replayPatternDates} from '../src/analysis/phase2-pattern-replay.mjs';
import {makePatternArchive,validatePatternArchive,freezePatternSnapshot} from '../src/analysis/phase2-pattern-tracking.mjs';
import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';
import {patternSearchFrom} from '../src/analysis/phase2-pattern-window.mjs';
import {buildTechnicalFeatures,RESEARCH_MA_PERIODS,REQUESTED_MA_PERIODS} from '../src/analysis/technical-patterns.mjs';

test('20-5 sparse replay is atomic, preserves prior scores and distinguishes replay dates on restore',async()=>{
 const prices=Array.from({length:510},(_,i)=>{
  const close=100+Math.sin(i/4);
  return {date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),open:close,high:close+1,low:close-1,close};
 });
 const source='Yahoo Finance unofficial chart endpoint',priceBasis='index_close';
 const input={source,asOf:prices.at(-1).date,series:{NDX:{status:'ok',priceBasis,rows:prices}}};
 const config={ticker:'NDX',priceBasis,window:5,horizon:5,caseCount:3,method:'price',maProfile:'requested',lookback:40,threshold:10,distanceLimit:8,source};
 const snapshot=i=>{
  const asOf=prices[i].date;
  const features=buildTechnicalFeatures(prices.slice(0,i+1),{includeVolume:false,maPeriods:RESEARCH_MA_PERIODS});
  return freezePatternSnapshot(prepareResearchView(input,'NDX',{asOf,queryEnd:asOf,features,window:5,horizon:5,method:'price',
   searchFrom:patternSearchFrom(asOf,40),displayCount:3,crashThresholdPct:10,maPeriods:REQUESTED_MA_PERIODS}),config);
 };
 const base=snapshot(503),last=snapshot(507),later=snapshot(509);
 const full=await replayPatternDates(input,makePatternArchive(base,[],[]),last);
 const sparse=structuredClone(full);
 for(const key of ['checkpoints','fixedHistory','replayHistory'])sparse[key]=full[key].filter((_,i)=>i%2);
 const original=structuredClone(sparse);
 const fill=(end,progress)=>replayPatternDates(input,sparse,end,progress,{gapsOnly:true});
 await assert.rejects(fill(last,i=>{if(i===3)throw Error('cancel');}),/cancel/);
 await assert.rejects(fill(base),/마지막 기록일/);
 const restored=await fill(last);
 assert.deepEqual(await fill(later),restored);
 assert.deepEqual(sparse,original);
 assert.deepEqual(restored.fixedHistory,full.fixedHistory);
 assert.deepEqual(restored.checkpoints,full.checkpoints);
 assert.deepEqual(restored.replayHistory.map(x=>x.mode),['gap','batch','gap','batch']);
 assert.deepEqual(validatePatternArchive(JSON.parse(JSON.stringify(restored))),restored);
 const extended=await replayPatternDates(input,restored,later);
 assert.deepEqual(extended.replayHistory.slice(0,4),restored.replayHistory);
 await assert.rejects(replayPatternDates(input,restored,last,undefined,{gapsOnly:true}),/없습니다/);
 const [a,b]=restored.replayHistory;
 for(const replayHistory of [[],[a,a],[b,a],[{...a,mode:'live'}],[{...a,queryEnd:last.queryEnd}],[{...a,queryEnd:base.queryEnd}]])
  assert.throws(()=>validatePatternArchive({...restored,replayHistory}),/재계산/);
});
