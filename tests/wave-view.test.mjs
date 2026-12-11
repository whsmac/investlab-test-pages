import test from 'node:test';import assert from 'node:assert/strict';
import {sampleWaveInput,waveView,validateWaveInput} from '../src/ui/wave-view.mjs';
import {contextLink,parseContext} from '../src/analysis/knowledge-context.mjs';
test('sample separate and selectable timeframe, no probabilities',()=>{const p=sampleWaveInput();for(const f of ['DAY','WEEK','MONTH']){const v=waveView(p,f,5);assert.equal(v.frame,f);assert.ok(v.visible.length<=240);assert.equal(v.modelEligible,false);assert.equal(v.probability,null);assert.ok(v.pivots.every(x=>x.confirmedDate<=v.asOf));}});
test('reject future data, unknown keys, incorrect schema and unsupported ticker',()=>{const p=sampleWaveInput();for(const q of [{...p,asOf:p.rows[0].date},{...p,account:'x'},{...p,format:'bad'},{...p,ticker:'TQQQ'}])assert.throws(()=>validateWaveInput(q));});
test('visible gaps retained, missing last data does not generate features',()=>{const p=sampleWaveInput();const v=waveView(p,'DAY',3);assert.ok(v.visible.some(r=>r.close===null));p.rows.at(-1).close=null;assert.equal(waveView(p,'DAY',3).features,null);});
test('wave knowledge context contains only allowed public classification',()=>{const l=contextLink('wave','market','NDX');assert.deepEqual(parseContext(l.slice(l.indexOf('#'))),{module:'wave',topic:'market',ticker:'NDX'});assert.throws(()=>contextLink('wave','credit','NDX'));});
