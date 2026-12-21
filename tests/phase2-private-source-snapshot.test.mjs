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
