import test from 'node:test';import assert from 'node:assert/strict';
import {analyzeVolume,evaluateVolume} from '../src/analysis/volume-risk-research.mjs';
const rows=[],market=[],vol=[];let d=new Date('2010-01-01T00:00:00Z');
for(let i=0;i<3400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);const date=d.toISOString().slice(0,10);rows.push({date,close:100*Math.exp(.002*i+.13*Math.sin(i/13)+.09*Math.sin(i/41))});market.push({date,close:100*Math.exp(.001*i+.04*Math.sin(i/22))});vol.push({date,volume:Math.round(100000*(2+Math.sin(i/7)+.5*Math.sin(i/23)))});d.setUTCDate(d.getUTCDate()+1);}
test('lagged volume, scale invariance, future split not used, missing and in-window split fail closed',()=>{
 const asOf=rows[2800].date,a=analyzeVolume(rows,market,vol,[],{asOf});
 assert.equal(a.status,'RESEARCH_ONLY');assert.equal(a.sourceDate,rows[2799].date);assert.ok(a.latestTrainingOutcome<rows[2741].date);
 assert.deepEqual(a,analyzeVolume(rows.slice(0,2801),market.slice(0,2801),vol.slice(0,2801),[],{asOf}));
 assert.deepEqual(a,analyzeVolume(rows,market,vol.map((r,i)=>i>=2800?{...r,volume:99999999}:r),[rows[2801].date],{asOf}));
 const scaled=analyzeVolume(rows,market,vol.map(r=>({...r,volume:r.volume*2})),[],{asOf});assert.ok(Math.abs(a.statistics.v5-scaled.statistics.v5)<1e-8);
 assert.equal(analyzeVolume(rows,market,vol,[rows[2790].date],{asOf}).statistics,null);
 assert.equal(analyzeVolume(rows,market,vol.filter((_,i)=>i!==2799),[],{asOf}).statistics,null);
});
test('same historical outcomes and no lookahead',()=>{
 const asOf=rows.at(-1).date,a=evaluateVolume(rows,market,vol,[],{asOf});assert.ok(a.eligible>0);
 for(const m of Object.values(a.paired))assert.equal(m.tp+m.fp+m.tn+m.fn,a.eligible);
 const cut=rows[3200].date,b=evaluateVolume(rows,market,vol,[],{asOf:cut});assert.deepEqual(b.outcomes,a.outcomes.filter(x=>x.through<=cut));
});
