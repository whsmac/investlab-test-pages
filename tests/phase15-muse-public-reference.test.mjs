import test from 'node:test';import assert from 'node:assert/strict';
import {MUSE_PUBLIC_RECEIPT as r,MUSE_PUBLIC_SOURCES,parseMusePublicReference,createMusePublicReferenceReader} from '../src/market/phase15-muse-public-reference.mjs';
import {renderMusePublicReference} from '../src/ui/phase15-muse-public-reference-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic numbers only; actual personal data is never in the git tree.
const fixture=()=>({format:'INVESTLAB_MUSE_PUBLIC_REFERENCE_V1',batch:'B155',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,rows:[
 ...['flat-context','down','up'].map((scenario,i)=>({id:'algo_buying',edition:'synthetic',source:'synthetic',url:MUSE_PUBLIC_SOURCES.algo_buying[i===0?0:1],publishedOn:'2026-12-22',memoDate:null,memoDateHint:i===0?null:'2026-12-21',target:'미국 주식',horizon:'1m',scenario,classification:'reported-conditional-model-forecast',value:i+1,unit:'USD billion',note:'synthetic'})),
 ...['revenue-implied','contract-per-stack'].map(basis=>({id:'hbm_price',edition:'synthetic',source:'Silicon Analysts 자체 모델',url:MUSE_PUBLIC_SOURCES.hbm_price[0],sourcePeriod:'2026-07',publishedOn:null,targetPeriod:'CY2026',product:'HBM3E',basis,classification:'provider-model-estimate',unit:'USD/GB',lower:2,representative:3,upper:4,note:'synthetic'}))
]});
test('B155 rejects prior one-week coordinates, invented memo dates, wrong model definitions, units and duplicate model bases',()=>{
 const rows=parseMusePublicReference(JSON.stringify(fixture()));assert.equal(rows.length,5);assert.equal(rows.filter(f=>f.id==='algo_buying').length,3);
 for(const mutate of [j=>j.rows[0].horizon='1w',j=>j.rows[1].memoDate='2026-12-21',j=>j.rows[1].classification='reported-actual',j=>j.rows[1].scenario='up',j=>j.rows[3].unit='USD/Gb',j=>j.rows[4].basis='revenue-implied',j=>j.rows[4].publishedOn='2026-07-01',j=>j.rows[4].representative=5]){
  const j=fixture();mutate(j);assert.throws(()=>parseMusePublicReference(JSON.stringify(j)));
 }
});
test('B155 no unverified file, late read after clear discarded; separate display of forecast and model data',async()=>{
 const rd=createMusePublicReferenceReader(),bad=new Uint8Array(r.bytes);await rd.open({size:bad.length,arrayBuffer:async()=>bad.buffer});assert.equal(rd.view('algo_buying').status,'error');assert.equal(rd.summary('hbm_price'),null);
 let resolve;const pending=rd.open({size:bad.length,arrayBuffer:()=>new Promise(r=>resolve=r)});rd.clear();resolve(bad.buffer);await pending;assert.equal(rd.view('hbm_price').status,'idle');
 const rows=parseMusePublicReference(JSON.stringify(fixture())),reader={view:id=>({status:'ready',rows:rows.filter(x=>x.id===id),readAt:'test',message:'synthetic'})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const c=renderMusePublicReference('algo_buying',reader),h=renderMusePublicReference('hbm_price',reader);
  assert.match(c.textContent,/정확 메모 발행일 미확인/);assert.match(c.textContent,/실제 일별 순매수/);assert.match(c.textContent,/횡보 보도 문맥/);assert.doesNotMatch(c.textContent,/USD\/GB/);
  assert.match(h.textContent,/매출 역산/);assert.match(h.textContent,/계약 스택 보도 혼합/);assert.match(h.textContent,/공급자 대표값|제공자 대표값/);assert.doesNotMatch(h.textContent,/USD billion/);
  assert.ok([c,h].every(root=>descendants(root).filter(n=>n.tag==='svg').length===0));assert.equal(renderMusePublicReference('nasdaq100_growth_margin',reader),null);
 }finally{globalThis.document=old;}
});
