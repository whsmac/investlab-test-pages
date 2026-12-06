import test from 'node:test';
import assert from 'node:assert/strict';
import {TICKERS,defaultResearchConditions,validateResearchSummary,previewResearchConditions} from '../src/analysis/research-dashboard.mjs';
const m={n:80,recall:.7,precision:.4,falsePositiveRate:.5,brier:.2,baselineBrier:.21};
const s={observedThrough:'2026-12-04',v2:20,v3:40,matches:30,training:100,v2Status:'RESEARCH_BLOCKED',v3Status:'RESEARCH_BLOCKED',issues:['LOW_PRECISION'],v2Metrics:m,v3Metrics:m};
const d={format:'INVESTLAB_RESEARCH_DASHBOARD_V1',asOf:'2026-12-05',observedThrough:'2026-12-04',sourceRun:47607409680,modelCommit:'a'.repeat(40),notificationsEnabled:false,retrospective:true,series:Object.fromEntries(TICKERS.map(k=>[k,{...s}]))};
test('research settings are simulation only; stale and missing data fail closed',()=>{
 const c=defaultResearchConditions();c.TSLA.selected=true;
 const r=previewResearchConditions(d,c,{today:'2026-12-06'}).find(x=>x.ticker==='TSLA');
 assert.equal(r.conditionMet,true);assert.equal(r.notificationsEnabled,false);
 assert.equal(previewResearchConditions(d,c,{today:'2026-12-20'}).find(x=>x.ticker==='TSLA').conditionMet,false);
 assert.equal(previewResearchConditions({...d,series:{...d.series,TSLA:{...s,v3:null}}},c,{today:'2026-12-06'}).find(x=>x.ticker==='TSLA').status,'INSUFFICIENT');
 c.TSLA.threshold=101;assert.throws(()=>previewResearchConditions(d,c,{today:'2026-12-06'}));
 assert.throws(()=>validateResearchSummary({...d,notificationsEnabled:true}));
});
