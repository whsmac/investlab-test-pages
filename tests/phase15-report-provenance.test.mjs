import test from 'node:test';
import assert from 'node:assert/strict';
import {validateReportProvenance,reportLabel,APPROVED_REPORT_SOURCES} from '../src/market/phase15-report-provenance.mjs';
import {appendSectionEdition,sectionEditionView} from '../src/market/phase15-section-editions.mjs';
import {appendContractEdition,contractEditionView} from '../src/market/phase15-contract-editions.mjs';
import {appendSnapshot} from '../src/market/phase15-snapshots.mjs';
const knownAt='2026-12-27T12:00:00Z',source='Synthetic publisher',route='fixture-only',rightsUrl='https://fixture.invalid/terms',definition='synthetic market summary';
const a={id:'market_summary',route,source,originator:source,origin:'https://fixture.invalid',rightsUrl,definition,scope:'private-descriptive-only',automatedCollection:true,storage:true,display:true,checkedOn:'2026-12-26',validThrough:'2026-12-31'};
const row={sectionId:a.id,route,source,sourceUrl:'https://fixture.invalid/report/1',scope:a.scope,asOf:'2026-12-24',collectedAt:'2026-12-27T11:00:00Z',version:'v1',method:'synthetic test only',estimated:false,payload:{originalText:'Synthetic fixture'},report:{kind:'reported',publishedOn:'2026-12-25',originator:source,definition,rightsUrl}};
const routes=new Map([[a.id,route]]),options={routes,knownAt,approvedReports:[a]};
test('no live report source, or payload self-assertion; verified grant is explicit, exact, dated, private, and fail-closed',()=>{
 assert.equal(APPROVED_REPORT_SOURCES.length,0);
 assert.throws(()=>appendSectionEdition([],row,{routes,knownAt}));
 for(const patch of [{storage:false},{automatedCollection:false},{display:false},{validThrough:'2026-12-26'},{checkedOn:'2026-12-28'},{definition:'other'},{origin:'https://other.invalid'}])assert.throws(()=>appendSectionEdition([],row,{...options,approvedReports:[{...a,...patch}]}));
 assert.throws(()=>appendSectionEdition([],{...row,scope:'shared'},options));
 assert.throws(()=>appendSectionEdition([],{...row,estimated:true},options));
 for(const bad of [{publishedOn:'2026-12-28'},{rightsUrl:'https://other.invalid'},{kind:'actual'},{originator:''}])assert.throws(()=>appendSectionEdition([],{...row,report:{...row.report,...bad}},options));
 const log=appendSectionEdition([],row,options);assert.equal(sectionEditionView(log,a.id,options).edition.report.publishedOn,'2026-12-25');assert.equal(sectionEditionView(log,a.id,{routes,knownAt}).edition,null);
 assert.equal(appendSectionEdition(log,row,options).length,1);
 assert.throws(()=>appendSectionEdition(log,{...row,payload:{originalText:'different'}},options));
});
test('reported, estimate and forecast are distinct; official legacy unaffected; forecast not presented as actual',()=>{
 assert.equal(validateReportProvenance({asOf:'2026-12-24'},a.id),null);
 assert.equal(reportLabel(row.report),'보도값');
 const estimated={...row,estimated:true,report:{...row.report,kind:'estimated'}};
 assert.equal(reportLabel(validateReportProvenance(estimated,a.id,options)),'추정값');
 assert.throws(()=>validateReportProvenance({...estimated,forecast:true},a.id,options));
 const forecast={...estimated,forecast:true,report:{...row.report,kind:'forecast'}};
 assert.equal(reportLabel(validateReportProvenance(forecast,a.id,options)),'전망값');
});

test('same provenance gate applies to scalar append and complete contract table editions; no source bypass',()=>{
 const scalar={...row,itemId:'dram_price',unit:'USD per unit',value:12,basis:'fixture basis'};
 const scalarApproval={...a,id:scalar.itemId};
 const schema={id:scalar.itemId,route,unit:scalar.unit,source,sourceUrl:scalar.sourceUrl,method:scalar.method,basis:scalar.basis};
 const snapshotOptions={asOfNow:new Date(knownAt),schema,approvedReports:[scalarApproval]},scalarRoutes=new Map([[scalar.itemId,route]]);
 assert.throws(()=>appendSnapshot([],scalar,scalarRoutes,{asOfNow:new Date(knownAt),schema}));
 assert.equal(appendSnapshot([],scalar,scalarRoutes,snapshotOptions).length,1);
 const edition={...row,records:[{series:'dram',quarter:'2026-Q1',label:'서버 DRAM',forecast:false,estimated:false,lower:5,upper:10,source,sourceUrl:row.sourceUrl,asOf:row.asOf,version:row.version}],originalTableText:'Synthetic only'};
 const tableOptions={route,knownAt,approvedReports:[{...a,id:'contracts_table'}]};
 assert.throws(()=>appendContractEdition([],edition,{route,knownAt}));
 const log=appendContractEdition([],edition,tableOptions);
 assert.equal(contractEditionView(log,tableOptions).edition.report.kind,'reported');
 assert.equal(contractEditionView(log,{route,knownAt}).edition,null);
});
