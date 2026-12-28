import test from 'node:test';import assert from 'node:assert/strict';
import {FACTSET_QUARTERLY_RECEIPT as R,FACTSET_QUARTERLY_SOURCES as SOURCES,parseFactSetQuarterlyFacts,factSetQuarterWindow,factSetRevenueRevisions,createFactSetQuarterlyLocalReader} from '../src/market/phase15-factset-quarterly-local-report.mjs';
import {renderFactSetQuarterlyLocalReport} from '../src/ui/phase15-factset-quarterly-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const day='2026-12-29';
const fixture=()=>({format:'INVESTLAB_FACTSET_SP500_QUARTERLY_REVISIONS_V1',publisher:'FactSet Research Systems Inc.',index:'S&P 500',unit:'percent',recordedAt:R.recordedAt,sources:SOURCES,
 quarterly:{reportDate:'2026-10-23',source:'oct',page:3,latestReportingCompaniesPct:24,rows:Array.from({length:20},(_,i)=>({quarter:Math.floor((2021*4+3+i)/4)+'-Q'+((2021*4+3+i)%4+1),status:i===19?'blended':'reported',netMarginPct:8+i/10}))},
 laterMargins:['2025-Q3','2026-Q3'].map(quarter=>({quarter,reportDate:'2026-12-18',source:'dec18',page:22,status:'reported-finality-unverified',netMarginPct:11})),
 revenueForecasts:[['2026-09-30','2026-11-20','nov',22,'retrospective-reference'],['2026-10-23','2026-10-23','oct',null,'report-date'],['2026-11-20','2026-11-20','nov',22,'report-date'],['2026-12-11','2026-12-11','dec11',15,'report-date']].map(([asOf,reportDate,source,page,basis])=>({target:'CY2027',asOf,reportDate,source,page,basis,status:'estimate',revenueGrowthPct:7}))});
const parse=j=>parseFactSetQuarterlyFacts(JSON.stringify(j),day);
test('B175 report dates, mixed final quarter and two later reports stay separate; 3 periods and no guessed daily data',()=>{
 const data=parse(fixture());assert.equal(data.rows.length,20);assert.equal(data.rows.filter(r=>r.status==='reported').length,19);assert.equal(data.rows.at(-1).status,'blended');assert.equal(data.laterMargins.length,2);assert.equal(data.revenueForecasts[0].basis,'retrospective-reference');assert.notEqual(data.revenueForecasts[0].asOf,data.revenueForecasts[0].reportDate);
 for(const [p,count] of [['6m',3],['1y',5],['3y',13],['1d',0],['1w',0],['1m',0]])assert.equal(factSetQuarterWindow(data.rows,p).rows.length,count);
 for(const mutate of [j=>j.quarterly.rows[19].status='reported',j=>j.quarterly.rows[1].quarter='2021-Q4',j=>j.revenueForecasts[0].reportDate='2026-09-30',j=>j.laterMargins[0].status='reported',j=>j.revenueForecasts[1].target='CY2026',j=>j.quarterly.rows[2].netMarginPct=null]){
  const j=fixture();mutate(j);assert.throws(()=>parse(j));
 }
 assert.throws(()=>parseFactSetQuarterlyFacts(JSON.stringify(fixture()),'2026-12-17'));
});
test('B175 annual latest only when exact B149 restored; earlier net margin stays absent',()=>{
 const d=parse(fixture()),a={status:'ready',data:{verified:true,reportDate:'2026-12-18',rows:[{year:2027,status:'estimate',netMarginPct:13,revenueGrowthPct:8}]}};
 assert.equal(factSetRevenueRevisions(d,null).length,4);assert.equal(factSetRevenueRevisions(d,{...a,data:{...a.data,verified:false}}).length,4);
 const rows=factSetRevenueRevisions(d,a);assert.equal(rows.length,5);assert.equal(rows.at(-1).source,'b149');assert.equal(rows.at(-1).netMarginPct,13);assert.ok(rows.slice(0,4).every(r=>r.netMarginPct===undefined));assert.equal(d.revenueForecasts.length,4);
});
test('B175 exact-only reader rejects other file; late read or cleared account does not restore values',async()=>{
 const r=createFactSetQuarterlyLocalReader({now:()=>new Date(day)}),bytes=new Uint8Array(R.jsonBytes);
 await r.open({size:bytes.length,arrayBuffer:async()=>bytes.buffer});assert.equal(r.view('3y').status,'error');assert.equal(r.view('3y').data,null);
 let done;const pending=r.open({size:bytes.length,arrayBuffer:()=>new Promise(resolve=>done=resolve)});r.clear();done(bytes.buffer);await pending;assert.equal(r.view('3y').status,'idle');
});
test('B175 period chart and later report separate; no B149 values without exact restored receipt',()=>{
 const d=parse(fixture()),reader={view:p=>({status:'ready',message:'fixture',readAt:'time',data:d,period:factSetQuarterWindow(d.rows,p)})};
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const ui=renderFactSetQuarterlyLocalReport(reader,null,'3y');assert.match(ui.textContent,/24% 기업 발표/);assert.match(ui.textContent,/후기 보고판 별도 비교/);assert.match(ui.textContent,/12\/18 최신 참고행 미복원/);
  assert.equal(descendants(ui).filter(n=>n.tag==='rect').length,13);assert.equal(descendants(ui).filter(n=>n.tag==='svg').length,1);
  const short=renderFactSetQuarterlyLocalReport(reader,null,'1m');assert.match(short.textContent,/분기 자료 미지원/);assert.ok(!descendants(short).some(n=>n.tag==='svg'));
 }finally{globalThis.document=old;}
});
