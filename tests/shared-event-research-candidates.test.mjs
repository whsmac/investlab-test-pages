import test from 'node:test';import assert from 'node:assert/strict';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
import {SHARED_DEMO_FORMAT} from '../src/analysis/shared-knowledge-lookup.mjs';
import {selectEventResearchCandidates} from '../src/analysis/shared-event-research-candidates.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const event={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]};
function fixture(){let records=[];const add=(n,at,patch={})=>{records=appendDemoShared(records,{request_id:id(n+100),entry_kind:'research',title:'합성 시장자료 '+n,body:'주봉 연구',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[],...patch},{id:id(n),author:'A',now:at,consent:true}).records;};
 add(1,'2024-01-11T00:00:00Z');add(2,'2024-01-13T00:00:00Z',{entry_kind:'feedback',parent_ids:[id(1)],body:'이동평균 반론'});
 add(3,'2024-01-15T16:00:00Z',{ticker:null});add(4,'2024-01-12T00:00:00Z',{ticker:'SPX'});add(5,'2024-01-12T00:00:00Z',{topic:'rates',body:'금리 연구'});add(6,'2024-01-20T00:00:00Z');add(7,'2023-12-01T00:00:00Z');add(8,'2024-01-12T01:00:00Z',{published_date:'2024-02-01'});return {format:SHARED_DEMO_FORMAT,records};}
const opt={asOf:'2024-01-16T00:00:00Z',consent:true,eventKey:'NDX|MA-2024-01-12|weekly_above'};
test('candidate relevance, cutoff, timing and shared origins; no cause or stance inferred',()=>{const r=selectEventResearchCandidates([event],fixture(),opt);assert.equal(r.total,3);assert.deepEqual(new Set(r.candidates.map(x=>x.entryId)),new Set([id(1),id(2),id(3)]));assert.equal(r.candidates.find(x=>x.entryId===id(1)).timing,'before-observation');assert.equal(r.candidates.find(x=>x.entryId===id(3)).timing,'after-confirmation');assert.equal(r.rootGroups.find(g=>g.rootId===id(1)).entryIds.length,2);assert.equal(r.independentlyVerified,false);assert.equal(r.causalityVerified,false);assert.ok(r.candidates.every(x=>x.stance===null&&x.modelEligible===false));});
test('explicit consent and known event, legal limits required',()=>{for(const x of [{consent:false},{eventKey:'missing'},{windowDays:0},{limit:1}])assert.throws(()=>selectEventResearchCandidates([event],fixture(),{...opt,...x}));});

test('25-50 page selection can reach an event beyond the original 100-row lookup',()=>{
 const events=Array.from({length:55},(_,i)=>{
  const date=new Date(Date.parse(event.last_observation)-(54-i)*86400000).toISOString().slice(0,10);
  return {id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'};
 });
 const packets=['NDX','SPX'].map(ticker=>({...event,ticker,mode:'decline',events}));
 const options={...opt,days:90,eventKey:'NDX|'+events[0].id+'|decline'};
 assert.throws(()=>selectEventResearchCandidates(packets,fixture(),{...options,eventOffset:60}));
 assert.doesNotThrow(()=>selectEventResearchCandidates(packets,fixture(),{...options,eventOffset:90}));
});
