import test from 'node:test';import assert from 'node:assert/strict';
import {reviewCreditRefinancing} from '../src/analysis/phase2-credit-refinancing-review.mjs';
const qs=['2024-Q1','2024-Q2','2024-Q3'],ts=['2024-04-15T00:00:00Z','2024-07-15T00:00:00Z','2024-10-15T00:00:00Z'];
const roles=['ig-oas','hy-oas','ccc-oas','loan-spread','lending-tightening-net','benchmark-funding-rate'];
function packet(){
 const series=roles.map(role=>({id:role,role,definitionId:role+'-v1',scopeId:'US-credit-market',unit:role==='lending-tightening-net'?'percentage-points':'basis-points',aggregationId:'quarter-declared'}));
 const rec=(id,i)=>({id:id+i,quarter:qs[i],publishedAt:ts[i],availableAt:ts[i],sourceUrl:'https://example.org/'+id+i,sourceVersion:'v1'});
 return {format:'INVESTLAB_CREDIT_REFINANCING_LOCAL_V1',classification:'synthetic',design:{windows:qs.slice(1).map((quarter,i)=>({quarter,anchorAt:ts[i+1]})),issuerIds:['fixture-ai'],cccResearchThresholdBp:1000,shockBp:200},series,records:series.flatMap((s,j)=>qs.map((q,i)=>({...rec(s.id,i),seriesId:s.id,value:[[100,110,120],[400,450,430],[900,1000,1100],[200,180,190],[10,20,15],[400,425,425]][j][i]}))),issuers:qs.map((q,i)=>({...rec('issuer',i),issuerId:'fixture-ai',debtUsd:1000,maturingWithin12MonthsUsd:250,interestExpenseTtmUsd:50,operatingCashFlowTtmUsd:100,aiCapexTtmUsd:75}))};
}
const run=(p=packet(),asOf='2024-11-01T00:00:00Z')=>reviewCreditRefinancing(p,{consent:true,asOf});
test('separate spreads and lending survey, declared threshold only, refinancing sensitivity arithmetic',()=>{const x=run(),a=x.audit[0];assert.equal(x.commonCount,2);assert.equal(a.market[0].change,10);assert.equal(a.market[3].change,-20);assert.equal(a.market[4].unit,'percentage-points');assert.equal(a.cccResearchThresholdMet,true);assert.equal(a.issuers[0].maturitySharePct,25);assert.equal(a.issuers[0].interestToOperatingCashFlowPct,50);assert.equal(a.issuers[0].fullRefinancingShockAnnualizedUsd,5);assert.equal(x.operationalThresholdApproved,false);assert.equal(x.modelEligible,false);});
test('unknown AI capex and nonpositive cash flow not inferred or divided',()=>{const p=packet();p.issuers[1].aiCapexTtmUsd=null;p.issuers[1].operatingCashFlowTtmUsd=-10;const x=run(p);assert.equal(x.audit[0].issuers[0].status,'incomplete-fields');assert.equal(x.audit[0].issuers[0].aiCapexToOperatingCashFlowPct,null);assert.equal(x.audit[0].issuers[0].interestToOperatingCashFlowPct,null);assert.equal(x.commonCount,1);});
test('missing latest value and ambiguity excluded, threshold missing not false',()=>{const p=packet();p.records.find(r=>r.id==='ccc-oas1').value=null;assert.equal(run(p).audit[0].cccResearchThresholdMet,null);const q=packet();q.issuers.push({...q.issuers[1],id:'dup'});assert.equal(run(q).audit[0].issuers[0].status,'ambiguous-latest');});
test('future revision cannot leak, unavailable and pending separate',()=>{const p=packet(),before=run(p).audit[0];p.records.push({...p.records.find(r=>r.id==='hy-oas1'),id:'later',publishedAt:'2024-07-16T00:00:00Z',availableAt:'2024-07-16T00:00:00Z',value:999});assert.deepEqual(run(p).audit[0],before);const q=packet();q.issuers[1].availableAt=null;assert.equal(run(q).audit[0].issuers[0].status,'availability-missing-or-late');assert.equal(run(q,'2024-08-01T00:00:00Z').audit[1].status,'pending');});
test('reject substituted units, maturity inconsistency, premature publication, invalid threshold or no consent',()=>{for(const mutate of [p=>p.series[3].unit='percent',p=>p.issuers[1].maturingWithin12MonthsUsd=1001,p=>p.records[0].publishedAt='2024-03-01T00:00:00Z',p=>p.design.cccResearchThresholdBp=-1,p=>p.design.windows.push({...p.design.windows[1]})]){const p=packet();mutate(p);assert.throws(()=>run(p));}assert.throws(()=>reviewCreditRefinancing(packet(),{asOf:'2024-11-01T00:00:00Z'}));});
import {bondSpreadGaps} from '../src/analysis/phase2-credit-refinancing-review.mjs';
test('tier differences do not absorb loan spreads; cash-flow sensitivity requires positive flow',()=>{
 const p=packet(),a=run(p).audit[0];
 assert.equal(a.issuers[0].shockToCashFlowPct,5);
 assert.equal(bondSpreadGaps(a)[0].change,40);
 p.issuers[1].operatingCashFlowTtmUsd=0;
 p.records.find(r=>r.id==='ig-oas1').value=null;
 const b=run(p).audit[0];
 assert.equal(b.issuers[0].shockToCashFlowPct,null);
 assert.equal(bondSpreadGaps(b)[0].change,null);
 assert.equal(bondSpreadGaps(b)[1].change,bondSpreadGaps(a)[1].change);
});
