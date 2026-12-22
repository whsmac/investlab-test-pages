import test from 'node:test';import assert from 'node:assert/strict';
import {reviewExternalOutlookHistory as review} from '../src/analysis/phase2-external-outlook-history.mjs';
const opts={consent:true,asOf:'2024-04-01T00:00:00Z'},at=d=>d+'T12:00:00Z';
function fixture(){
 const s={id:'cpi',provider:'Fixture Statistics',metric:'CPI',frequency:'monthly',unit:'percent',basis:'year-on-year',seasonalAdjustment:'NSA'};
 const f={id:'f1',institution:'Fixture',seriesId:s.id,period:'2024-01',scenario:'base',value:3,publishedAt:at('2024-02-01'),availableAt:at('2024-02-01'),sourceUrl:'https://example.org/f',sourceVersion:'1'};
 const f2={...f,id:'f2',value:3.4,publishedAt:at('2024-02-05'),availableAt:at('2024-02-05'),sourceVersion:'2'};
 const r={id:'r1',seriesId:s.id,period:f.period,edition:1,value:3.2,publishedAt:at('2024-02-13'),availableAt:at('2024-02-13'),sourceUrl:'https://example.org/r',sourceVersion:'1'};
 return {format:'INVESTLAB_EXTERNAL_OUTLOOK_LOCAL_V1',macro:{format:'INVESTLAB_INSTITUTION_MACRO_LOCAL_V1',classification:'synthetic',series:[s],forecasts:[f,f2],releases:[r,{...r,id:'r2',edition:2,value:2.9,publishedAt:at('2024-03-13'),availableAt:at('2024-03-13'),sourceVersion:'2'}],windows:[{id:'w1',institution:'Fixture',seriesId:s.id,period:f.period,scenario:f.scenario,cutoffAt:at('2024-02-02')},{id:'w2',institution:'Fixture',seriesId:s.id,period:f.period,scenario:f.scenario,cutoffAt:at('2024-02-12')}]},sources:[{id:'fixture',groupId:'fixture',name:'Fixture',sourceUrl:'https://example.org/',cadence:'weekly',rights:'authorized',route:'none',permissionRef:'fixture-only',paid:false,paidApproved:false}],metadata:[{forecastId:'f1',sourceId:'fixture',assumptionCodes:['base']},{forecastId:'f2',sourceId:'fixture',assumptionCodes:['cost']}],market:['NDX','SPX'].flatMap(ticker=>[['2024-01-31',100],['2024-02-01',102],['2024-02-02',103],['2024-02-05',101]].map(([date,close])=>({ticker,date,close,closeAt:date+'T21:00:00Z',availableAt:date+'T21:01:00Z',sourceRef:'fixture'})))};
}
test('exact forecast revisions, assumptions and first/latest release comparisons',()=>{const p=fixture(),before=JSON.stringify(p),r=review(p,opts),e=r.histories[0].entries;assert.equal(e[0].role,'first-supplied');assert.ok(Math.abs(e[1].change-.4)<1e-9);assert.deepEqual(e[1].addedAssumptions,['cost']);assert.deepEqual(e[1].removedAssumptions,['base']);assert.equal(r.comparisons[0].forecastId,'f1');assert.equal(r.comparisons[1].forecastId,'f2');assert.equal(r.comparisons[1].first.value,3.2);assert.equal(r.comparisons[1].latest.value,2.9);assert.equal(JSON.stringify(p),before)});
test('rights block figures and comparison without substituting prior forecast',()=>{const p=fixture();p.sources[0].rights='unverified';const r=review(p,opts);assert.ok(r.histories[0].entries.every(e=>e.value===null&&e.marketReaction.length===0));assert.ok(r.comparisons.every(e=>e.first===null));assert.ok(r.reportReferences.every(e=>!e.confirmedSignal&&!e.publicationAllowed));assert.equal(r.automaticCollectionEnabled,false)});
test('market reaction uses declared adjacent closes, never future prices or causal attribution',()=>{const p=fixture(),a=review(p,opts);assert.ok(Math.abs(a.histories[0].entries[0].marketReaction[0].returnPct-2)<1e-9);assert.equal(a.marketCausalityVerified,false);p.market.find(x=>x.ticker==='NDX'&&x.date==='2024-02-01').availableAt='2024-05-01T00:00:00Z';assert.equal(review(p,opts).histories[0].entries[0].marketReaction[0].returnPct,null);assert.equal(a.modelEligible,false);assert.equal(a.actualEvaluatedPairs,0)});
test('reject duplicate or unlinked metadata, wrong source and absent consent',()=>{for(const fn of [p=>p.metadata.pop(),p=>p.metadata.push(p.metadata[0]),p=>p.sources[0].sourceUrl='https://other.example/',p=>p.market.push(p.market[0])]){const p=fixture();fn(p);assert.throws(()=>review(p,opts))}assert.throws(()=>review(fixture(),{...opts,consent:false}))});
test('unknown availability and ties withhold revisions, preserve future cutoff',()=>{const p=fixture();p.macro.forecasts[1].availableAt=null;let r=review(p,opts);assert.equal(r.histories[0].entries[1].value,null);assert.equal(r.histories[0].entries[1].change,null);p.macro.forecasts[1].publishedAt=p.macro.forecasts[0].publishedAt;p.macro.forecasts[1].availableAt=p.macro.forecasts[0].availableAt;r=review(p,opts);assert.ok(r.histories[0].entries.every(e=>e.status==='ambiguous-publication'&&e.value===null));const q=fixture();q.macro.windows.pop();r=review(q,{...opts,asOf:'2024-02-03T00:00:00Z'});assert.equal(r.histories[0].entries.length,1);assert.equal(r.comparisons[0].status,'no-release')});

