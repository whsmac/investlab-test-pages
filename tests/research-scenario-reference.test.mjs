import test from 'node:test';import assert from 'node:assert/strict';import {researchReference,validateResearchReference,manualTerminalAssumption} from '../src/analysis/research-scenario-reference.mjs';
const snapshot={ticker:'NDX',asOf:'2024-01-05',periods:[{id:'short',horizon:20,models:[{id:'A',terminal:-10,count:25}]}],technical:{terminal:3,count:20}};
test('export only narrow historical reference, require rights for non-sample',()=>{assert.throws(()=>researchReference(snapshot,'short','A'));const r=researchReference(snapshot,'short','A',{sample:true});assert.equal(r.historicalMedianPct,-10);assert.equal(r.sample,true);assert.throws(()=>validateResearchReference({...r,account:'secret'}));assert.throws(()=>validateResearchReference({...r,matchCount:19}));});
test('manual asset assumption is independent of index reference',()=>{assert.equal(manualTerminalAssumption({ticker:'TQQQ',baseUsd:100,assumedPct:-20}).terminalUsd,80);assert.throws(()=>manualTerminalAssumption({ticker:'NDX',baseUsd:100,assumedPct:-20}));assert.throws(()=>manualTerminalAssumption({ticker:'TSLA',baseUsd:100,assumedPct:null}));});

test('887 reference dates are bounded by the research start and explicit review date',()=>{const r=researchReference(snapshot,'short','A',{sample:true});assert.equal(validateResearchReference(r,{asOf:'2024-01-05'}).asOf,r.asOf);for(const asOf of ['1999-12-31','2024-01-04','2024-02-30'])assert.throws(()=>validateResearchReference(r,{asOf}));for(const d of ['1999-12-31','2024-01-06','2024-02-30'])assert.throws(()=>validateResearchReference({...r,asOf:d},{asOf:'2024-01-05'}));assert.equal(validateResearchReference({...r,asOf:'2000-01-01'},{asOf:'2024-01-05'}).asOf,'2000-01-01');});
import {terminalUsdText} from '../src/analysis/research-scenario-reference.mjs';
test('terminal price in review and confirmation preserves the applied value',()=>{
 for(const [n,s] of [[0,'0.00'],[120,'120.00'],[1.1,'1.10'],[.001,'0.001'],[100.12345678,'100.12345678']]){
  assert.equal(terminalUsdText(n),s);
  assert.equal(Number(terminalUsdText(n)),n);
 }
 const assume=assumedPct=>manualTerminalAssumption({ticker:'DEMO',baseUsd:0.01,assumedPct});
 assert.equal(assume(-100).terminalUsd,0);
 assert.throws(()=>assume(-99.9999999));
 assert.throws(()=>terminalUsdText(NaN));
});
