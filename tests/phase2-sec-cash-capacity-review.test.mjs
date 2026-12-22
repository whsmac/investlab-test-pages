import test from 'node:test';import assert from 'node:assert/strict';
import {compareCashCapacityMetrics,compareCashCapacityPeers,reviewPrivateCashCapacity,CASH_CAPACITY_ISSUERS,CASH_CAPACITY_QUARTERS,CASH_CAPACITY_BASE} from '../src/analysis/phase2-sec-cash-capacity-review.mjs';
function fixture(){return {format:'INVESTLAB_SEC_CASH_CAPACITY_PRIVATE_V1',classification:'synthetic',captureCutoffExclusive:'2026-12-09',quarters:[...CASH_CAPACITY_QUARTERS],issuers:CASH_CAPACITY_ISSUERS.map((ticker,i)=>({ticker,quarterStatus:Object.fromEntries(CASH_CAPACITY_BASE.map(k=>[k,Array(12).fill('agreed')])),windows:[0,1,2].map(j=>{const revenue=400000000,operatingIncome=40000000,cashPpe=(80+j*10+i)*1000000,operatingCash=120000000;return {firstQuarterEnd:CASH_CAPACITY_QUARTERS[4*j],lastQuarterEnd:CASH_CAPACITY_QUARTERS[4*j+3],revenue,operatingIncome,cashPpe,operatingCash,cashAfterPpe:operatingCash-cashPpe,cashPpeToOcfPct:100*cashPpe/operatingCash,operatingMarginPct:10};})})),sourceVerified:false,firstAvailableVerified:false,filingsReconciled:false,aiSpecificCapexVerified:false,aiRoiComputed:false,publicationAllowed:false,modelEligible:false,databaseWrites:0,newExternalRequests:0};}
const run=p=>reviewPrivateCashCapacity(p,{consent:true});
test('exact three non-overlapping four-quarter periods, cash pressure and latest change',()=>{const f=fixture(),before=JSON.stringify(f),r=run(f);assert.equal(r.issuers.length,6);assert.equal(r.issuers[0].windows[2].cashAfterPpe,20000000);assert.equal(r.issuers[0].latestChange.cashPpe,10000000);assert.ok(Math.abs(r.issuers[0].latestChange.cashPpeToOcfPct-100/12)<1e-8);assert.equal(r.issuers[0].windows[2].coverage.cashPpe.agreed,4);assert.equal(JSON.stringify(f),before);assert.equal(r.aiRoiComputed,false);});
test('missing or conflicting quarter blocks sum and derivatives; zero is not missing',()=>{const f=fixture(),x=f.issuers[0];x.quarterStatus.cashPpe[8]='conflicting';Object.assign(x.windows[2],{cashPpe:null,cashAfterPpe:null,cashPpeToOcfPct:null});const r=run(f).issuers[0];assert.equal(r.windows[2].coverage.cashPpe.conflicting,1);assert.equal(r.latestChange.cashAfterPpe,null);const g=fixture();Object.assign(g.issuers[0].windows[0],{cashPpe:0,cashAfterPpe:120000000,cashPpeToOcfPct:0});assert.equal(run(g).issuers[0].windows[0].cashPpeToOcfPct,0);});
test('nonpositive denominator suppresses ratios without suppressing cash difference',()=>{const f=fixture();Object.assign(f.issuers[0].windows[0],{revenue:0,operatingMarginPct:null,operatingCash:-100,cashAfterPpe:-80000100,cashPpeToOcfPct:null});const v=run(f).issuers[0].windows[0];assert.equal(v.cashAfterPpe,-80000100);assert.equal(v.cashPpeToOcfPct,null);assert.equal(v.operatingMarginPct,null);});
test('reject tampered ratio, missing mismatch, wrong quarter, duplicate issuer, flag escalation',()=>{const variants=[p=>p.issuers[0].windows[0].cashPpeToOcfPct=1,p=>p.issuers[0].quarterStatus.cashPpe[0]='no-candidate',p=>p.issuers[0].windows[1].firstQuarterEnd='2000-03-31',p=>p.issuers[1].ticker='MSFT',p=>p.aiSpecificCapexVerified=true,p=>p.publicationAllowed=true,p=>p.issuers[0].windows[0].privateAccount='hidden'];for(const mutate of variants){const p=fixture();mutate(p);assert.throws(()=>run(p));}assert.throws(()=>reviewPrivateCashCapacity(fixture()));});
test('matched issuers, ratio of totals, divergence and exclusion reasons',()=>{
 const f=fixture(),first=f.issuers[0],last=f.issuers[5];
 const w=first.windows[2];w.revenue=800000000;w.operatingIncome=48000000;w.operatingMarginPct=6;
 last.quarterStatus.revenue[5]='conflicting';last.windows[1].revenue=null;last.windows[1].operatingMarginPct=null;
 const x=compareCashCapacityPeers(run(f));
 assert.equal(x.tickers.length,5);
 assert.equal(x.comparison.previous.revenue,2000000000);
 assert.equal(x.comparison.latest.operatingMarginPct,100*208/2400);
 assert.deepEqual(x.comparison.divergence,['MSFT']);
 assert.equal(x.excluded[0].reasons[0].conflicting,1);
});
test('nonpositive denominator cannot be used, single issuer cannot represent group',()=>{
 const f=fixture();
 for(const r of f.issuers.slice(1)){
  const w=r.windows[2];w.operatingCash=0;w.cashAfterPpe=-w.cashPpe;w.cashPpeToOcfPct=null;
 }
 const x=compareCashCapacityPeers(run(f));
 assert.equal(x.comparison,null);assert.equal(x.excluded.length,5);assert.ok(x.excluded.every(v=>v.reasons[0].nonpositive));
});
test('metric cohorts remain stable between periods even without a complete group',()=>{
 const f=fixture();
 for(const r of f.issuers.slice(1)){
  r.quarterStatus.revenue[4]='no-candidate';
  r.windows[1].revenue=null;r.windows[1].operatingMarginPct=null;
 }
 const a=f.issuers[0].windows[2];
 a.operatingCash=240000000;a.cashAfterPpe=a.operatingCash-a.cashPpe;a.cashPpeToOcfPct=100*a.cashPpe/a.operatingCash;
 const rows=compareCashCapacityMetrics(run(f));
 const metric=k=>rows.find(x=>x.field===k);
 assert.equal(metric('operatingMarginPct').change,null);
 assert.equal(metric('revenue').latest,null);
 assert.equal(metric('cashPpeToOcfPct').tickers.length,6);
 assert.equal(metric('cashPpeToOcfPct').latest,100*615/840);
});
