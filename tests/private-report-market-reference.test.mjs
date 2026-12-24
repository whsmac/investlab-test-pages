import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makePrivateOverviewReference,makePrivateLongReference,readPrivateMarketReference,selectPrivateMarketReferences} from '../src/analysis/private-report-market-reference.mjs';
import {makeReportOverviewReference,readReportOverviewReference} from '../src/analysis/shared-report-overview-reference.mjs';
import {buildOverviewPath} from '../src/analysis/overview-continuous-path.mjs';
import {buildLongScenario,SCENARIOS} from '../src/analysis/phase2-long-scenarios.mjs';
import {buildBriefing,exportBriefing} from '../src/analysis/knowledge-briefing.mjs';
const now='2026-12-25T02:00:00Z',asOf=now,consent=true,opts={asOf,consent,start:'2026-12-19',end:'2026-12-25',ticker:'NDX'};
import {fixture} from './fixtures/private-market-reference.mjs';
const mk08=(s=fixture(),recordedAt=now)=>makePrivateOverviewReference(s,{sample:false,recordedAt,consent:true});
const long=(months=3,baseDate='2026-12-23',ticker='NDX',level=100)=>buildLongScenario({ticker,baseDate,months,indexLevel:level,assumptions:SCENARIOS.map((scenario,i)=>({scenario,indexReturnPct:[15,3,-10][i],assetReturnPct:[25,9,-20][i]})),portfolio:{total:987654321,cash:123456789,targetCashPct:30}});
const mk10=(r=long(),recordedAt=now)=>makePrivateLongReference(r,{recordedAt,consent:true});
test('08 exact displayed paths and missing count preserved; synthetic demo and private files stay separate',()=>{
 const s=fixture();s.account={cash:999};s.periods[0].models[0].rawCases=[1,2];const p=mk08(s),r=readPrivateMarketReference(p,opts);
 for(const path of r.paths)assert.deepEqual(path.rows,buildOverviewPath(s,{period:path.period}).rows);
 assert.equal(r.paths[1].profiles.find(x=>x.id==='A').count,null);assert.equal(r.paths[0].rows.at(-1).A,110.00000000000001);
 assert.doesNotMatch(JSON.stringify(p),/account|rawCases/);assert.throws(()=>makePrivateOverviewReference(s,{sample:true,recordedAt:now,consent:true}));
 const sample=fixture();for(const x of sample.periods)for(const m of x.models)if(m.count===null)m.count=0;
 const demo=makeReportOverviewReference(sample,{sample:true,recordedAt:now,consent:true});
 assert.throws(()=>readPrivateMarketReference(demo,opts));assert.throws(()=>readReportOverviewReference(p,opts));assert.throws(()=>readPrivateMarketReference({...p,snapshot:{...p.snapshot,account:{}}},opts));
});
test('10 source arithmetic and timeline preserved; no investment details, path, market claim or unsafe mixing',()=>{
 const s=long(),p=mk10(s),r=readPrivateMarketReference(p,opts);assert.deepEqual(r.long.rows.map(x=>[x.indexReturnPct,x.indexEndpoint]),s.rows.map(x=>[x.indexReturnPct,x.indexEndpoint]));assert.equal(r.long.targetDate,s.targetDate);
 assert.doesNotMatch(JSON.stringify(p),/987654321|123456789|assetReturnPct|portfolio|probability/);assert.equal(r.actualForecastCount,0);
 const altered=structuredClone(p);altered.snapshot.rows[0].indexEndpoint=999;assert.throws(()=>readPrivateMarketReference(altered,opts));assert.throws(()=>readPrivateMarketReference({...p,recordedAt:'2026-12-26T01:00:00Z'},opts));assert.throws(()=>readPrivateMarketReference(p,{...opts,consent:false}));
});
test('latest eligible per module/ticker/horizon, conflict blocks only same identity, old and future report rows excluded',()=>{
 const earlier=mk08(fixture([{date:'2026-12-20',close:90},{date:'2026-12-21',close:92}]),'2026-12-22T01:00:00Z'),latest=mk08(),same=structuredClone(latest),x=mk10(),y=mk10(long(6)),other=mk10(long(3,'2026-12-23','SPX'));
 const z=selectPrivateMarketReferences([earlier,latest,same,x,y,other],opts);assert.deepEqual(z.selected.map(r=>[r.module,r.baseDate,r.packet.snapshot.months??null]),[['08','2026-12-23',null],['10','2026-12-23',3],['10','2026-12-23',6]]);assert.equal(z.conflicts.length,0);assert.equal(z.excluded.length,1);
 const altered=structuredClone(latest);altered.snapshot.periods[0].models[0].medianPath.fill(9);altered.snapshot.periods[0].models[0].terminal=9;
 const blocked=selectPrivateMarketReferences([earlier,latest,altered,x],opts);assert.equal(blocked.conflicts.length,1);assert.deepEqual(blocked.selected.map(r=>r.module),['10']);
 const dated=selectPrivateMarketReferences([earlier,latest,x],{...opts,start:'2026-12-23',end:'2026-12-24'});assert.equal(dated.selected.length,1);assert.equal(dated.selected[0].beforePeriod,true);assert.equal(dated.excluded.length,2);
});
test('personal briefing optional explicit attachment preserves exact selected references, not demo or future entries',()=>{
 const r=buildBriefing([],{end:opts.end,period:'weekly',ticker:'NDX'}),p=[mk08(),mk10()];
 assert.equal(JSON.parse(exportBriefing(r,{consent:true})).marketReferences,undefined);
 assert.throws(()=>exportBriefing(r,{consent:true,marketReferences:p,asOf}));
 const x=JSON.parse(exportBriefing(r,{consent:true,referenceConsent:true,marketReferences:p,asOf}));
 assert.deepEqual(x.marketReferences,p);assert.equal(x.marketReferencesVerified,false);assert.equal(x.automaticDelivery,false);
 assert.throws(()=>exportBriefing(r,{consent:true,referenceConsent:true,marketReferences:[...p,mk10(long(3,'2026-12-23','SPX'))],asOf}));
});
test('existing published actual 08 observation path retained without manufacturing models or other variables',{skip:!process.env.INVESTLAB_ROLLING_PRICE_FILE},()=>{
 const dataset=JSON.parse(readFileSync(process.env.INVESTLAB_ROLLING_PRICE_FILE,'utf8'));
 for(const ticker of ['NDX','SPX']){
  const rows=dataset.series[ticker].rows.slice(-252).map(r=>({date:r.date,close:r.close})),s=fixture(rows);s.ticker=ticker;
  for(const p of s.periods)p.models=[{id:'A',count:null,medianPath:null,terminal:null,frequency:null}];
  const q=readPrivateMarketReference(mk08(s),opts);
  assert.deepEqual(q.packet.snapshot.recent,rows);
  for(const p of q.paths){assert.equal(p.scenarioAvailable,false);assert.deepEqual(p.rows,buildOverviewPath(s,{period:p.period}).rows);assert.equal(p.baseClose,rows.at(-1).close);}
 }
});
