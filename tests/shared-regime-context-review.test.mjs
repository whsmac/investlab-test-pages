import test from 'node:test';import assert from 'node:assert/strict';
import {reviewRegimeContext,REGIME_REVIEW_FORMAT,combineRegimeProducerPackets} from '../src/analysis/shared-regime-context-review.mjs';
const e={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]};
const ref={format:'INVESTLAB_RESEARCH_SCENARIO_REFERENCE_V1',ticker:'NDX',asOf:'2024-01-10',horizon:20,model:'A',historicalMedianPct:5,matchCount:20,sample:true};
const c={format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:'case-a',version:1,modelId:'A',modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),baseDate:'2024-01-02',targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',baseClose:100,predictedClose:110,observedClose:105,baseAvailableAt:'2024-01-02T21:00:00Z',targetAvailableAt:'2024-01-12T21:00:00Z',baseSourceRef:'fixture',targetSourceRef:'fixture'}};
const fixture=()=>({format:REGIME_REVIEW_FORMAT,events:[e],references:[{module:'09',reference:ref},{module:'10',reference:{...ref,ticker:'SPX'}}],cases:[c]});
const opt={asOf:'2024-01-16T00:00:00Z',consent:true};
test('same index and near dates only; source and actual regime unknown',()=>{const r=reviewRegimeContext(fixture(),opt),x=r.rows[0];assert.equal(x.relatedRefs.length,1);assert.equal(x.relatedRefs[0].timing,'before-observation');assert.equal(x.relatedRefs[0].availableAtEvent,null);assert.equal(x.relatedCases[0].errorPctPoints,5);assert.equal(x.relatedCases[0].confirmationAfterTarget,true);assert.equal(x.actualRegime,null);assert.equal(x.actualProbability,null);assert.deepEqual(r.notices,[]);});
test('duplicate, non-synthetic, future, and unauthorized packets withheld',()=>{for(const patch of [{references:[{module:'09',reference:ref},{module:'09',reference:ref}]},{references:[{module:'09',reference:{...ref,sample:false}}]},{references:[{module:'10',reference:{...ref,asOf:'2024-02-01'}}]},{cases:[c,c]}])assert.throws(()=>reviewRegimeContext({...fixture(),...patch},opt));assert.throws(()=>reviewRegimeContext(fixture(),{...opt,consent:false}));});

