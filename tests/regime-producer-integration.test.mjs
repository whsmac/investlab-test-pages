import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTechnicalFeatures,compareTechnicalPatterns} from '../src/analysis/technical-patterns.mjs';
import {makePatternCase} from '../src/analysis/pattern-knowledge-case.mjs';
import {emptyNotebook,appendNotebook} from '../src/analysis/phase2-event-notebook.mjs';
import {captureForecastReferences} from '../src/analysis/phase2-forecast-references.mjs';
import {makeForecastCase} from '../src/analysis/forecast-knowledge-case.mjs';
import {combineRegimeProducerPackets,reviewRegimeContext} from '../src/analysis/shared-regime-context-review.mjs';

const opts={asOf:'2024-01-16T00:00:00Z',consent:true};
const ticker='NDX',targetDate='2024-01-12',baseDate='2024-01-02';
const e={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]};

import {patternReopenLink,parsePatternReopen,preparePatternReopen,findReopenedPattern} from '../src/analysis/pattern-reopen-context.mjs';
import {patternSearchFrom} from '../src/analysis/phase2-pattern-window.mjs';

function patternData(){
 const rows=[];
 for(let d=new Date('2018-01-01');d.toISOString().slice(0,10)<=targetDate;d.setUTCDate(d.getUTCDate()+1)){
  if(d.getUTCDay()%6===0)continue;
  rows.push({date:d.toISOString().slice(0,10),close:100+10*Math.sin(rows.length/11)+rows.length/30});
 }
 const features=buildTechnicalFeatures(rows),searchFrom=patternSearchFrom(targetDate,5);
 const search=maxMatches=>compareTechnicalPatterns(features,{asOf:targetDate,queryEnd:targetDate,priceBasis:'index_close',window:20,horizon:20,maxMatches,minMatches:3,method:'price',searchFrom});
 return {rows,search,searchFrom};
}
function pattern(){
 const {rows,search,searchFrom}=patternData();
 return makePatternCase(search(5),rows,{...opts,ticker,searchFrom}).packet;
}
function scenario(){
 const evidence=[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/test',sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:'2024-01-02T00:00:00Z',claim:'synthetic',stance:'supports'}];
 const notebook=appendNotebook(emptyNotebook(),{researchId:'study',version:1,action:'create',recordedAt:'2024-01-03T00:00:00Z',event:{id:'event',ticker,date:'2020-03-01'},title:'synthetic study',reason:'initial',evidence,relatedId:null},opts);
 const context={id:'scenario',ticker,baseDate:'2024-01-10',months:3,cutoff:'2024-01-10T20:00:00Z',indexAssumptions:{optimistic:10,base:3,pessimistic:-10}};
 return captureForecastReferences(context,[{researchId:'study',version:1,disposition:'used',impact:'downward',reason:'synthetic test'}],notebook,opts);
}
function forecast(modelId,value){
 const issuedAt=baseDate+'T22:00:00Z',inputAvailableThrough=baseDate+'T21:00:00Z',seriesId='series-'+modelId;
 const forecasts=[{seriesId,version:1,revisionOf:null,ticker,modelId,modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:targetDate,value}]}];
 const observations=[{ticker,date:baseDate,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'},{ticker,date:targetDate,close:105,availableAt:targetDate+'T21:00:00Z',sourceRef:'fixture'}];
 return makeForecastCase({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations},{...opts,seriesId,version:1}).packet;
}
test('25-60 native 09, 10 and 12 exports round-trip through a common 11 event without rewriting source files',()=>{
 const files=[e,pattern(),scenario(),forecast('A',110),forecast('B',99)];
 const saved=JSON.stringify(files);
 const load=arr=>reviewRegimeContext(combineRegimeProducerPackets(arr,opts),opts).rows[0];
 const row=load(JSON.parse(saved));
 assert.deepEqual(row.relatedPatterns[0].packet,files[1]);
 assert.deepEqual(row.relatedLongScenarios[0].packet,files[2]);
 assert.deepEqual(row.relatedCases.map(x=>x.packet),files.slice(3));
 assert.deepEqual(row.forecastResults[0].models.map(x=>x.errorPctPoints),[5,-6]);
 assert.deepEqual(load([...files].reverse()).forecastResults,row.forecastResults);
 assert.equal(JSON.stringify(files),saved);
 assert.equal(row.actualProbability,null);
 assert.throws(()=>load([...files,files[1]]));
});

test('25-60 sixth native match can be recovered by coordinates without transmitting its price or rank',()=>{
 const {rows,search,searchFrom}=patternData();
 const packet=makePatternCase(search(20),rows,{...opts,ticker,searchFrom,caseIndex:5}).packet;
 const context=reviewRegimeContext(combineRegimeProducerPackets([e,packet],opts),opts).rows[0];
 const link=patternReopenLink(context.relatedPatterns[0].packet,opts);
 assert.doesNotMatch(link,/rank|price|distance|return|matchCount/i);
 const coords=parsePatternReopen(link.slice(link.indexOf('#')));
 const prep=preparePatternReopen(rows,coords);
 assert.equal(prep.lookback,5);assert.equal(prep.range.length,20);
 assert.equal(findReopenedPattern(search(5),coords,{ticker,searchFrom}).coordinateMatch,false);
 const hit=findReopenedPattern(search(20),coords,{ticker,searchFrom});
 assert.equal(hit.index,5);assert.equal(hit.sameOriginalVerified,false);
});
