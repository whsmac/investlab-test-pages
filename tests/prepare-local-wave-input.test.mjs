import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWaveInput,parseProviderIndex} from '../scripts/prepare-local-wave-input.mjs';
import {validateWaveInput} from '../src/ui/wave-view.mjs';
const sessions=['2024-01-02','2024-01-03','2024-01-04','2024-01-05','2024-01-08'];
const c={format:'INVESTLAB_INDEX_CALENDAR_CANDIDATE_V1',start:sessions[0],end:sessions.at(-1),timezone:'America/New_York',calendar:'XNYS_PROXY',sourceRef:'synthetic fixture',sessions,calendarVerified:false};
const ndx='observation_date,NASDAQ100\n2024-01-02,100\n2024-01-03,\n2024-01-05,105\n2024-01-06,106\n2024-01-08,110\n';
test('native FRED CSV to existing wave validator, gaps preserved, no future observations',()=>{
 const p=prepareWaveInput(ndx,'NDX',c,'2024-01-05',{localResearchConfirmed:true});
 assert.deepEqual(p.rows.map(r=>r.close),[100,null,null,105]);
 assert.equal(validateWaveInput(p).multi.modelEligible,false);
});
test('Cboe plain CSV and observed RTF wrapper',()=>{
 const rtf=['{\\rtf1\\ansi','\\f0\\fs24 \\cf0 ATE,SPX\\','01/02/2024,100.0\\','01/05/2024,110.0}'].join('\n');
 const csv='DATE,SPX\n01/02/2024,100.0\n01/05/2024,110.0\n';
 assert.deepEqual([...parseProviderIndex(rtf,'SPX')],[...parseProviderIndex(csv,'SPX')]);
 const p=prepareWaveInput(rtf,'SPX',c,'2024-01-05',{localResearchConfirmed:true});
 assert.equal(validateWaveInput(p).multi.modelEligible,false);
});
test('permission, wrong header, duplicates, missing cutoff fail',()=>{
 assert.throws(()=>prepareWaveInput(ndx,'NDX',c,'2024-01-05'));
 assert.throws(()=>prepareWaveInput(ndx,'NDX',c,'2024-01-04',{localResearchConfirmed:true}));
 assert.throws(()=>parseProviderIndex('DATE,SPX\n01/02/2024,100\n01/02/2024,101','SPX'));
 assert.throws(()=>parseProviderIndex(ndx,'SPX'));
});
