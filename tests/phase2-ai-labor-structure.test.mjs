import test from 'node:test';import assert from 'node:assert/strict';
import {reviewAiLaborStructure} from '../src/analysis/phase2-ai-labor-structure.mjs';
const qs=['2024-Q1','2024-Q2','2024-Q3'],ts=['2024-04-15T00:00:00Z','2024-07-15T00:00:00Z','2024-10-15T00:00:00Z'];
const roles=[['adoption','percent-of-declared-population'],['employment','quarter-average-jobs'],['openings','quarter-average-openings'],['wages','nominal-usd-per-hour'],['productivity','output-per-hour-index']];
function packet(){const series=['a','b'].flatMap(scopeId=>roles.map(([role,unit])=>({id:scopeId+'-'+role,scopeId,role,unit,definitionId:role+'-v1',seasonalAdjustment:'SA',aggregationId:'q-v1'}))).concat([['unemployment','quarter-average-percent'],['initial-claims','quarter-average-weekly-claims'],['gdp','real-gdp-index']].map(([role,unit])=>({id:role,scopeId:'US-national',role,unit,definitionId:role+'-v1',seasonalAdjustment:'SA',aggregationId:'q-v1'})));
 const vals=s=>s.role==='adoption'?[10,12,15]:s.role==='employment'&&s.scopeId==='a'?[100,98,96]:s.role==='unemployment'?[4,4.2,4.1]:s.role==='gdp'?[100,101,100]:[100,102,105];
 return {format:'INVESTLAB_AI_LABOR_STRUCTURE_LOCAL_V1',classification:'synthetic',series,design:{sectorIds:['a','b'],lags:[0,1],windows:qs.slice(1).map((quarter,i)=>({quarter,anchorAt:ts[i+1]}))},records:series.flatMap(s=>qs.map((quarter,i)=>({id:s.id+i,seriesId:s.id,quarter,publishedAt:ts[i],availableAt:ts[i],value:vals(s)[i],sourceUrl:'https://example.org/'+s.id+i,sourceVersion:'v1',observationType:'observed-declared'})))};}
const run=(p=packet(),asOf='2024-11-01T00:00:00Z')=>reviewAiLaborStructure(p,{consent:true,asOf});
test('sector patterns, pp vs percent, matched lag and national context',()=>{const x=run(),r=x.audit[0].lags[0];assert.equal(r.sectors[0].pattern,'adoption-up-productivity-up-employment-down');assert.equal(r.sectors[1].pattern,'adoption-up-productivity-up-employment-up');assert.equal(r.sectors[0].measures[0].value,2);assert.equal(r.sectors[0].measures[0].unit,'percentage-point-change');assert.equal(x.results[0].commonCount,2);assert.equal(x.results[1].commonCount,1);assert.equal(x.results[0].sectors[0].commonIncluded.nonPositiveGdpCount,1);assert.equal(x.employmentNetChangeIsNotGrossJobsCreatedOrLost,true);assert.equal(x.causalEffectVerified,false);});
test('one sector missing reduces common sample but not other sector individual count',()=>{const p=packet();p.records.find(r=>r.id==='a-employment2').value=null;const x=run(p);assert.equal(x.audit[1].lags[0].sectors[0].pattern,'unavailable');assert.equal(x.results[0].commonCount,1);assert.equal(x.results[0].sectors[1].allIncluded.count,2);assert.equal(x.results[0].sectors[1].commonIncluded.count,1);});
test('national missing context not a normal labor observation',()=>{const p=packet();p.records.find(r=>r.id==='initial-claims1').availableAt=null;const x=run(p);assert.equal(x.audit[0].national[1].current.status,'availability-missing-or-late');assert.equal(x.results[0].commonCount,0);});
test('late revision excluded, forecasts and ambiguity not substituted',()=>{const p=packet(),before=run(p).audit[0];p.records.push({...p.records.find(r=>r.id==='a-wages1'),id:'late',publishedAt:'2024-07-16T00:00:00Z',availableAt:'2024-07-16T00:00:00Z',value:999});assert.deepEqual(run(p).audit[0],before);const q=packet();q.records.find(r=>r.id==='a-openings1').observationType='forecast-declared';assert.equal(run(q).audit[0].lags[0].sectors[0].measures[2].current.status,'forecast-only');const z=packet();z.records.push({...z.records.find(r=>r.id==='a-wages1'),id:'duplicate'});assert.equal(run(z).audit[0].lags[0].sectors[0].measures[3].current.status,'ambiguous-latest');});
test('pending and invalid units/scope/lags/consent',()=>{assert.equal(run(packet(),'2024-08-01T00:00:00Z').audit[1].status,'pending');for(const mutate of [p=>p.series[0].unit='jobs',p=>p.series[0].scopeId='US-national',p=>p.design.lags=[0,0],p=>p.records[0].publishedAt='2024-03-01T00:00:00Z']){const p=packet();mutate(p);assert.throws(()=>run(p));}assert.throws(()=>reviewAiLaborStructure(packet(),{asOf:'2024-11-01T00:00:00Z'}));});

import {laborDivergence} from '../src/analysis/phase2-ai-labor-structure.mjs';
test('sector divergence uses the same quarters across lags, flat employment is separate',()=>{
 const x=laborDivergence(run());
 assert.deepEqual(x.map(v=>v.splitCount),[1,1]);
 assert.equal(x[0].rows[0].shrinking[0].sector,'a');
 const p=packet();p.records.find(r=>r.id==='a-employment2').value=98;
 assert.equal(laborDivergence(run(p))[0].rows[0].flat.length,1);
 p.records.find(r=>r.id==='b-openings2').value=null;
 assert.deepEqual(laborDivergence(run(p)).map(r=>r.rows.length),[0,0]);
});
