import test from 'node:test';import assert from 'node:assert/strict';import {RECOVERED_INSTITUTIONS,PRIORITY_GROUPS,PRIORITY_DISCOVERY_LINKS,summarizeRecoveredInstitutions} from '../src/analysis/phase2-institution-registry.mjs';
test('recover 23 provider entries and four additions without equating them to unique institutions',()=>{const r=summarizeRecoveredInstitutions();assert.equal(r.initialEntries,23);assert.equal(r.additionalEntries,4);assert.equal(r.providerEntries,27);assert.equal(r.provisionalGroups,24);assert.equal(new Set(RECOVERED_INSTITUTIONS.map(s=>s.id)).size,27);assert.equal(r.originalReportsMatched,0);assert.equal(r.registryComplete,false);});
test('priority group and business units remain distinct; unverified routes disabled',()=>{assert.equal(PRIORITY_GROUPS.length,8);assert.equal(RECOVERED_INSTITUTIONS.filter(s=>s.groupId==='jpmorgan').length,3);assert.equal(RECOVERED_INSTITUTIONS.filter(s=>s.groupId==='bofa').length,2);assert.ok(RECOVERED_INSTITUTIONS.every(s=>!s.automaticTransportEnabled&&s.sourceUrl===null&&!s.originalReportVerified));});

test('eight discovery links map to correct provisional groups without granting rights',()=>{assert.equal(PRIORITY_DISCOVERY_LINKS.length,8);assert.deepEqual(new Set(PRIORITY_DISCOVERY_LINKS.map(x=>x.groupId)),new Set(PRIORITY_GROUPS));for(const x of PRIORITY_DISCOVERY_LINKS){assert.equal(RECOVERED_INSTITUTIONS.find(s=>s.id===x.providerId).groupId,x.groupId);assert.equal(new URL(x.url).protocol,'https:');assert.equal(x.rightsVerified,false);assert.equal(x.automaticTransportEnabled,false);}});

import {reviewOriginalReportList,ORIGINAL_REPORT_LIST_FORMAT} from '../src/analysis/phase2-institution-registry.mjs';
const report=(number,extra={})=>({number,providerId:'blackrock',providerName:'Fixture institution',title:'Fixture '+number,sourceUrl:'https://example.invalid/report/'+number,...extra});
const packet=reports=>({format:ORIGINAL_REPORT_LIST_FORMAT,listRef:'synthetic list fixture',reports});
test('input 26 report positions never become 26 verified institutional reports',()=>{
 const r=reviewOriginalReportList(packet(Array.from({length:26},(_,i)=>report(i+1))),{consent:true});
 assert.equal(r.declaredRows,26);assert.equal(r.provisionalGroups,1);assert.deepEqual(r.missingPositions,[]);
 assert.equal(r.originalReportsMatched,0);assert.equal(r.registryComplete,false);assert.equal(r.rightsVerified,false);assert.equal(r.automaticTransportEnabled,false);assert.equal(r.modelEligible,false);
});
test('missing slots, missing URL, unmapped provider and duplicate candidates remain visible',()=>{
 const r=reviewOriginalReportList(packet([report(3,{sourceUrl:null,providerId:null}),report(1,{title:' Same '.trim()}),report(2,{title:'SAME',sourceUrl:'https://example.invalid/report/1#page=2'})]),{consent:true});
 assert.deepEqual(r.missingPositions,Array.from({length:23},(_,i)=>i+4));assert.deepEqual(r.missingLinkPositions,[3]);assert.deepEqual(r.unmappedPositions,[3]);
 assert.deepEqual(r.repeatedLinks,[[1,2]]);assert.deepEqual(r.repeatedTitles,[[1,2]]);assert.deepEqual(r.rows.map(x=>x.number),[1,2,3]);assert.equal(r.rows[0].duplicateReview,true);
});
test('original-list consent, strict schema, unique numbering and safe URLs fail closed',()=>{
 assert.throws(()=>reviewOriginalReportList(packet([])));
 for(const x of [packet([report(1),report(1)]),packet([report(27)]),packet([report(1,{sourceUrl:'http://example.invalid'})]),packet([report(1,{sourceUrl:'https://user:pw@example.invalid'})]),packet([report(1,{providerId:'invented'})]),packet([report(1,{originalVerified:true})]),{...packet([]),automaticTransportEnabled:true}]){
  assert.throws(()=>reviewOriginalReportList(x,{consent:true}));
 }
});
