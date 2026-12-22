import test from 'node:test';
import assert from 'node:assert/strict';
import {patternEvidenceFilter} from '../src/analysis/phase2-pattern-evidence-filter.mjs';
import {compareAdvancedPatternFactors} from '../src/analysis/phase2-advanced-pattern-factors.mjs';
import {buildTechnicalFeatures} from '../src/analysis/technical-patterns.mjs';
const date=i=>new Date(Date.UTC(2024,0,i)).toISOString().slice(0,10);
const features=Array.from({length:180},(_,i)=>({date:date(i+1),close:100+i}));
const common=i=>({sourceId:'CFTC',observationDate:date(i),publishedAt:date(i)+'T11:00:00Z',availableAt:date(i)+'T12:00:00Z',firstAvailableVerified:true,evidenceRef:'test'});
const obs=i=>({...common(i),sourceId:'macro',seriesId:'I13',versionId:'v'+i,value:i});
const risk=records=>({format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId:'macro',unit:'points',maxAgeDays:7}],records});
const pos=(root,i)=>({...common(i),root,category:'asset-manager',scope:'futures-only',long:root==='ES'?100-i+100:i,short:10});
const pair=i=>[pos('NQ',i),pos('ES',i)];
const derivatives=positions=>({format:'INVESTLAB_DERIVATIVES_LOCAL_V1',positions,futures:[],volatility:[]});
const macro=records=>patternEvidenceFilter(features,['macro'],{consent:true,risk:risk(records)})(date(3),date(9));
const flow=positions=>patternEvidenceFilter(features,['derivatives'],{consent:true,derivatives:derivatives(positions)})(date(3),date(9));
test('midnight release, unverified and late rows cannot alter previous window',()=>{
 const r=macro([obs(1),obs(6),{...obs(7),availableAt:date(9)+'T00:00:00Z',value:-10},{...obs(8),firstAvailableVerified:false,value:-9}]);
 assert.equal(r.key,'1');assert.equal(r.items[0].to,date(6));
});
test('revision alone is not a new observation and a later version cannot rewrite earlier evidence',()=>{
 const revision={...obs(1),versionId:'rev',availableAt:date(5)+'T12:00:00Z',value:100};
 assert.equal(macro([obs(1),revision]).reason,'reused');
 assert.equal(macro([obs(1),revision,obs(7)]).key,'1');
 assert.equal(macro([obs(1),obs(7),{...obs(7),versionId:'late',value:-1,availableAt:date(8)+'T12:00:00Z'}]).key,'-1');
});
test('null, ambiguous and stale latest evidence never revert to older values',()=>{
 assert.equal(macro([obs(1),obs(6),{...obs(7),value:null}]).reason,'missing');
 assert.equal(macro([obs(1),obs(7),{...obs(7),versionId:'tie'}]).reason,'missing');
 assert.equal(macro([obs(-20),obs(7)]).reason,'missing');
});
test('paired ES and NQ, asset manager futures only, no options or other source',()=>{
 const good=[...pair(1),...pair(6)];
 assert.equal(flow(good).key,'-1|1');
 for(const change of [{sourceId:'other'},{scope:'futures-options-combined'},{category:'dealer'},{long:null},{firstAvailableVerified:false}]){
  assert.ok(flow([...good.slice(0,-1),{...good.at(-1),...change}]).reason);
 }
 assert.equal(flow([...good,pos('NQ',8)]).reason,'asynchronous');
 assert.equal(flow(pair(1)).reason,'reused');
});
test('joint direction filter precedes top N and excludes missing history without changing price weight',()=>{
 const days=Array.from({length:33},(_,i)=>i*5+16);
 const evidence={consent:true,risk:risk(days.map(obs)),derivatives:derivatives(days.flatMap(pair))};
 const opt={window:15,horizon:5,maxMatches:5,minMatches:3,priceBasis:'index_close',asOf:date(180),evidence};
 const run=()=>compareAdvancedPatternFactors(buildTechnicalFeatures(features),['macro','derivatives','price'],opt);
 const r=run();assert.ok(r.matchCount>0&&r.excludedEvidence.missing>0);assert.equal(r.weights.price,1);
 for(const m of r.matches){assert.equal(m.evidence.length,3);assert.ok(m.outcomeEnd<r.queryStart);assert.ok(m.evidence.every(x=>x.to<m.end&&x.from<m.start));}
 evidence.consent=false;assert.throws(run,/동의/);
});
test('endpoint diagnostic distinguishes stale, missing, conflicting and unverified',()=>{
 const stale=macro([obs(-20),obs(6)]).detail;
 assert.deepEqual([stale.endpoint,stale.issue,stale.maxAgeDays],['start','stale',7]);
 assert.equal(macro([{...obs(1),firstAvailableVerified:false}]).detail.issue,'unverified');
 assert.equal(macro([obs(1),{...obs(6),value:null}]).detail.issue,'missing-value');
 assert.equal(macro([obs(1),obs(6),{...obs(6),value:8}]).detail.issue,'conflicting-version');
 assert.equal(macro([obs(1),obs(6),{...obs(6),versionId:'alt'}]).detail.issue,'ambiguous-latest');
});
test('future releases cannot change absence diagnostics or supply an event timestamp',()=>{
 assert.deepEqual(macro([]),macro([{...obs(11),firstAvailableVerified:false},obs(14)]));
 assert.equal(macro([obs(1)]).detail.issue,'same');
 assert.equal(macro([obs(1),{...obs(1),versionId:'rev',availableAt:obs(5).availableAt}]).detail.issue,'revision');
 const x=macro([obs(1),{...obs(5),availableAt:obs(7).availableAt}]).items[0];
 assert.equal(x.toPublished,obs(5).publishedAt);assert.equal(x.toAvailable,obs(7).availableAt);
});
test('all declared macro indicators required by default, explicit subset only',()=>{
 const packet=risk([obs(1),obs(6)]);
 packet.bindings.push({seriesId:'I01',sourceId:'m2',unit:'USD',maxAgeDays:45});
 const run=macroSelection=>patternEvidenceFilter(features,['macro'],{risk:packet,consent:true,macroSelection})(date(3),date(9));
 assert.equal(run().detail.label,'M2 통화량');
 assert.deepEqual(run(['I13']).items.map(x=>x.source),['macro']);
 assert.equal(run(['I01']).reason,'missing');
 for(const x of [[],null,['I13','I13'],['I13','I02'],['I10']])assert.throws(()=>run(x),/선택/);
 assert.equal(run().reason,'missing');
});
