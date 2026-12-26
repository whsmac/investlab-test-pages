import test from 'node:test';
import assert from 'node:assert/strict';
import {appendSectionEdition,sectionEditionView,validateSectionEdition,personalWatchlistView} from '../src/market/phase15-section-editions.mjs';
const routes=new Map([['fed_briefing','existing-fed'],['inventory','existing-inventory'],['glossary','existing-glossary']]);
const now='2026-12-26T12:00:00Z',options={routes,knownAt:now};
const fed={sectionId:'fed_briefing',route:'existing-fed',asOf:'2026-12-23',collectedAt:'2026-12-23T12:00:00Z',version:'fixture-v1',source:'Synthetic source',sourceUrl:'https://example.invalid/fed',method:'preserved original',estimated:false,payload:{originalText:'Synthetic exact text\nSecond line'}};
test('section edition retains original and immutable revisions; point-in-time selects prior version',()=>{
 const first=appendSectionEdition([],fed,options);
 const second={...fed,version:'fixture-v2',collectedAt:'2026-12-24T12:00:00Z',payload:{originalText:'Synthetic correction'}};
 const log=appendSectionEdition(first,second,options);
 assert.equal(log.length,2);assert.equal(log[0].payload.originalText,fed.payload.originalText);
 assert.equal(sectionEditionView(log,'fed_briefing',{routes,knownAt:'2026-12-23T13:00:00Z'}).edition.version,'fixture-v1');
 assert.equal(sectionEditionView(log,'fed_briefing',options).edition.version,'fixture-v2');
 assert.equal(sectionEditionView(log,'fed_briefing',options).history.length,2);
 assert.throws(()=>appendSectionEdition(log,{...fed,payload:{originalText:'different'}},options),/충돌/);
 assert.equal(appendSectionEdition(log,fed,options).length,2);
});
test('no source, future edition, source protocol, wrong route or conflicting identity cannot be shown',()=>{
 assert.equal(sectionEditionView([fed],'fed_briefing',{knownAt:now}).edition,null);
 assert.equal(sectionEditionView([fed],'fed_briefing',{routes,knownAt:'2026-12-22T00:00:00Z'}).edition,null);
 for(const r of [{...fed,route:'unapproved'},{...fed,sourceUrl:'javascript:alert(1)'},{...fed,asOf:'2026-12-30'},{...fed,version:''}])assert.throws(()=>validateSectionEdition(r,options));
 assert.equal(sectionEditionView([fed,{...fed,payload:{originalText:'conflict'}}],'fed_briefing',options).edition,null);
});
test('inventory exact original bullets, summary, estimates and required scope',()=>{
 const r={...fed,sectionId:'inventory',route:'existing-inventory',estimated:true,payload:{bullets:[{originalText:'Synthetic estimate — not actual data',estimated:true}],summary:'Synthetic summary'}};
 assert.equal(validateSectionEdition(r,options).payload.bullets[0].originalText,r.payload.bullets[0].originalText);
 assert.throws(()=>validateSectionEdition({...r,estimated:false},options),/추정/);
 assert.throws(()=>validateSectionEdition({...r,payload:{bullets:[],summary:'x'}},options));
});
test('glossary requires exact 14 distinct supplied definitions, never filler entries',()=>{
 const r={...fed,sectionId:'glossary',route:'existing-glossary',payload:{terms:Array.from({length:14},(_,i)=>({term:'Fixture '+i,definition:'Synthetic definition '+i}))}};
 assert.equal(validateSectionEdition(r,options).payload.terms.length,14);
 assert.throws(()=>validateSectionEdition({...r,payload:{terms:r.payload.terms.slice(1)}},options));
 assert.throws(()=>validateSectionEdition({...r,payload:{terms:[...r.payload.terms.slice(1),r.payload.terms[1]]}},options));
});
const actorId='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const doc={ownerId:actorId,tickers:['AAPL','MSFT'],updatedAt:'2026-12-23T12:00:00Z',version:'fixture'};
const opt={actorId,consent:true,serverVerified:true,rlsVerified:true,priceSource:{label:'Synthetic prices',url:'https://example.invalid/prices'},prices:new Map([['AAPL',[{date:'2026-12-22',close:100},{date:'2026-12-23',close:110}]]])};
test('watchlist refuses cross-user, unverified owner, unverified RLS and missing consent',()=>{
 for(const args of [{...opt,actorId:other},{...opt,serverVerified:false},{...opt,rlsVerified:false},{...opt,consent:false},{}])assert.deepEqual(personalWatchlistView(doc,args).items,[]);
 assert.deepEqual(personalWatchlistView({...doc,ownerId:other},opt).items,[]);
});
test('watchlist uses only supplied existing prices and exact source; missing does not show zero',()=>{
 const r=personalWatchlistView(doc,opt);assert.equal(r.status,'본인 목록');assert.equal(r.items[0].change.value,10);assert.equal(r.items[0].source.url,opt.priceSource.url);
 assert.equal(r.items[1].latest,null);assert.equal(r.items[1].change,null);
 assert.equal(personalWatchlistView(doc,{...opt,priceSource:null}).items[0].latest,null);
 assert.equal(personalWatchlistView(doc,{...opt,stale:new Set(['AAPL'])}).items[0].latest,null);
});
test('watchlist blocks offline-only index and malformed/duplicate symbols',()=>{
 for(const tickers of [['AAPL','^VIX'],['VXN'],['AAPL','AAPL'],['<script>']])assert.equal(personalWatchlistView({...doc,tickers},opt).status,'보류');
 assert.equal(personalWatchlistView({...doc,tickers:[]},opt).status,'본인 목록');
});

test('original text edition selector is exact and historical, no later original or ambiguous prior history',async()=>{
 const {editionKey}=await import('../src/market/phase15-edition-selection.mjs');
 const {renderTextSections}=await import('../src/ui/phase15-editions-ui.mjs');
 const next={...fed,version:'fixture-v2',collectedAt:'2026-12-24T12:00:00Z',payload:{originalText:'Synthetic later original'}};
 const log=[fed,next];
 assert.equal(sectionEditionView(log,'fed_briefing',{...options,selection:editionKey(fed)}).historical,true);
 assert.equal(sectionEditionView(log,'fed_briefing',{...options,selection:editionKey(next),knownAt:'2026-12-23T13:00:00Z'}).edition,null);
 assert.equal(sectionEditionView([...log,{...fed,version:'other'}],'fed_briefing',options).edition,null);
 assert.equal(sectionEditionView([...log,{...fed,collectedAt:'invalid'}],'fed_briefing',options).edition,null);
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}}
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const root=new Node('div'),selections=new Map(),flat=n=>[n,...n.children.flatMap(flat)];
  const draw=()=>renderTextSections({fed_briefing:root},{rows:log,...options},{selections,onSelect:(id,key)=>{selections.set(id,key);draw();}});
  draw();assert.ok(flat(root).some(n=>n.textContent===next.payload.originalText));
  const input=flat(root).find(n=>n.tag==='select');input.value=editionKey(fed);input.onchange();
  assert.ok(flat(root).some(n=>n.textContent===fed.payload.originalText));assert.ok(!flat(root).some(n=>n.textContent===next.payload.originalText));
  assert.ok(flat(root).some(n=>String(n.textContent).includes('과거 보존판')));
 }finally{globalThis.document=old;}
});