test('comparison provenance keeps exact cutoff and source/version, withholding blocked numerical details',()=>{const p=fixture(),r=review(p,opts),x=r.comparisons[1];assert.equal(x.cutoffAt,at('2024-02-12'));assert.equal(x.unit,'percent');assert.deepEqual(x.forecast,{id:'f2',sourceId:'fixture',value:3.4,publishedAt:at('2024-02-05'),availableAt:at('2024-02-05'),sourceVersion:'2',sourceUrl:'https://example.org/f'});assert.equal(x.first.releaseId,'r1');assert.equal(x.latest.releaseId,'r2');assert.equal(x.releaseRightsVerified,false);assert.equal(x.actualSourceVerified,false);p.macro.releases[1].availableAt=null;const y=review(p,opts).comparisons[1];assert.equal(y.latestStatus,'latest-unavailable');assert.equal(y.latest,null);assert.equal(y.first.releaseId,'r1');p.sources[0].rights='restricted';for(const z of review(p,opts).comparisons){assert.equal(z.forecast,null);assert.equal(z.first,null);assert.equal(z.latest,null);assert.equal(z.latestStatus,null);assert.ok(z.cutoffAt)}});

test('same-name distinct sources remain separate and cannot silently replace a prior forecast',()=>{const p=fixture();p.sources.push({...p.sources[0],id:'other',groupId:'other',sourceUrl:'https://other.example/'});p.metadata[1].sourceId='other';p.macro.forecasts[1].sourceUrl='https://other.example/f';let r=review(p,opts);assert.equal(r.histories.length,2);assert.equal(r.comparisons[0].status,'local-comparison-only');assert.equal(r.comparisons[0].forecast.id,'f1');let x=r.comparisons[1];assert.equal(x.status,'forecast-source-identity-review');assert.equal(x.candidateSourceCount,2);assert.equal(x.forecast,null);assert.equal(x.first,null);assert.equal(x.latest,null);p.sources[1].groupId='fixture';r=review(p,opts);assert.equal(r.comparisons[1].status,'forecast-source-identity-review');p.sources[1].rights='restricted';r=review(p,opts);assert.equal(r.comparisons[1].status,'forecast-source-identity-review');assert.equal(r.comparisons[1].forecast,null);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.modelEligible,false);assert.equal(r.sharedPublicationAllowed,false)});
test('source identity check does not use later availability or future publication at historical cutoff',()=>{const p=fixture();p.sources.push({...p.sources[0],id:'other',sourceUrl:'https://other.example/'});p.metadata[1].sourceId='other';p.macro.forecasts[1].sourceUrl='https://other.example/f';p.macro.forecasts[1].availableAt=at('2024-02-14');let r=review(p,opts);assert.equal(r.comparisons[1].status,'local-comparison-only');assert.equal(r.comparisons[1].forecast.id,'f1');p.macro.forecasts[1].publishedAt=at('2024-02-14');r=review(p,opts);assert.equal(r.comparisons[1].forecast.id,'f1');p.macro.forecasts[1].publishedAt=at('2024-02-05');p.macro.forecasts[1].availableAt=null;r=review(p,opts);assert.equal(r.comparisons[1].status,'forecast-availability-unknown');assert.equal(r.comparisons[1].forecast,null)});

