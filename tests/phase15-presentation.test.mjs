import test from 'node:test';
import assert from 'node:assert/strict';
import {byId} from '../src/market/phase15-registry.mjs';
import {prepareIndicatorDisplay,observedPercentile} from '../src/market/phase15-presentation.mjs';
import {periodView} from '../src/market/phase15-model.mjs';
const monthly=(count,year=2017)=>Array.from({length:count},(_,i)=>({date:new Date(Date.UTC(year,i,1)).toISOString().slice(0,10),value:100+i}));
const item=(id,rows,extra={})=>({...byId.get(id),rows,status:'정상',detail:'fixture',lastAsOf:rows.at(-1)?.date,...extra});
test('inflation level is not plotted as percent; exact monthly comparison rates derive once and original unchanged',()=>{
 const rows=monthly(15,2025),raw=item('cpi_headline',rows,{valueBasis:'monthly-index-level'});
 const r=prepareIndicatorDisplay(raw,'1m');
 assert.equal(r.rows.length,3);assert.equal(r.unit,'%');assert.equal(r.rows.at(-1).rawLevel,114);
 assert.ok(Math.abs(r.rows.at(-1).value-(114/102-1)*100)<1e-12);
 assert.equal(rows.at(-1).value,114);assert.equal(r.references[0].value,2);
 assert.ok(r.analysisNotes.some(s=>s.startsWith('전월비')));assert.ok(r.analysisNotes.some(s=>s.startsWith('3개월 연율')));
 assert.equal(periodView(r,r.rows,'1m').change.unit,'bp');
});
test('unknown inflation basis withheld, reported YoY not converted as if index, latest missing annual comparison not backfilled',()=>{
 const rows=monthly(15,2025);
 assert.equal(prepareIndicatorDisplay(item('pce_core',rows),'1m').rows.length,0);
 const yoy=[{date:'2026-10-01',value:2.5},{date:'2026-11-01',value:2.8}];
 const x=prepareIndicatorDisplay(item('pce_core',yoy,{valueBasis:'yoy-percent'}),'1m');assert.equal(x.rows.at(-1).value,2.8);
 assert.match(x.analysisNotes[0],/산출하지 않음/);
 const gap=prepareIndicatorDisplay(item('cpi_core',rows.filter(r=>r.date!=='2025-03-01'),{valueBasis:'monthly-index-level'}),'1m');assert.equal(gap.rows.length,0);assert.equal(gap.status,'부분 자료');
});
test('valuation 10-year reference only explicit approved full monthly sampling, no short or ambiguous averages',()=>{
 const rows=monthly(120),raw=item('sp500_forward_pe',rows,{cadence:'월간'});
 assert.equal(prepareIndicatorDisplay(raw,'1y').references[0].value,undefined);
 const spec={approved:true,sampling:'monthly',years:10};
 const ready=prepareIndicatorDisplay({...raw,referenceSpec:spec},'1y');
 assert.equal(ready.references[0].observations,120);assert.equal(ready.references[0].value,159.5);assert.equal(ready.references[0].baseline,rows[0].date);
 assert.equal(raw.references[0].value,undefined);
 const short=prepareIndicatorDisplay({...raw,rows:rows.slice(1),referenceSpec:spec},'1y');assert.equal(short.references[0].value,undefined);
 assert.equal(prepareIndicatorDisplay({...raw,cadence:'일간',referenceSpec:spec},'1y').references[0].value,undefined);
});
test('sentiment compares only recorded lines and rank requires complete explicitly supplied sample dates',()=>{
 const rows=[{date:'2026-12-20',value:25},{date:'2026-12-21',value:50},{date:'2026-12-22',value:75}];
 const spec={approved:true,expectedDates:rows.map(r=>r.date)};
 assert.deepEqual(observedPercentile(rows,spec),{value:2.5/3*100,asOf:'2026-12-22',baseline:'2026-12-20',observations:3});
 assert.equal(observedPercentile(rows.slice(1),spec),null);
 assert.equal(observedPercentile(rows,{...spec,approved:false}),null);
 const x=prepareIndicatorDisplay(item('cnn_fear_greed',rows,{percentileSpec:spec}),'1m');
 assert.ok(x.analysisNotes.includes('75 기준선 이상'));assert.ok(x.analysisNotes.some(s=>s.startsWith('확인된 표본 백분위')));
});
test('flow cumulative calculation only exact disjoint covered period and explicit unit/basis, no gap fill',()=>{
 const rows=[{date:'2026-12-01',start:'2026-11-16',end:'2026-12-01',value:10,unit:'USD m',basis:'net fixture',estimated:true},{date:'2026-12-15',start:'2026-12-02',end:'2026-12-15',value:-3,unit:'USD m',basis:'net fixture',estimated:true}];
 const raw=item('retail_buying',rows,{unit:'USD m',flowSpec:{approved:true,basis:'net fixture',unit:'USD m'}});
 const x=prepareIndicatorDisplay(raw,'1m');assert.match(x.analysisNotes.at(-1),/누적 7 USD m/);assert.match(x.analysisNotes.at(-1),/부호 전환 2026-12-15/);
 assert.match(prepareIndicatorDisplay({...raw,rows:[{...rows[0]}, {...rows[1],start:'2026-12-03'}]},'1m').analysisNotes.at(-1),/확인 부족/);
 assert.match(prepareIndicatorDisplay({...raw,flowSpec:undefined},'1m').analysisNotes.at(-1),/확인 대기/);
});
test('rights-held VIX cannot leak unapproved online values, metadata or derived reference through display preparation',()=>{
 const raw=item('vix',[{date:'2026-12-26',value:999}],{version:'injected',sourcePublishedOn:'2026-12-26',references:[{value:999,label:'injected'}]});
 const x=prepareIndicatorDisplay(raw,'1m');assert.equal(x.rows.length,0);assert.equal(x.version,null);assert.equal(x.lastAsOf,null);assert.deepEqual(x.references.map(r=>r.value),[20,30]);assert.match(x.detail,/온라인 개인 연구 승인.*이용조건 확인 대기/);
});

test('parity progress register lists every 47+12 item once and never confuses source connection with final parity',async()=>{
 const {readFileSync}=await import('node:fs');
 const {INDICATORS,SECTIONS}=await import('../src/market/phase15-registry.mjs');
 const doc=readFileSync(new URL('../docs/phase15-parity-progress-20261226.md',import.meta.url),'utf8');
 const ids=[...doc.matchAll(/\(\x60([a-z0-9_]+)\x60\) \|/g)].map(m=>m[1]);
 assert.deepEqual(ids.sort(),[...INDICATORS.filter(x=>x.tracker).map(x=>x.id),...SECTIONS.map(x=>x.id)].sort());
 assert.equal(ids.length,59);assert.equal((doc.match(/\| 미완료 \|/g)||[]).length,59);
});
