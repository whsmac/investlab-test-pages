import test from 'node:test';import assert from 'node:assert/strict';
import {reviewAiUnitCosts} from '../src/analysis/phase2-ai-unit-cost-review.mjs';
const qs=['2024-Q1','2024-Q2','2024-Q3'],ts=['2024-04-15T00:00:00Z','2024-07-15T00:00:00Z','2024-10-15T00:00:00Z'];
const series=[{id:'price',role:'inference-price',scopeId:'task-a',definitionId:'price-v1',qualityProtocolId:'quality-a',unit:'usd-per-task',costBasis:'supplier-price',currencyBasis:'nominal-usd',seasonalAdjustment:'not-applicable'},{id:'cost',role:'inference-production-cost',scopeId:'task-a',definitionId:'cost-v1',qualityProtocolId:'quality-a',unit:'usd-per-task',costBasis:'declared-production-cost',currencyBasis:'nominal-usd',seasonalAdjustment:'not-applicable'},{id:'labor',role:'unit-labor-cost',scopeId:'national',definitionId:'labor-v1',qualityProtocolId:'index-v1',unit:'unit-labor-cost-index',costBasis:'labor-cost-per-output-index',currencyBasis:'index',seasonalAdjustment:'SA'}];
function packet(){return {format:'INVESTLAB_AI_UNIT_COST_LOCAL_V1',classification:'synthetic',series:structuredClone(series),design:{seriesIds:series.map(s=>s.id),windows:qs.slice(1).map((quarter,i)=>({quarter,anchorAt:ts[i+1]}))},records:series.flatMap((s,j)=>qs.map((quarter,i)=>({id:s.id+i,seriesId:s.id,quarter,publishedAt:ts[i],availableAt:ts[i],value:[[10,5,4],[8,7,6],[100,102,105]][j][i],observationType:'observed-declared',qualityProtocolId:s.qualityProtocolId,sourceUrl:'https://example.org/'+s.id+i,sourceVersion:'v1'})))};}
const run=(p=packet(),asOf='2024-11-01T00:00:00Z')=>reviewAiUnitCosts(p,{consent:true,asOf});
test('separate price, production cost and labor cost; compare relative change only',()=>{const x=run();assert.equal(x.commonCount,2);assert.equal(x.audit[0].series[0].changePct,-50);assert.equal(x.audit[0].series[1].changePct,-12.5);assert.equal(x.results[2].commonIncluded.increaseCount,2);assert.equal(x.supplierPriceIsProductionCost,false);assert.equal(x.absoluteCrossUnitComparisonAllowed,false);assert.equal(x.actualCostDeclineVerified,false);});
test('quality mismatch excluded and common denominator reduced',()=>{const p=packet();p.records.find(r=>r.id==='price2').qualityProtocolId='different';const x=run(p);assert.equal(x.audit[1].series[0].current.status,'quality-mismatch');assert.equal(x.commonCount,1);assert.equal(x.results[1].allIncluded.count,2);assert.equal(x.results[1].commonIncluded.count,1);});
test('forecast cannot replace observation and future revision cannot leak',()=>{const p=packet(),before=run(p).audit[0];p.records.push({...p.records.find(r=>r.id==='price1'),id:'later',publishedAt:'2024-07-16T00:00:00Z',availableAt:'2024-07-16T00:00:00Z',value:1});assert.deepEqual(run(p).audit[0],before);const q=packet();q.records.find(r=>r.id==='price1').observationType='forecast-declared';assert.equal(run(q).audit[0].series[0].current.status,'forecast-only');});
test('missing latest, duplicate, late and pending records excluded',()=>{const p=packet();p.records.find(r=>r.id==='cost1').value=null;assert.equal(run(p).audit[0].series[1].current.status,'explicit-missing');const q=packet();q.records.push({...q.records.find(r=>r.id==='labor1'),id:'conflict'});assert.equal(run(q).audit[0].series[2].current.status,'ambiguous-latest');const z=packet();z.records.find(r=>r.id==='price1').availableAt=null;assert.equal(run(z).audit[0].series[0].current.status,'availability-missing-or-late');assert.equal(run(z,'2024-08-01T00:00:00Z').audit[1].status,'pending');});
test('reject mixed units/basis, premature observation, duplicate window and no consent',()=>{for(const mutate of [p=>p.series[0].unit='usd-per-training-run',p=>p.series[0].costBasis='declared-production-cost',p=>p.records[0].publishedAt='2024-03-01T00:00:00Z',p=>p.design.windows.push({...p.design.windows[1]}),p=>p.series[2].seasonalAdjustment='NSA']){const p=packet();mutate(p);assert.throws(()=>run(p));}assert.throws(()=>reviewAiUnitCosts(packet(),{asOf:'2024-11-01T00:00:00Z'}));});

import {pairedCostDirections} from '../src/analysis/phase2-ai-unit-cost-review.mjs';
test('a price decline with rising cost is distinct from a flat cost and unrelated index gaps',()=>{
 const p=packet();
 p.records.find(x=>x.id==='cost1').value=10;
 p.records.find(x=>x.id==='cost2').value=10;
 p.records=p.records.filter(x=>x.id!=='labor1');
 const r=run(p),[pair]=pairedCostDirections(r);
 assert.equal(r.commonCount,0);
 assert.equal(pair.rows.length,2);
 assert.equal(pair.oppositeCount,1);
 assert.equal(pair.rows[0].gapPp,-75);
 assert.equal(pair.rows[1].opposite,false);
});
test('protocol mismatches and future quarters never form a pair',()=>{
 const p=packet();
 assert.equal(pairedCostDirections(run(p,ts[1]))[0].rows.length,1);
 p.series[1].qualityProtocolId='other';
 assert.equal(pairedCostDirections(run(p)).length,0);
});