test('market comparison reports exact declared anchor and gaps without certifying consecutive trading days',()=>{const p=fixture(),m=review(p,opts).histories[0].entries[0].marketReaction[0];assert.equal(m.anchorAt,'2024-02-01T12:00:00.000Z');assert.equal(m.anchorKind,'declared-forecast-availability');assert.equal(m.beforeGapHours,15);assert.equal(m.afterGapHours,9);assert.deepEqual(m.reviewReasons,[]);assert.equal(m.consecutiveTradingSessionsVerified,false);assert.equal(m.calendarVerified,false);assert.equal(m.priceRightsVerified,false);assert.equal(m.sourceVerified,false)});
test('market comparison explains missing, unavailable, conflicting and non-finite observations without fallback',()=>{const get=p=>review(p,opts).histories[0].entries[0].marketReaction[0];const cases=[['before-observation-missing',p=>p.market=p.market.filter(x=>!(x.ticker==='NDX'&&x.date==='2024-01-31'))],['after-observation-missing',p=>p.market=p.market.filter(x=>x.ticker!=='NDX'||x.date==='2024-01-31')],['close-value-missing',p=>p.market[0].close=null],['close-availability-unknown',p=>p.market[0].availableAt=null],['before-close-not-available-at-anchor',p=>p.market[0].availableAt='2024-02-01T13:00:00Z'],['after-close-not-available-at-review',p=>p.market[1].availableAt='2024-05-01T00:00:00Z'],['source-mismatch',p=>p.market[1].sourceRef='different'],['anchor-close-time-tie',p=>{p.market[1].closeAt='2024-02-01T12:00:00Z'}],['observation-gap-exceeds-seven-days',p=>{Object.assign(p.market[0],{date:'2024-01-20',closeAt:'2024-01-20T21:00:00Z',availableAt:'2024-01-20T21:01:00Z'})}],['non-finite-return',p=>p.market[0].close=1e-320]];for(const [reason,mutate] of cases){const p=fixture();mutate(p);const m=get(p);assert.equal(m.returnPct,null,reason);assert.ok(m.reviewReasons.includes(reason),reason+JSON.stringify(m.reviewReasons));assert.equal(m.consecutiveTradingSessionsVerified,false)}});

test('825 cross-category source metadata and revision/actual release pairing remain independent for seven declared outlook series',()=>{
 const p=fixture(),base=fixture(),definitions=[
 ['rate','policy rate','monthly','percent','2024-01','policy rate'],
 ['gdp','economic growth','quarterly','annualized-percent','2023-Q4','real growth'],
 ['earnings','corporate earnings','quarterly','currency','2023-Q4','USD'],
 ['capex','AI capital expenditure','annual','currency','2023','USD'],
 ['liquidity','money supply','monthly','currency','2024-01','USD'],
 ['fx','exchange rate','monthly','index-points','2024-01','index'],
 ['oil','oil price','monthly','currency','2024-01','USD per barrel']];
 p.macro.series=[];p.macro.forecasts=[];p.macro.releases=[];p.macro.windows=[];p.metadata=[];
 for(const [i,[id,metric,frequency,unit,period,basis]] of definitions.entries()){
  p.macro.series.push({...base.macro.series[0],id,metric,frequency,unit,basis});
  for(const f of base.macro.forecasts){const fid=id+'-'+f.id;p.macro.forecasts.push({...f,id:fid,seriesId:id,period,value:f.value+i,sourceUrl:'https://example.org/'+id});p.metadata.push({forecastId:fid,sourceId:'fixture',assumptionCodes:['base']});}
  for(const r of base.macro.releases)p.macro.releases.push({...r,id:id+'-'+r.id,seriesId:id,period,value:r.value+i,sourceUrl:'https://example.org/release-'+id});
  for(const w of base.macro.windows)p.macro.windows.push({...w,id:id+'-'+w.id,seriesId:id,period});
 }
 const r=review(p,opts);assert.equal(r.histories.length,7);assert.equal(r.comparisons.length,14);
 assert.equal(r.seriesCoverage.length,7);
 for(const g of r.seriesCoverage){
  assert.deepEqual([g.planned,g.matched,g.paired.length,g.periods.length,g.revised],[2,2,2,1,2]);
  assert.ok(g.paired.every(x=>x.firstReleaseId===g.definition.id+'-r1'));
 }
 for(const [id] of definitions){
  const history=r.histories.find(x=>x.seriesId===id);assert.equal(history.entries.length,2);
  const x=r.comparisons.find(x=>x.forecast?.id===id+'-f2');assert.ok(x);assert.equal(x.forecast.sourceUrl,'https://example.org/'+id);assert.equal(x.first.releaseId,id+'-r1');assert.equal(x.latest.releaseId,id+'-r2');
 }
 assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.modelEligible,false);assert.equal(r.automaticCollectionEnabled,false);
});