const pattern=(patch={})=>({sample:true,packet:{format:'INVESTLAB_PATTERN_CASE_LOCAL_V1',case:{ticker:'NDX',queryStart:'2024-01-02',queryEnd:'2024-01-12',searchFrom:'2000-01-01',horizon:20,matchCount:5,selected:{rank:2,start:'2018-11-02',end:'2018-11-12',outcomeEnd:'2018-12-10',distancePct:1.25,forwardReturnPct:-8,maxDrawdownPct:-10},calendar:['month-start','month-end','quarter-end','year-end'].map(id=>({id,referenceCount:5,medianDifferencePctPoints:null,currentCount:1})),context:null,...patch}}});
test('legacy packets retain existing references and show no exact pattern',()=>{const x=reviewRegimeContext(fixture(),opt).rows[0];assert.deepEqual(x.relatedPatterns,[]);assert.equal(x.relatedCases[0].packet.case.seriesId,'case-a');});
test('exact pattern dates, rank, outcome and no independent verification',()=>{const p=pattern(),x=reviewRegimeContext({...fixture(),patternCases:[p]},opt).rows[0];assert.equal(x.relatedPatterns.length,1);const r=x.relatedPatterns[0];assert.deepEqual(r.packet.case,p.packet.case);assert.equal(r.timing,'same-or-between-dates');assert.equal(r.availableAtEvent,null);assert.equal(r.sourceVerified,false);assert.equal(r.modelEligible,false);assert.equal(x.actualProbability,null);});
test('index and comparison-end proximity required; historical outcome is not event date',()=>{const x=reviewRegimeContext({...fixture(),patternCases:[pattern({ticker:'SPX'}),pattern({queryEnd:'2024-01-04'}),pattern({queryEnd:'2024-01-05'})]},opt).rows[0];assert.equal(x.relatedPatterns.length,1);assert.equal(x.relatedPatterns[0].packet.case.queryEnd,'2024-01-05');assert.equal(x.relatedPatterns[0].timing,'before-observation');});
test('post-confirmation comparison window is flagged and never assumed available then',()=>{const x=reviewRegimeContext({...fixture(),patternCases:[pattern({queryEnd:'2024-01-16'})]},opt).rows[0].relatedPatterns[0];assert.equal(x.timing,'after-confirmation');assert.equal(x.availableAtEvent,null);});
for(const [name,make] of [
 ['non-array',()=>null],['over cap',()=>Array.from({length:51},()=>pattern())],['undeclared sample',()=>[pattern().packet]],['non-synthetic declaration',()=>[{...pattern(),sample:false}]],['extra wrapper',()=>[{...pattern(),privateAccount:'X'}]],['duplicate',()=>[pattern(),pattern()]],['conflicting duplicate',()=>[pattern(),pattern({selected:{...pattern().packet.case.selected,forwardReturnPct:99}})]],['pre-2000 search',()=>[pattern({searchFrom:'1999-12-31'})]],['future query end',()=>[pattern({queryEnd:'2024-01-17'})]],['invalid rank',()=>[pattern({selected:{...pattern().packet.case.selected,rank:6}})]],['overlapping outcome',()=>[pattern({selected:{...pattern().packet.case.selected,outcomeEnd:'2024-01-02'}})]],['private field',()=>[pattern({shares:1})]]
])test('reject '+name,()=>assert.throws(()=>reviewRegimeContext({...fixture(),patternCases:make()},opt)));
test('different historical spans are not collapsed; no notices emitted',()=>{const p=pattern(),q=pattern({selected:{...p.packet.case.selected,rank:3,start:'2017-11-02',end:'2017-11-12',outcomeEnd:'2017-12-10'}});const r=reviewRegimeContext({...fixture(),patternCases:[p,q]},opt);assert.equal(r.rows[0].relatedPatterns.length,2);assert.equal(r.actualAlertsEnabled,false);assert.deepEqual(r.notices,[]);});

