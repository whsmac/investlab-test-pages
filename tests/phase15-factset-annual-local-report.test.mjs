import test from 'node:test';import assert from 'node:assert/strict';
import {parseFactSetAnnualFacts,createFactSetAnnualLocalReader,FACTSET_ANNUAL_URL} from '../src/market/phase15-factset-annual-local-report.mjs';
import {renderFactSetAnnualLocalReport} from '../src/ui/phase15-factset-annual-local-report-ui.mjs';import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const now=()=>new Date('2026-12-28T14:42:00Z'),day='2026-12-28',fixture=()=>({format:'INVESTLAB_FACTSET_SP500_ANNUAL_V1',source:FACTSET_ANNUAL_URL,publisher:'FactSet Research Systems Inc.',reportDate:'2026-12-18',unit:'percent',rows:Array.from({length:12},(_,i)=>({year:2016+i,status:i<10?'reported':'estimate',netMarginPct:10+i/10,revenueGrowthPct:i<10?null:5}))});
const file=j=>{const b=new TextEncoder().encode(JSON.stringify(j));return {size:b.length,arrayBuffer:async()=>b.buffer};};
test('B149 exact report annual target years, missing revenue not imputed, forecast vs reported classification strict',()=>{
 const d=parseFactSetAnnualFacts(JSON.stringify(fixture()),day);assert.equal(d.rows.filter(r=>r.status==='reported').length,10);assert.equal(d.rows.filter(r=>r.revenueGrowthPct!==null).length,2);
 for(const mutate of [j=>j.rows[10].status='reported',j=>j.rows[0].revenueGrowthPct=0,j=>j.rows[1].year=2016,j=>j.unit='bps',j=>j.reportDate='2026-12-29',j=>j.rows[2].netMarginPct=null]){const j=fixture();mutate(j);assert.throws(()=>parseFactSetAnnualFacts(JSON.stringify(j),day));}
});
test('B149 annual report UI has calendar-year forecast distinction, graph/table not period trend, unknown file and clear',async()=>{
 const r=createFactSetAnnualLocalReader({now});await r.open(file(fixture()));assert.equal(r.view().data.verified,false);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const ui=renderFactSetAnnualLocalReport(r);assert.match(ui.textContent,/대상연도 그래프/);assert.match(ui.textContent,/전망\(추정\)/);assert.match(ui.textContent,/미확보/);assert.ok(descendants(ui).some(n=>n.tag==='svg'));r.clear();assert.ok(!descendants(renderFactSetAnnualLocalReport(r)).some(n=>n.tag==='svg'));}
 finally{globalThis.document=old;}
 let resolve;const pending=r.open({size:1,arrayBuffer:()=>new Promise(x=>resolve=x)});r.clear();resolve(new ArrayBuffer(1));await pending;assert.equal(r.view().status,'idle');
});
