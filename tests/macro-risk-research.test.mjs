import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeMacro,evaluateMacro,validateMacroData} from '../src/analysis/macro-risk-research.mjs';
const rows=[],market=[],VIX=[],TNX=[];let d=new Date('2010-01-01T00:00:00Z');
for(let i=0;i<3400;i++){
 while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);
 const date=d.toISOString().slice(0,10);rows.push({date,close:100*Math.exp(.002*i+.13*Math.sin(i/13)+.09*Math.sin(i/41))});market.push({date,close:100*Math.exp(.001*i+.04*Math.sin(i/22))});VIX.push({date,close:24+10*Math.sin(i/26)});TNX.push({date,close:3+.7*Math.sin(i/60)});d.setUTCDate(d.getUTCDate()+1);
}
test('macro model strictly lags current session and ignores future data; missing required date fails closed',()=>{
 const asOf=rows[2800].date,a=analyzeMacro(rows,market,{VIX,TNX},{asOf});
 assert.equal(a.status,'RESEARCH_ONLY');assert.equal(a.macroSourceDate,rows[2799].date);assert.ok(a.latestTrainingOutcome<rows[2741].date);
 assert.deepEqual(a,analyzeMacro(rows.slice(0,2801),market.slice(0,2801),{VIX:VIX.slice(0,2801),TNX:TNX.slice(0,2801)},{asOf}));
 assert.deepEqual(a,analyzeMacro(rows,market,{VIX:VIX.map((r,i)=>i>=2800?{...r,close:100}:r),TNX},{asOf}));
 assert.equal(analyzeMacro(rows,market,{VIX:VIX.filter((x,i)=>i!==2799),TNX},{asOf}).statistics,null);
});
test('paired regime comparisons retain same outcomes and training cutoff',()=>{
 const asOf=rows.at(-1).date,r=evaluateMacro(rows,market,{VIX,TNX},{asOf});assert.ok(r.eligible>0);
 assert.equal(Object.values(r.regimes).reduce((s,x)=>s+x.n,0),r.eligible);
 for(const k of ['v3','restricted','v4','baseline'])assert.equal(r.paired[k].tp+r.paired[k].fp+r.paired[k].tn+r.paired[k].fn,r.eligible);
 const cut=rows[3200].date,prior=evaluateMacro(rows,market,{VIX,TNX},{asOf:cut});assert.deepEqual(prior.outcomes,r.outcomes.filter(x=>x.through<=cut));
 assert.throws(()=>validateMacroData({format:'INVESTLAB_MACRO_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',asOf,database_writes:0,series:{}},asOf));
});
