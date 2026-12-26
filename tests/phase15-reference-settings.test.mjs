import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIRMED_REFERENCE_EDITIONS,appendReferenceEdition,referenceSettingsFor} from '../src/market/phase15-reference-settings.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {prepareIndicatorDisplay} from '../src/market/phase15-presentation.mjs';
const knownOn='2026-12-27',get=id=>referenceSettingsFor(id,{knownOn});
test('only confirmed b576ad7 settings, fixed/derived definitions and immutable baseline',()=>{
 assert.equal(CONFIRMED_REFERENCE_EDITIONS.length,12);assert.ok(Object.isFrozen(CONFIRMED_REFERENCE_EDITIONS));
 for(const id of ['cnn_fear_greed','fear_greed'])assert.deepEqual(get(id).lines.map(x=>x.value),[25,75]);
 for(const id of ['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core']){const r=get(id).lines[0];assert.equal(r.value,2);assert.equal(r.basis,'yoy-percent');}
 for(const id of ['sp500_forward_pe','nasdaq100_forward_pe','sox_forward_pe']){const r=get(id).lines[0];assert.equal(r.dynamic,'10y-average');assert.equal(r.value,undefined);}
 assert.equal(get('vix').edition.scope,'offline-reference-only');
 assert.deepEqual(get('hy_spread').lines,[]);assert.deepEqual(get('margin_debt').lines,[]);
 assert.equal(get('cpi_headline').edition.recordedOn,'2026-12-25');
 assert.ok(Object.isFrozen(byId.get('vix').references[0]));
});
const changed=()=>({...structuredClone(get('fear_greed').edition),recordedOn:'2026-12-28',version:'fixture-edition',approvalRef:'fixture-only',sourceUrl:'https://example.invalid/fixture',lines:[{...get('fear_greed').edition.lines[0],value:24},get('fear_greed').edition.lines[1]]});
test('append-only configuration history: historical view, correction, no silent override; synthetic edition not installed',()=>{
 const initial=CONFIRMED_REFERENCE_EDITIONS, next=changed(),log=appendReferenceEdition(initial,next,{knownOn:'2026-12-28'});
 assert.equal(log.length,initial.length+1);assert.equal(get('fear_greed').lines[0].value,25);
 assert.deepEqual(referenceSettingsFor('fear_greed',{history:log,knownOn}).lines.map(x=>x.value),[25,75]);
 const later=referenceSettingsFor('fear_greed',{history:log,knownOn:'2026-12-28'});assert.equal(later.history.length,2);assert.equal(later.lines[0].value,24);
 assert.equal(appendReferenceEdition(log,next,{knownOn:'2026-12-28'}).length,log.length);
 const conflict=structuredClone(next);conflict.lines[0].value=23;
 assert.throws(()=>appendReferenceEdition(log,conflict,{knownOn:'2026-12-28'}),/同一|동일/);
 assert.throws(()=>appendReferenceEdition(log,{...next,version:'other'},{knownOn:'2026-12-28'}),/동일일/);
 assert.throws(()=>appendReferenceEdition(initial,next,{knownOn}),/오류/);
 assert.deepEqual(referenceSettingsFor('fear_greed',{knownOn:'2026-12-24'}).lines,[]);
});
test('unverified provenance, mismatched basis, reversed thresholds, offline promotion and arbitrary dynamic value fail closed',()=>{
 let next=changed();const knownOn='2026-12-28';
 for(const r of [{...next,approvalRef:''},{...next,sourceUrl:'javascript:alert(1)'},{...next,lines:[{...next.lines[0],basis:'unknown'},next.lines[1]]},{...next,lines:[{...next.lines[0],value:80},next.lines[1]]},{...next,itemId:'hy_spread'}])assert.throws(()=>appendReferenceEdition(CONFIRMED_REFERENCE_EDITIONS,r,{knownOn}));
 const v=get('vix').edition,p=get('sp500_forward_pe').edition;
 assert.throws(()=>appendReferenceEdition(CONFIRMED_REFERENCE_EDITIONS,{...v,recordedOn:knownOn,version:'fixture',scope:'web-reference-only'},{knownOn}));
 assert.throws(()=>appendReferenceEdition(CONFIRMED_REFERENCE_EDITIONS,{...p,recordedOn:knownOn,version:'fixture',lines:[{...p.lines[0],value:20}]},{knownOn}));
});
test('feed cannot inject or replace reference settings, exact boundary label and offline value suppression',()=>{
 const raw={...byId.get('fear_greed'),status:'정상',rows:[{date:'2026-12-26',value:25}],references:[{key:'lower',value:500,label:'bad'}]};
 const display=prepareIndicatorDisplay(raw,'1m');
 assert.deepEqual(display.references.map(x=>x.value),[25,75]);assert.ok(display.analysisNotes.includes('설계 구간: 극단적 공포'));assert.equal(display.referenceHistory[0].version,'b576ad7');
 const unknown=prepareIndicatorDisplay({...byId.get('hy_spread'),rows:[],references:[{value:999,label:'bad'}]},'1m');assert.deepEqual(unknown.references,[]);
 const v=prepareIndicatorDisplay({...byId.get('vix'),rows:[{date:'2026-12-26',value:999}]},'1m');assert.equal(v.rows.length,0);assert.equal(v.referenceHistory[0].scope,'offline-reference-only');
});
