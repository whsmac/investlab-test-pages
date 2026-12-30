import test from 'node:test';
import assert from 'node:assert/strict';
import {pairedOutcomes,outcomeText} from '../scripts/phase25-paired-outcomes.mjs';
import {models} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const dates=['2026-12-28','2026-12-29','2026-12-30','2026-12-31'];
function fixture(){
 const definitions=trackerDefinitions.map(({id},i)=>({id,role:i<2?'직접 입력':'미사용',sessions:[],
  observation:i<2?{date:dates[0],classification:'보고',source:'fixture'}:null}));
 const path=(name,n,sign)=>({name,estimated:true,inputs:definitions.slice(0,n).map(d=>d.id),
  path:Array.from({length:10},(_,i)=>100+sign*(i+1))});
 const r={model:models.yearReview,definitions,close:100,asOf:dates[0],models:[path(models.yearReview,2,1),path(models.consensus,1,-1)]};
 const audit={date:dates[1],results:{NDX:r,SPX:structuredClone(r)}};
 const indices=new Map(['NDX','SPX'].map(s=>[s,dates.map((date,i)=>({date,close:100+i}))]));
 return {audit,indices,run:()=>pairedOutcomes(audit,indices)};
}
test('paired comparison keeps horizon numbers after the review day, with no backfill',()=>{
 const {run,indices}=fixture();
 const result=run();
 assert.deepEqual(result.excluded,[1]);
 assert.deepEqual(result.rows.map(r=>r.session),[2,3]);
 assert.equal(result.rows[0].values[0].selected.errorPct,0);
 assert.equal(result.rows[0].values[0].baseline.aligned,false);
 indices.get('SPX').splice(2,1);
 assert.equal(run().interrupted,true);
 assert.equal(run().rows.length,0);
});
test('new review without closes stays pending, revisions and role mix-ups fail closed',()=>{
 const {run,indices,audit}=fixture();
 for(const rows of indices.values())rows.splice(1);
 assert.match(outcomeText(run()),/공통 종가 대기/);
 audit.results.NDX.close=101;
 assert.throws(run,/기준 종가/);
 audit.results.NDX.close=100;
 audit.results.SPX.models[0].inputs.pop();
 assert.throws(run,/수치 입력/);
});
