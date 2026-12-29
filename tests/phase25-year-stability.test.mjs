import test from 'node:test';
import assert from 'node:assert/strict';
import {yearStability,validStability} from '../src/phase25/year-stability.mjs';
import {stabilityImpact} from '../src/phase25/issue-comparison.mjs';
import {models} from '../src/analysis/phase25-market-forecast.mjs';

const matches=Array.from({length:15},(_,i)=>{
 const year=2022+Math.floor(i/5),day=i%5+1;
 return {end:year+'-01-0'+day,outcomeEnd:year+'-01-2'+day,futurePathPct:[i<7||i===10||i===11?1:-1,...Array(9).fill(2)]};
});
const run=(rows=matches)=>yearStability(rows,rows.map(()=>1),'2026-12-28');
test('remove entire years, withhold sparse or incomplete samples and verify stored multipliers',()=>{
 const study=run();
 assert.deepEqual(study.sessions[0].changed,['2022']);
 assert.equal(study.sessions[0].factor,2/3);
 assert.equal(study.sessions[1].factor,1);
 assert.ok(validStability(study,matches));
 study.sessions[0].factor=1;
 assert.equal(validStability(study,matches),false);
 assert.equal(run(matches.slice(1)),null);
 assert.equal(run([...matches,matches[0]]),null);
 assert.equal(run([{...matches[0],outcomeEnd:'2026-12-28'},...matches.slice(1)]),null);
});
test('score only changed horizons, with the same sign regardless of model selection',()=>{
 const base={model:models.confirmedMoves,values:[100,...Array(10).fill(103)],symbol:'NDX',date:'2026-12-28',publicationDay:'2026-12-29',rolling:'reviewed'};
 const stable={...base,model:models.yearReview,stability:run(),values:[100,102,...Array(9).fill(103)]};
 const compare=(a,b,delta)=>stabilityImpact(a,b,{changes:[],scores:[{i:1,delta},{i:2,delta:0}]},models);
 assert.deepEqual(compare(stable,base,-1),{changed:1,n:1,better:1,mean:-1});
 assert.deepEqual(compare(base,stable,1),compare(stable,base,-1));
 stable.values[1]=99;
 assert.equal(compare(stable,base,-1),null);
});

test('B561 keeps only the conflicting spot vote neutral, after the source check',async()=>{
 const {contractComparison,memoryReferences}=await import('../src/phase25/memory-contract.mjs');
 const now=new Date('2026-12-29T21:11Z');
 assert.equal(memoryReferences(new Date('2026-12-29T21:00Z')),null);
 const used=['dram_price','nand_price'].map(id=>({id,source:'TrendForce / DRAMeXchange',sign:-1,estimated:false,date:'2026-12-21'}));
 const sensitivity=used.map(({id},i)=>({key:id,closes:Array(10).fill(101+i)}));
 const path=Array(10).fill({close:100});
 const coverage={rolling:'reviewed',used,sensitivity};
 assert.match(contractComparison(coverage,path,now).at(-1),/100\.00 → 101\.00/);
 assert.equal(contractComparison({...coverage,rolling:'history'},path,now),null);
 assert.equal(contractComparison({...coverage,sensitivity:[]},path,now),null);
});