test('repeated cutoff and revised observations do not inflate the number of forecast pairs',()=>{
 const p=fixture();
 p.macro.windows.push({...p.macro.windows[1],id:'w3',cutoffAt:at('2024-02-11')});
 const g=review(p,opts).seriesCoverage[0];
 assert.deepEqual([g.planned,g.matched,g.paired.length,g.reused,g.periods.length,g.revised],[3,3,2,1,1,2]);
 assert.deepEqual(g.paired[1].windows,['w2','w3']);
 p.macro.releases[1].availableAt=at('2024-04-02');
 const delayed=review(p,opts).seriesCoverage[0];
 assert.equal(delayed.unavailable,2);assert.equal(delayed.revised,0);
 const prior=review(p,{...opts,asOf:at('2024-03-01')}).seriesCoverage[0];
 assert.equal(prior.unavailable,0);assert.equal(prior.revised,0);
});
test('held and unplanned series preserve coverage without inventing source links',()=>{
 const p=fixture();p.sources[0].rights='restricted';
 p.macro.series.push({...p.macro.series[0],id:'unused'});
 const [held,empty]=review(p,opts).seriesCoverage;
 assert.equal(held.held['forecast-rights-or-availability-review'],2);
 assert.deepEqual(held.paired,[]);assert.deepEqual(held.sourceIds,[]);
 assert.equal(empty.planned,0);assert.equal(empty.matched,0);
});

test('selected and initial assumptions share each actual edition, rounding ties do not reverse',()=>{
 const p=fixture(),read=()=>review(p,opts).comparisons[1].revision;
 assert.equal(read().firstGain,0);assert.equal(read().reversed,false);
 p.macro.releases[0].value=3.35;
 const x=read();
 assert.equal(x.status,'paired');assert.deepEqual(x.added,['cost']);assert.deepEqual(x.removed,['base']);
 assert.ok(x.firstGain>0&&x.revisedGain<0&&x.reversed);
 p.macro.releases[1].availableAt=null;
 assert.equal(read().revisedGain,null);assert.equal(read().reversed,null);
 assert.equal(read().firstGain,x.firstGain);
});
test('empty, removed and reordered assumptions are distinct, incomparable rights reveal no changes',()=>{
 const p=fixture(),read=()=>review(p,opts).comparisons[1].revision;
 p.metadata[1].assumptionCodes=[];assert.deepEqual(read().removed,['base']);
 p.metadata[0].assumptionCodes=[];assert.equal(read().state,'unspecified');
 p.metadata[0].assumptionCodes=['a','b'];p.metadata[1].assumptionCodes=['b','a'];
 assert.equal(read().state,'unchanged');p.sources[0].rights='restricted';assert.equal(read(),undefined);
});
test('out-of-order availability and future forecasts cannot be mistaken for new assumptions',()=>{
 const p=fixture(),read=()=>review(p,opts).comparisons[1].revision;
 p.macro.forecasts[0].availableAt=at('2024-02-07');
 assert.deepEqual(read(),{status:'order-review'});
 p.macro.forecasts[0].availableAt=at('2024-02-01');
 const expected=read();
 p.macro.forecasts.push({...p.macro.forecasts[1],id:'future',sourceVersion:'3',publishedAt:at('2024-02-15'),availableAt:at('2024-02-15')});
 p.metadata.push({forecastId:'future',sourceId:'fixture',assumptionCodes:['future']});
 assert.deepEqual(read(),expected);
});