import {captureForecastReferences} from '../src/analysis/phase2-forecast-references.mjs';
import {emptyNotebook,appendNotebook} from '../src/analysis/phase2-event-notebook.mjs';
const longPacket=(patch={})=>{const context={id:'long-fixture',ticker:'NDX',baseDate:'2024-01-12',months:24,cutoff:'2024-01-12T20:00:00Z',indexAssumptions:{optimistic:10,base:3,pessimistic:-10},...patch};
const event={id:'event',ticker:context.ticker,date:'2020-03-01'};
const first={researchId:'study',version:1,action:'create',recordedAt:'2024-01-01T00:00:00Z',event,title:'synthetic study',reason:'initial',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/initial',sourceVersion:'v1',publishedAt:'2023-12-01T00:00:00Z',availableAt:'2023-12-02T00:00:00Z',claim:'synthetic test',stance:'supports'}],relatedId:null};
const nb=appendNotebook(emptyNotebook(),first,opt),choices=[{researchId:'study',version:1,disposition:'used',impact:'downward',reason:'synthetic fixture'}];return {sample:true,packet:captureForecastReferences(context,choices,nb,opt)};};
test('legacy optional pattern and generic 10 references unchanged',()=>{const v=reviewRegimeContext({...fixture(),patternCases:[pattern()]},opt).rows[0];assert.equal(v.relatedPatterns.length,1);assert.deepEqual(v.relatedLongScenarios,[]);});
test('existing 10 archive validated and exact scenario month/assumption/choice retained, not actual forecast',()=>{const p=longPacket(),v=reviewRegimeContext({...fixture(),patternCases:[pattern()],longScenarios:[p]},opt).rows[0];const r=v.relatedLongScenarios[0];assert.deepEqual(r.packet,p.packet);assert.equal(r.context.months,24);assert.equal(r.rows[0].version,1);assert.equal(r.rows[0].status,'not-compared');assert.equal(r.actualForecast,false);assert.equal(r.availableAtEvent,null);assert.equal(r.independentSourceVerified,false);assert.equal(v.relatedPatterns.length,1);});
test('same index and near base only; distinct scenarios and horizons retained',()=>{const r=reviewRegimeContext({...fixture(),longScenarios:[longPacket({ticker:'SPX'}),longPacket({id:'out',baseDate:'2024-01-04',cutoff:'2024-01-04T20:00:00Z'}),longPacket({id:'near',baseDate:'2024-01-05',cutoff:'2024-01-05T20:00:00Z',months:3}),longPacket({id:'after',baseDate:'2024-01-16',cutoff:'2024-01-16T00:00:00Z',months:36})]},opt).rows[0].relatedLongScenarios;assert.deepEqual(r.map(x=>[x.context.id,x.timing]),[['near','before-observation'],['after','after-confirmation']]);});
for(const [name,make] of [['null',()=>null],['over cap',()=>Array.from({length:13},()=>longPacket())],['undeclared synthetic',()=>[longPacket().packet]],['real declaration',()=>[{...longPacket(),sample:false}]],['duplicate',()=>[longPacket(),longPacket()]],['same id conflict',()=>[longPacket(),longPacket({months:36})]],['unknown wrapper',()=>[{...longPacket(),account:'X'}]],['wrong format',()=>[{sample:true,packet:{format:'x'}}]],['unexpected packet field',()=>[{sample:true,packet:{...longPacket().packet,account:'X'}}]],['invalid scenario shape',()=>[{sample:true,packet:{...longPacket().packet,context:{...longPacket().packet.context,months:21}}}]],['future cutoff',()=>[{sample:true,packet:{...longPacket().packet,context:{...longPacket().packet.context,baseDate:'2024-02-01',cutoff:'2024-02-01T20:00:00Z'}}}]]])test('reject long scenario '+name,()=>assert.throws(()=>reviewRegimeContext({...fixture(),longScenarios:make()},opt)));
test('unknown root field remains rejected',()=>assert.throws(()=>reviewRegimeContext({...fixture(),longScenarios:[],secret:'X'},opt)));

test('individual producer packets combine without inventing or modifying source metadata',()=>{const p=pattern(),l=longPacket(),raw=[e,c,p.packet,l.packet],out=combineRegimeProducerPackets(raw,{consent:true});assert.deepEqual(out.patternCases,[p]);assert.deepEqual(out.longScenarios,[l]);assert.deepEqual(out.events,[e]);assert.deepEqual(out.cases,[c]);const row=reviewRegimeContext(out,opt).rows[0];assert.equal(row.relatedPatterns.length,1);assert.equal(row.relatedCases.length,1);assert.equal(row.relatedLongScenarios.length,1);assert.equal(row.actualProbability,null);assert.deepEqual(combineRegimeProducerPackets([fixture()],{consent:true}),fixture());});
test('individual file gates reject mixed bundle, unknown type, no event, duplicate source and absent consent',()=>{for(const packets of [[fixture(),e],[{}],[c],[e,fixture()]])assert.throws(()=>combineRegimeProducerPackets(packets,{consent:true}));assert.throws(()=>combineRegimeProducerPackets([e],{}));assert.throws(()=>reviewRegimeContext(combineRegimeProducerPackets([e,c,c],{consent:true}),opt));});
test('25-55 linked reference dates do not imply earlier availability of a result',()=>{
 const p=structuredClone(fixture());
 p.cases[0].case.targetAvailableAt='2024-01-16T00:00:00Z';
 const run=()=>reviewRegimeContext(p,opt).rows[0];
 const x=run(),y=x.relatedCases[0];
 assert.deepEqual(x.contextTiming,{before:1,during:0,after:0});
 assert.equal(y.recordPhase,'before');assert.equal(y.outcomePhase,'after');
 assert.equal(y.availableAtEvent,null);assert.equal(x.trendReversalVerified,false);
 p.cases[0].case.mode='historical-simulation';
 assert.equal(run().relatedCases[0].recordPhase,'simulation');
});
test('25-55 both date boundaries are inside the observation-to-confirmation window',()=>{
 for(const [date,phase] of [['2024-01-11','before'],['2024-01-12','during'],['2024-01-15','during'],['2024-01-16','after']]){
  const p=structuredClone(fixture());p.references[0].reference.asOf=date;
  const x=reviewRegimeContext(p,opt).rows[0];
  assert.equal(x.contextTiming[phase],1);
  assert.equal(Object.values(x.contextTiming).reduce((a,b)=>a+b),1);
  assert.equal(x.relatedRefs[0].availableAtEvent,null);
 }
});

const second=(changes={})=>({...c,case:{...c.case,seriesId:'case-b',modelId:'B',predictedClose:99,...changes}});
const compare=(...cases)=>reviewRegimeContext({...fixture(),cases},opt).rows[0].forecastResults;
test('25-60 same instant across offsets compares signed errors in stable model order',()=>{
 const b=second({issuedAt:'2024-01-03T07:00:00+09:00'});
 const [g]=compare(b,c);
 assert.deepEqual(compare(c,b),[g]);
 assert.deepEqual(g.models.map(x=>[x.modelId,x.errorPctPoints,x.directionMatch]),[['A',5,true],['B',-6,false]]);
 assert.equal(g.rankingAllowed,false);assert.equal(g.outcomePhase,'during');
});
test('25-60 never pool different issue times, input cutoffs or simulations',()=>{
 for(const change of [{mode:'historical-simulation'},{issuedAt:'2024-01-02T21:30:00Z'},{inputAvailableThrough:'2024-01-02T21:10:00Z'}])
  assert.deepEqual(compare(c,second(change)),[]);
});
test('25-60 hold the complete comparison on conflicting vintages or multiple model versions',()=>{
 for(const change of [{targetSourceRef:'other'},{baseClose:101},{observedClose:106},{targetAvailableAt:'2024-01-15T00:00:00Z'}]){
  const [g]=compare(c,second(change));assert.equal(g.status,'observation-conflict');assert.equal(g.actualReturnPct,null);assert.deepEqual(g.models,[]);
 }
 const third=second({seriesId:'case-c',version:2});
 assert.equal(compare(c,second(),third)[0].status,'multiple-versions');
 assert.equal(reviewRegimeContext({...fixture(),cases:[c,second(),third]},opt).rows[0].relatedCases.length,3);
});
test('25-60 no nonfinite comparison when a supplied base is too small',()=>{
 const [g]=compare({...c,case:{...c.case,baseClose:Number.MIN_VALUE}},second({baseClose:Number.MIN_VALUE}));
 assert.equal(g.status,'nonfinite');assert.deepEqual(g.models,[]);
});
test('separate same-day delayed records from pre-event issue-time matches',()=>{
 const [g]=compare(c,second({recordedAt:'2024-01-03T07:01:00+09:00'}));
 assert.equal(g.preEventAtIssueCount,1);
 assert.deepEqual(g.models.map(x=>[x.recordPhase,x.atIssue,x.delaySeconds]),[['before',true,0],['before',false,60]]);
 assert.equal(compare(c,second({recordedAt:'2024-01-03T07:00:00+09:00'}))[0].preEventAtIssueCount,2);
 const [sim]=compare({...c,case:{...c.case,mode:'historical-simulation'}},second({mode:'historical-simulation'}));
 assert.equal(sim.preEventAtIssueCount,null);
 assert.ok(sim.models.every(m=>!m.atIssue&&m.delaySeconds===null));
 assert.equal(compare(c,second({observedClose:109}))[0].preEventAtIssueCount,null);
});

test('25-55 compare 09 and 10 only within the same research condition, without pooling samples',()=>{
 const run=patch=>reviewRegimeContext({...fixture(),references:[{module:'10',reference:{...ref,...patch}},{module:'09',reference:ref}]},opt).rows[0];
 const equal=run({});
 assert.equal(equal.referencePairs.length,1);
 assert.equal(equal.referencePairs[0].status,'same-summary');
 assert.equal(equal.referencePairs[0].independenceVerified,false);
 assert.equal(equal.trendReversalVerified,false);
 for(const patch of [{ticker:'SPX'},{asOf:'2024-01-11'},{horizon:63},{model:'B'}])assert.deepEqual(run(patch).referencePairs,[]);
 const changed=run({matchCount:21,historicalMedianPct:5.0001});
 assert.equal(changed.referencePairs[0].status,'conflict');
 assert.ok(changed.referencePairs[0].medianDiffers&&changed.referencePairs[0].countDiffers);
 assert.equal(changed.relatedRefs.length,2);
 assert.equal(changed.actualRegime,null);
});
