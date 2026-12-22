import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizePrivateSourceSnapshots as summarize} from '../src/analysis/phase2-private-source-snapshot.mjs';
const ownerId='synthetic-owner';
const base={format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',scope:'private-descriptive-only',historicalPointInTimeEligible:false,modelEligible:false,publishedAt:null,verifiedAvailableAt:null,collectedAt:null,rightsBasis:'test fixture only',vintageClass:'test fixture only'};
const m2={...base,sourceProvider:'Federal Reserve Board',sourceUrl:'https://www.federalreserve.gov/releases/h6/',rightsUrl:'https://www.federalreserve.gov/disclaimer.htm',seriesId:'H6/H6_M2/M2.M',unit:'USD billions',frequency:'monthly',rowFields:['observationMonth','rawValue'],sourceSha256:'a'.repeat(64),rows:[['2020-01','123.45'],['2020-02','125.00']]};
const pos=['Open_Interest_All','Asset_Mgr_Positions_Long_All','Asset_Mgr_Positions_Short_All','Asset_Mgr_Positions_Spread_All'];
const cftc={...base,sourceProvider:'CFTC',sourceUrl:'https://publicreporting.cftc.gov/Commitments-of-Traders/TFF-Futures-Only/gpe5-46if/about_data',rightsUrl:'https://www.cftc.gov/data',unit:'contracts',frequency:'as-reported',reportScope:'futures-only',category:'asset-manager-institutional',seriesId:'13874A',contractRoot:'ES',sourceSha256:'b'.repeat(64),rowFields:['observationDate',...pos],rows:[['2020-02-01',100,20,30,5]]};
const report={...base,sourceProvider:'CFTC',sourceUrl:'https://www.cftc.gov/dea/futures/financial_lf.htm',rightsUrl:'https://www.cftc.gov/data',unit:'contracts',reportScope:'futures-only',category:'asset-manager-institutional',normalizedRowsSha256:'c'.repeat(64),sourcePageBytesHash:null,rowFields:['observationDate','contractRoot','contractCode',...pos],rows:[['2020-02-02','ES','13874A',100,20,30,5],['2020-02-02','NQ','209742',90,15,20,4]]};
const doc=(payload,document_key='test-1')=>({user_id:ownerId,module:'research_reference',revision:1,document_key,payload});
const run=(...docs)=>summarize(docs,{ownerId});
test('three explicit shapes; only counts, period and eligibility, not raw data',()=>{
 const r=run(doc(m2),doc(cftc,'test-2'),doc(report,'test-3'));
 assert.equal(r.storedRows,5);assert.equal(r.documents,3);assert.deepEqual(r.series.ES,{storedRows:2,first:'2020-02-01',last:'2020-02-02',uniqueObservations:2,conflictingObservations:0});
 assert.equal(r.modelEligible,false);assert.equal(r.historicalPointInTimeEligible,false);assert.equal(r.rawValuesIncluded,false);assert.ok(!JSON.stringify(r).includes('123.45'));
});
test('wrong owner, module, revision and duplicate document keys rejected',()=>{
 for(const patch of [{user_id:'other'},{module:'ledger'},{revision:2},{document_key:''}])assert.throws(()=>run({...doc(m2),...patch}));
 assert.throws(()=>run(doc(m2),doc(cftc)));assert.throws(()=>summarize([doc(m2)]));
});
test('explicit source/rights restrictions reject third party and VIX',()=>{
 for(const patch of [{sourceProvider:'FRED'},{sourceUrl:'https://fred.stlouisfed.org/'},{rightsUrl:'https://example.org'},{seriesId:'VIX'},{sourceSha256:'invalid'}])assert.throws(()=>run(doc({...m2,...patch})));
});
test('reject eligibility escalation and missing or invalid timestamps',()=>{
 for(const patch of [{historicalPointInTimeEligible:true},{modelEligible:true},{publishedAt:undefined},{verifiedAvailableAt:'2020-02-30T00:00:00Z'},{publishedAt:'2020-02-02T00:00:00Z',verifiedAvailableAt:'2020-02-01T00:00:00Z'}])assert.throws(()=>run(doc({...m2,...patch})));
});
test('reject malformed M2 month/value and duplicate month',()=>{
 for(const rows of [[['2020-13','1']],[['1999-12','1']],[['2020-01',1]],[['2020-01','1e3']],[['2020-01','0']],[['2020-01','1'],['2020-01','2']]])assert.throws(()=>run(doc({...m2,rows})));
});
test('reject mixed contract identifier, 13F, combined scope and bad date/count',()=>{
 for(const patch of [{seriesId:'209742'},{seriesId:'13F'},{reportScope:'combined'},{rows:[['2020-02-30',100,20,30,5]]},{rows:[['2020-02-01',100,101,30,5]]},{rows:[['2020-02-01',100,-1,30,5]]},{rows:[['2020-02-01',100,1.2,30,5]]}])assert.throws(()=>run(doc({...cftc,...patch})));
 assert.throws(()=>run(doc({...report,rows:[['2020-02-02','ES','209742',100,20,30,5]]})));
});
test('different vintages retained; repeated and changed observations separately counted',()=>{
 const same={...cftc,sourceSha256:'d'.repeat(64)};
 const changed={...cftc,sourceSha256:'e'.repeat(64),rows:[['2020-02-01',100,21,30,5]]};
 const r=run(doc(cftc),doc(same,'test-2'),doc(changed,'test-3'));
 assert.equal(r.series.ES.storedRows,3);assert.equal(r.series.ES.uniqueObservations,1);assert.equal(r.series.ES.conflictingObservations,1);
});
test('empty source collection reports no observations, never ready for models',()=>{
 assert.deepEqual(run(),{documents:0,storedRows:0,series:{},descriptiveOnly:true,historicalPointInTimeEligible:false,modelEligible:false,rawValuesIncluded:false});
});
test('Treasury exact term order and percent strings, negative real yields preserved',()=>{
 const p={...base,sourceProvider:'U.S. Department of the Treasury',seriesId:'TREASURY_REAL',sourceUrl:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_real_yield_curve_rates',rightsUrl:'https://www.copyright.gov/title17/92chap1.html',unit:'percent',frequency:'daily',sourceSha256:'f'.repeat(64),rowFields:['observationDate','5 YR','7 YR','10 YR','20 YR','30 YR'],rows:[['2020-01-02','-0.10','0.10','0.20','0.50','0.80']]};
 assert.equal(run(doc(p)).series.TREASURY_REAL.storedRows,1);
 assert.throws(()=>run(doc({...p,rowFields:['observationDate','7 YR','5 YR','10 YR','20 YR','30 YR']})));
 assert.throws(()=>run(doc({...p,rows:[['2020-01-02',null,'0.10','0.20','0.50','0.80']]})));
});
test('BLS missing month remains explicit, footnotes required, bounds enforced',()=>{
 const p={...base,sourceProvider:'U.S. Bureau of Labor Statistics',seriesId:'LNS14000000',sourceUrl:'https://api.bls.gov/publicAPI/v2/timeseries/data/',rightsUrl:'https://www.bls.gov/opub/copyright-information.htm',unit:'percent',frequency:'monthly',sourceSha256:'f'.repeat(64),rowFields:['observationMonth','rawValue','footnotes'],rows:[['2025-09','4.1',[{}]],['2025-10',null,[{code:'9',text:'synthetic test'}]]]};
 const g=run(doc(p));assert.equal(g.series.LNS14000000.missingRows,1);assert.equal(g.storedRows,2);assert.equal(g.modelEligible,false);
 for(const rows of [[['2025-10',null,[]]],[['2025-10','-',[]]],[['2025-10','101',[]]],[['2025-10','4.1','note']]])assert.throws(()=>run(doc({...p,rows})));
});
test('historical Treasury source contract preserves missing and absent maturities; compare matching terms only',()=>{
 const terms=['1 Mo','2 Mo','3 Mo','4 Mo','6 Mo','1 Yr','2 Yr','3 Yr','5 Yr','7 Yr','10 Yr','20 Yr','30 Yr'];
 const date='2020-01-02';
 const p={...base,sourceProvider:'U.S. Department of the Treasury',seriesId:'TREASURY_NOMINAL',sourceUrl:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve',rightsUrl:'https://www.copyright.gov/title17/92chap1.html',unit:'percent',frequency:'daily',sourceSha256:'f'.repeat(64),rowFields:['observationDate',...terms],rows:[[date,null,...terms.slice(1).map(()=> '1.00')]],sourceHeader:['date',...terms.map(t=>t.toLowerCase())],sourceRowCount:1,selectedRowCount:1,partitionFirst:date,partitionLast:date,missingPolicy:'original-empty-string-to-null'};
 const full={...base,sourceProvider:p.sourceProvider,seriesId:p.seriesId,sourceUrl:p.sourceUrl,rightsUrl:p.rightsUrl,unit:p.unit,frequency:p.frequency,sourceSha256:'e'.repeat(64),rowFields:['observationDate',terms[0],'1.5 Month',...terms.slice(1)],rows:[[date,'2','3',...terms.slice(1).map(()=> '1.0')]]};
 const g=run(doc(p),doc(full,'new'));assert.equal(g.series.TREASURY_NOMINAL.storedRows,2);assert.equal(g.series.TREASURY_NOMINAL.uniqueObservations,1);assert.equal(g.series.TREASURY_NOMINAL.conflictingObservations,0);assert.equal(g.series.TREASURY_NOMINAL.missingCells,1);
 const changed=structuredClone(full);changed.rows[0][4]='1.01';assert.equal(run(doc(p),doc(changed,'x')).series.TREASURY_NOMINAL.conflictingObservations,1);
 for(const patch of [{missingPolicy:undefined},{partitionFirst:'2020-01-01'},{sourceHeader:['wrong',...terms]},{selectedRowCount:0}])assert.throws(()=>run(doc({...p,...patch})));
});
test('private statement review excluded after owner and duplicate checks',()=>{
 const review=doc({format:'INVESTLAB_PRIVATE_STATEMENT_REVIEW_V1',status:'review_only',rows:[{private:true}]},'statement_review_fixture')
 assert.deepEqual(run(review,doc(m2)),run(doc(m2)))
 assert.throws(()=>run({...review,user_id:'other'}))
 assert.throws(()=>run(review,review))
 assert.throws(()=>run({...review,document_key:'unknown'}))
})
const fed={...m2,seriesId:'H41/H41/RESPPALDP_N.WW',sourceUrl:'https://www.federalreserve.gov/releases/h41/',frequency:'weekly',unit:'USD millions',rowFields:['observationPeriod','rawValue'],rows:[['2025-01-01','0']]}
test('Fed levels preserve zero, dates, units, source and eligibility',()=>{
 assert.equal(run(doc(fed)).storedRows,1)
 for(const patch of [{unit:'percent'},{sourceUrl:m2.sourceUrl},{modelEligible:true},{frequency:'monthly'},{rows:[['2025-01-02','1']]},{rows:[['2025-01-01','-1']]},{seriesId:'H41/H41/RESPPMA_N.WW'}])
  assert.throws(()=>run(doc({...fed,...patch})))
})
test('H10 missing days remain missing, reject sentinel and duplicate dates',()=>{
 const fx={...fed,seriesId:'H10/H10/RXI_N.B.KO',frequency:'daily',sourceUrl:'https://www.federalreserve.gov/releases/h10/',unit:'KRW per USD',rows:[['2025-01-01',null]]}
 assert.equal(run(doc(fx)).series[fx.seriesId].missingRows,1)
 for(const rows of [[...fx.rows,...fx.rows],[['2025-01-01','-9999']],[['2025-01-04','1200']]])assert.throws(()=>run(doc({...fx,rows})))
})
test('H8 annualized growth and G17 index have distinct periods',()=>{
 const q={...fed,seriesId:'H8/H8/B1001NCBCQG',frequency:'quarterly',sourceUrl:'https://www.federalreserve.gov/releases/h8/',unit:'percent annual growth break adjusted',rows:[['2024Q4','-2.1']]}
 const m={...fed,seriesId:'G17/IP_MARKET_GROUPS/IP.B50001.S',frequency:'monthly',sourceUrl:'https://www.federalreserve.gov/releases/g17/',unit:'index 2022=100',rows:[['2024-12','100']]}
 assert.equal(run(doc(q),doc(m,'other')).storedRows,2)
 for(const p of [{...m,rows:q.rows},{...q,rows:m.rows}])assert.throws(()=>run(doc(p)))
})
import {fedCoverageReview} from '../src/analysis/phase2-fed-coverage.mjs'
test('stored coverage is separate from live values and has no model eligibility',()=>{
 const a=fedCoverageReview()
 assert.equal(a.series.length,12)
 assert.equal(a.rows,34782)
 assert.equal(a.missing,1040)
 assert.equal(a.available,33742)
 assert.ok(a.series.every(x=>x.label && !('values' in x) && x.count>x.missing))
 assert.equal(a.modelEligible,false)
 a.series[0].count=0
 assert.equal(fedCoverageReview().rows,34782)
})
import {reviewFedWeeklyChanges} from '../src/analysis/phase2-private-source-snapshot.mjs'
const weekly=(key,values)=>doc({...fed,seriesId:'H41/H41/'+key+'_N.WW',rows:values.flatMap((v,i)=>v?[[new Date(Date.UTC(2024,0,3+i*7)).toISOString().slice(0,10),String(v)]]:[])},key)
test('weekly pairs exclude both changes around a missing value',()=>{
 const a=weekly('RESPPMA',[10,11,12,9,8,6]),b=weekly('RESH4R',[10,11,null,9,8,6])
 const [r,none]=reviewFedWeeklyChanges([a,b],{ownerId})
 assert.equal(r.n,3);assert.equal(r.correlation,1);assert.equal(none.correlation,null)
 assert.throws(()=>reviewFedWeeklyChanges([a,b],{ownerId:'other'}))
 assert.throws(()=>reviewFedWeeklyChanges([a,b,{...weekly('RESH4R',[9]),document_key:'conflict'}],{ownerId}))
})
test('constant levels have no correlation estimate',()=>{
 const [r]=reviewFedWeeklyChanges([weekly('RESPPMA',[1,1,1,1]),weekly('RESH4R',[1,3,5,6])],{ownerId})
 assert.equal(r.correlation,null)
})

import {reviewTffPositionRuns as runs} from '../src/analysis/phase2-private-source-snapshot.mjs';
const windowTff={ownerId,from:'2026-11-01',to:'2026-12-31'};
const paired=(date,es,nq,oi=100)=>[[date,'ES','13874A',oi,es,0,0],[date,'NQ','209742',oi,nq,0,0]];
const tffDoc=(rows,key="fixture")=>["ES","NQ"].map(root=>doc({...cftc,contractRoot:root,seriesId:root==="ES"?"13874A":"209742",rows:rows.filter(r=>r[1]===root).map(r=>[r[0],...r.slice(3)])},key+root));
const startTff=paired('2026-11-03',10,10),midTff=paired('2026-11-10',12,8),endTff=paired('2026-11-17',14,6);
test('TFF sorts dates, counts repeated reports once and respects the inclusive window',()=>{
 const docs=[...tffDoc([...endTff,...startTff,...midTff]),...tffDoc(midTff,'duplicate')];
 const r=runs(docs,windowTff);
 assert.equal(r.weekly.opposite,2);
 assert.deepEqual(r.current.ES,{direction:1,changes:2,start:'2026-11-03',end:'2026-11-17',calendarDays:14});
 assert.equal(r.current.NQ.direction,-1);
 assert.equal(runs(docs,{...windowTff,to:'2026-11-10'}).current.ES.changes,1);
 assert.equal(runs(docs,{...windowTff,from:'2026-11-17'}).current.NQ,null);
 assert.equal(r.historicalPointInTimeEligible||r.modelEligible||r.actualOrders||JSON.stringify(r).includes(ownerId),false);
});
test('TFF normalizes by interest and excludes spread, flat breaks only that root',()=>{
 const rows=[...startTff,...paired('2026-11-10',20,15,200)];
 rows[2][6]=50;
 const r=runs([...tffDoc(rows)],windowTff);
 assert.equal(r.weekly.oneOrBothFlat,1);
 assert.equal(r.current.ES,null);
 assert.equal(r.current.NQ.direction,-1);
});
test('TFF conflicting reports cannot be resolved by arrival order',()=>{
 const docs=[...tffDoc([...startTff,...midTff,...endTff]),...tffDoc(paired('2026-11-10',11,8),'conflict'),...tffDoc(midTff,'again')];
 const r=runs(docs,windowTff);
 assert.equal(r.conflicts,1);
 assert.equal(r.current.NQ,null);
 assert.deepEqual(r,runs(docs.reverse(),windowTff));
});
test('TFF no bridging incomplete, zero-interest or absent observations',()=>{
 for(const [rows,key] of [[[midTff[0]],'missingSide'],[paired('2026-11-10',0,0,0),'zeroInterest'],[[],'irregularIntervals']]){
  const r=runs([...tffDoc([...startTff,...rows,...endTff])],windowTff);
  assert.equal(r[key],1);
  assert.equal(r.current.ES,null);
  assert.equal(r.weekly.opposite,0);
 }
});
test('TFF change of cadence, Monday-Wednesday-Monday and missing Wednesday',()=>{
 const rows=['08','14','16','21','28'].flatMap((d,i)=>paired('2026-12-'+d,i,i));
 const r=runs([...tffDoc(rows)],{...windowTff,to:'2026-12-21'});
 assert.equal(r.transitionBreaks,1);
 assert.equal(r.semiweekly.bothUp,2);
 assert.equal(r.current.NQ.calendarDays,7);
 const after=runs([...tffDoc(rows)],windowTff);
 assert.equal(after.current.NQ,null);
 assert.equal(after.irregularIntervals,1);
});
test('TFF owner and date guards',()=>{
 assert.throws(()=>runs([...tffDoc(startTff)],{...windowTff,ownerId:'another'}),/owner/);
 for(const from of ['2026-11-31','1999-12-31','2027-01-01'])assert.throws(()=>runs([],{...windowTff,from}),/window/);
});
test('TFF historical and paired reports share one observation per root and date',()=>{
 const docs=[...tffDoc([...startTff,...midTff]),doc({...report,rows:midTff},'same'),doc({...report,rows:paired('2026-11-17',11,7)},'next')];
 const r=runs(docs,windowTff);
 assert.equal(r.pairedDates,3);
 assert.equal(r.weekly.bothDown,1);
 assert.equal(r.current.ES.changes,1);
 assert.equal(r.current.ES.direction,-1);
});
test('TFF distinguishes denominator changes, flat shares and opposite net changes',()=>{
 const docs=tffDoc([...startTff,...paired('2026-11-10',15,10,200),...paired('2026-11-17',30,10,400)]);
 const r=runs(docs,windowTff);
 assert.deepEqual(r.agreement.weekly.ES,{sameDirection:0,oppositeDirection:1,interestOnly:0,shareFlat:1,bothFlat:0});
 assert.equal(r.agreement.weekly.NQ.interestOnly,2);
 assert.equal(r.current.NQ.direction,-1);
});
test('TFF signed short net positions, balanced positions and cadence separation',()=>{
 const rows=[...paired('2026-12-08',1,1),...paired('2026-12-14',0,0),...paired('2026-12-16',0,0,200)];
 rows[2][5]=10;
 rows[4][5]=15;
 const r=runs(tffDoc(rows),windowTff);
 assert.equal(r.agreement.semiweekly.ES.oppositeDirection,1);
 assert.equal(r.current.ES.direction,1);
 assert.equal(r.agreement.semiweekly.NQ.bothFlat,1);
 assert.equal(Object.values(r.agreement.weekly.ES).reduce((a,b)=>a+b,0),0);
});
test('TFF agreement totals match eligible pairs even with a gap',()=>{
 const rows=[...startTff,...midTff,...endTff,...paired('2026-12-08',1,2)];
 const r=runs(tffDoc(rows),windowTff);
 for(const root of ['ES','NQ']){
  assert.equal(r.agreement.weekly[root].sameDirection,2);
  assert.equal(Object.values(r.agreement.weekly[root]).reduce((a,b)=>a+b,0),r.weekly.opposite);
 }
});
test('TFF compares rates per day, not total moves across unequal spans',()=>{
 const rows=[...paired('2026-12-14',10,60),...paired('2026-12-16',12,56),...paired('2026-12-21',17,51)];
 const r=runs(tffDoc(rows),windowTff);
 assert.equal(r.pace.semiweekly.ES.steady,1);
 assert.equal(r.pace.semiweekly.NQ.slower,1);
 assert.doesNotThrow(()=>JSON.stringify(r));
});
test('TFF faster falls and rises are distinct from reversals and flat intervals',()=>{
 const rows=[...startTff,...midTff,...paired('2026-11-17',16,4),...paired('2026-11-24',16,6)];
 const r=runs(tffDoc(rows),windowTff);
 assert.deepEqual(r.pace.weekly.ES,{faster:1,slower:0,steady:0,reversal:0,includesFlat:1});
 assert.deepEqual(r.pace.weekly.NQ,{faster:1,slower:0,steady:0,reversal:1,includesFlat:0});
});
test('TFF never compares pace across missing weeks or a cadence boundary',()=>{
 const rows=[...startTff,...midTff,...paired('2026-12-01',10,10),...paired('2026-12-08',5,5),...paired('2026-12-14',4,4),...paired('2026-12-16',3,3)];
 assert.deepEqual(runs(tffDoc(rows),windowTff).pace,runs([],windowTff).pace);
});