function middleIssue(){
 const p=fixture();
 p.metadata[1].assumptionCodes=['base'];
 p.macro.forecasts.push({...p.macro.forecasts[0],id:'middle',sourceVersion:'mid',publishedAt:at('2024-02-03'),availableAt:at('2024-02-03'),value:3.2});
 p.metadata.push({forecastId:'middle',sourceId:'fixture',assumptionCodes:['rates']});
 return p;
}
test('intermediate premise return and per-vintage absolute error changes reconcile',()=>{
 const p=middleIssue(),r=review(p,opts).comparisons[1].revision,t=r.trail;
 assert.equal(t.restored,true);assert.equal(t.changes,2);
 assert.deepEqual(t.steps.map(x=>x.to),['middle','f2']);
 for(const k of ['firstGain','revisedGain'])assert.ok(Math.abs(t.steps.reduce((v,x)=>v+x[k],0)-r[k])<1e-10);
 assert.deepEqual(t.steps.map(x=>x.reversed),[true,false]);
 p.macro.forecasts.reverse();assert.deepEqual(review(p,opts).comparisons[1].revision,r);
 p.macro.releases.pop();assert.ok(review(p,opts).comparisons[1].revision.trail.steps.every(x=>x.revisedGain===null&&x.reversed===null));
});
test('do not bridge a delayed, out-of-order or simultaneous intermediate issue',()=>{
 const p=middleIssue(),m=p.macro.forecasts[2],read=()=>review(p,opts).comparisons[1].revision.trail;
 m.availableAt=at('2024-02-14');assert.deepEqual(read(),{status:'delayed'});
 m.availableAt=at('2024-02-06');assert.deepEqual(read(),{status:'order-review'});
 m.availableAt=m.publishedAt;
 p.macro.forecasts.push({...m,id:'peer',sourceVersion:'peer'});
 p.metadata.push({forecastId:'peer',sourceId:'fixture',assumptionCodes:['hidden']});
 assert.deepEqual(read(),{status:'ambiguous'});
});
test('published forecast hides later availability until the exact instant',()=>{
 const p=fixture(),future='2024-04-01T09:00:00+09:00';
 p.macro.forecasts[1].availableAt=future;
 const prior=review(p,{...opts,asOf:'2024-03-31T23:59:59.999Z'});
 assert.equal(JSON.stringify(prior).includes(future),false);
 const e=prior.histories[0].entries[1];
 assert.equal(e.availableAt,null);assert.equal(e.value,null);assert.deepEqual(e.marketReaction,[]);
 const now=review(p,opts);
 assert.equal(now.histories[0].entries[1].availableAt,future);
 assert.equal(now.comparisons[1].forecast.id,'f1');
});
test('late prices hide both availability timestamps and do not backfill the anchor',()=>{
 const p=fixture(),future='2024-05-01T00:00:00Z';
 p.market[0].availableAt=p.market[1].availableAt=future;
 const get=asOf=>review(p,{...opts,asOf}).histories[0].entries[0].marketReaction[0];
 const earlier=get(opts.asOf),later=get(future);
 assert.equal(earlier.beforeAvailableAt,null);assert.equal(earlier.afterAvailableAt,null);
 assert.equal(later.beforeAvailableAt,future);assert.equal(later.afterAvailableAt,future);
 assert.equal(earlier.returnPct,null);assert.equal(later.returnPct,null);
 assert.deepEqual(later.reviewReasons,['before-close-not-available-at-anchor']);
});
test('statistical reversals require paired rights-cleared forecasts and visible editions',()=>{
 const p=fixture(),summary=()=>review(p,opts).comparisons[1].revision?.editionSummary;
 p.macro.releases[0].value=3.5;
 assert.deepEqual(summary(),{count:2,reversals:1,ties:0});
 p.macro.releases[1].availableAt=null;assert.equal(summary(),undefined);
 p.macro.releases[1].availableAt=at('2024-03-13');p.sources[0].rights='restricted';
 assert.equal(summary(),undefined);
});

test('shared publication counts each version once across metrics and keeps repeated windows separate',()=>{
 const p=fixture(),m=p.macro;
 m.series.push({...m.series[0],id:'oil',metric:'oil'});
 m.forecasts.push({...m.forecasts[0],id:'oil1',seriesId:'oil',publishedAt:'2024-02-01T07:00:00-05:00'});
 p.metadata.push({...p.metadata[0],forecastId:'oil1'});
 m.windows.push({...m.windows[1],id:'w3',cutoffAt:at('2024-02-11')});
 const reg=()=>review(p,opts).sourceRegister;
 const original=reg(),[one,two]=original[0].documents;
 assert.equal(original[0].documents.length,2);
 assert.deepEqual(one.series,['cpi','oil']);assert.equal(one.publicationConflict,false);
 assert.equal(two.uniquePairs,1);assert.equal(two.reused,1);assert.deepEqual(two.windows,['w2','w3']);
 m.forecasts.reverse();m.windows.reverse();assert.deepEqual(reg(),original);
 m.forecasts[0].publishedAt=at('2024-01-31');assert.equal(reg()[0].documents[0].publicationConflict,true);
});
test('source register omits future publications and withholds gated document metadata',()=>{
 const p=fixture();p.sources[0].permissionRef='private-reference';
 p.macro.forecasts[1].availableAt=at('2024-05-01');
 const [g]=review(p,opts).sourceRegister;
 assert.equal(g.held,1);assert.equal(g.documents.length,1);
 assert.doesNotMatch(JSON.stringify(g),/private-reference|f2/);
 p.sources[0].paid=true;
 const [held]=review(p,opts).sourceRegister;assert.equal(held.held,2);assert.deepEqual(held.documents,[]);
 p.macro.windows=[];assert.deepEqual(review(p,{...opts,asOf:at('2024-01-01')}).sourceRegister,[]);
});
test('same group and host do not merge sources or assign withheld comparisons',()=>{
 const p=fixture();p.sources.push({...p.sources[0],id:'second'});p.metadata[1].sourceId='second';
 const groups=review(p,opts).sourceRegister;
 assert.deepEqual(groups.map(g=>g.sourceId),['fixture','second']);
 assert.deepEqual(groups.map(g=>g.documents[0].windows),[['w1'],[]]);
});

test('lead bands count the final planned window once, using forecast availability and first publication',()=>{
 const p=fixture(),m=p.macro;
 m.releases[0].availableAt=at('2024-02-15');
 m.windows.push({...m.windows[1],id:'early',cutoffAt:at('2024-02-10')});
 for(const [hours,i] of [[24,1],[72,2],[168,3],[167.999,2]]){
  m.forecasts[1].availableAt=new Date(Date.parse(at('2024-02-13'))-hours*3600000).toISOString();
  const x=review(p,opts).revisionLeads;
  assert.equal(x.targets,1);assert.equal(x.superseded,2);
  const g=x.groups[0];assert.equal(g.rows[0].windowId,'w2');
  assert.equal(g.bands[i].count,1);assert.equal(g.bands[i].tied,1);
  assert.equal(g.bands[i].common,1);assert.equal(g.bands[i].reversals,0);
  m.windows.reverse();assert.deepEqual(review(p,opts).revisionLeads,x);
 }
});
test('last held window prevents optimistic substitution and single issues do not imply improvement',()=>{
 const p=fixture();p.macro.forecasts[1].availableAt=null;
 const x=review(p,opts).revisionLeads;
 assert.equal(x.held,1);assert.deepEqual(x.groups,[]);
 p.macro.windows.pop();assert.equal(review(p,opts).revisionLeads.single,1);
});
test('revised comparison uses only periods with both editions and isolates scenarios',()=>{
 const p=fixture(),m=p.macro;
 m.releases[0].value=3.5;
 for(const f of [...m.forecasts]){
  m.forecasts.push({...f,id:f.id+'b',period:'2023-12'});
  p.metadata.push({...p.metadata.find(x=>x.forecastId===f.id),forecastId:f.id+'b'});
 }
 m.releases.push({...m.releases[0],id:'dec',period:'2023-12',value:2});
 m.windows.push({...m.windows[1],id:'dec',period:'2023-12'});
 const b=review(p,opts).revisionLeads.groups[0].bands[3];
 assert.equal(b.count,2);assert.equal(b.improved,1);assert.equal(b.common,1);
 assert.ok(Math.abs(b.firstMean)<1e-10);assert.ok(b.commonFirst>0&&b.commonRevised<0);assert.equal(b.reversals,1);
 for(const f of m.forecasts.filter(x=>x.period==='2023-12'))f.scenario='low';
 m.windows.at(-1).scenario='low';assert.equal(review(p,opts).revisionLeads.groups.length,2);
});
