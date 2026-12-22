import test from 'node:test';import assert from 'node:assert/strict';
import {captureForecastReferences,reviewForecastReferences,discussionChecklist,prepareDiscussion} from '../src/analysis/phase2-forecast-references.mjs';
import {emptyNotebook,appendNotebook} from '../src/analysis/phase2-event-notebook.mjs';
const opts={consent:true,asOf:'2024-06-01T00:00:00Z'};
const context={id:'synthetic-forecast',ticker:'NDX',baseDate:'2024-04-01',months:3,cutoff:'2024-04-01T20:00:00Z',indexAssumptions:{optimistic:10,base:3,pessimistic:-10}};
const ev=(id,extra={})=>({id,domainId:'R04',sourceUrl:'https://example.org/'+id,sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:'2024-01-02T00:00:00Z',claim:'synthetic '+id,stance:'supports',...extra});
const first={researchId:'study',version:1,action:'create',recordedAt:'2024-03-01T00:00:00Z',event:{id:'event',ticker:'NDX',date:'2020-03-01'},title:'synthetic study',reason:'initial',evidence:[ev('initial')],relatedId:null};
const newer={researchId:'study',version:2,action:'append',recordedAt:'2024-04-02T00:00:00Z',event:null,title:null,reason:'new contrary evidence',evidence:[ev('counter',{stance:'contradicts'})],relatedId:null};
const nb=appendNotebook(emptyNotebook(),first,opts),latest=appendNotebook(nb,newer,opts);
const choices=[{researchId:'study',version:1,disposition:'used',impact:'downward',reason:'declared qualitative influence'}];
test('capture excludes later versions, preserves assumptions and reports new counterevidence',()=>{const p=captureForecastReferences(context,choices,latest,opts);assert.equal(p.snapshot.entries.length,1);assert.deepEqual(p.context,context);const r=reviewForecastReferences(p,latest,opts);assert.equal(r.rows[0].status,'review-needed');assert.equal(r.rows[0].newCounterEvidence,1);assert.equal(r.rows[0].addedEvidence,1);assert.equal(r.reviewNeeded,true);assert.equal(r.actualForecast,false);assert.equal(r.modelEligible,false);assert.equal(r.immutableArchive,false);assert.equal(reviewForecastReferences(p,nb,opts).rows[0].status,'same');assert.equal(reviewForecastReferences(p,null,opts).rows[0].status,'not-compared');});
test('reject missing availability, future or wrong index versions, inconsistent contexts and duplicated refs',()=>{const unknown=appendNotebook(emptyNotebook(),{...first,evidence:[ev('unknown',{availableAt:null})]},opts);assert.throws(()=>captureForecastReferences(context,choices,unknown,opts));assert.equal(captureForecastReferences(context,[{...choices[0],disposition:'not-used',impact:'none'}],unknown,opts).choices.length,1);assert.throws(()=>captureForecastReferences(context,[{...choices[0],version:2}],latest,opts));assert.throws(()=>captureForecastReferences({...context,ticker:'SPX'},choices,nb,opts));assert.throws(()=>captureForecastReferences({...context,cutoff:'2024-04-02T00:00:00Z'},choices,nb,opts));assert.throws(()=>captureForecastReferences(context,[...choices,...choices],nb,opts));assert.throws(()=>captureForecastReferences(context,choices,nb,{...opts,consent:false}));});
test('later archive prefix changes or missing records flagged; tampered future snapshot rejected',()=>{const p=captureForecastReferences(context,choices,nb,opts);const changed=appendNotebook(emptyNotebook(),{...first,reason:'rewritten'},opts);assert.equal(reviewForecastReferences(p,changed,opts).rows[0].status,'changed-prefix');assert.equal(reviewForecastReferences(p,emptyNotebook(),opts).rows[0].status,'missing');assert.throws(()=>reviewForecastReferences({...p,snapshot:latest},latest,opts));assert.deepEqual(discussionChecklist(p),discussionChecklist());assert.ok(!JSON.stringify(discussionChecklist()).includes('synthetic'));});

test('case-specific local agenda has no free-text claims or reasons',()=>{const p=captureForecastReferences(context,choices,nb,opts),a=prepareDiscussion(p,latest,{...opts,period:'quarterly'});assert.equal(a.items[0].status,'review-needed');assert.equal(a.items[0].researchId,'study');assert.equal(a.sharedPublished,false);assert.ok(!JSON.stringify(a).includes('synthetic initial'));assert.ok(!JSON.stringify(a).includes('declared qualitative influence'));assert.throws(()=>prepareDiscussion(p,latest,{...opts,period:'yearly'}));});

test('825 exact shared source claim highlights only distinct used records at captured versions, not same domain or URL alone',()=>{
 const mk=(id,evidence)=>({...first,researchId:id,event:{...first.event,id:'event-'+id},evidence});
 const shared=ev('a',{sourceUrl:'https://example.org/risk',sourceVersion:'v1',claim:'same supplied claim'});
 const n2=appendNotebook(nb,mk('r2',[shared,ev('b',{sourceUrl:'https://example.org/risk',sourceVersion:'v1',claim:'other claim'})]),opts);
 const n3=appendNotebook(n2,mk('r3',[{...shared,id:'c',domainId:'R05',stance:'contradicts'}]),opts);
 const n4=appendNotebook(n3,mk('r4',[{...shared,id:'d',sourceVersion:'v2'}]),opts);
 const n5=appendNotebook(n4,mk('r5',[{...shared,id:'e'}]),opts);
 const cs=['study','r2','r3','r4','r5'].map(researchId=>({...choices[0],researchId,...(researchId==='r3'?{impact:'upward'}:{}),...(researchId==='r5'?{disposition:'not-used',impact:'none'}:{})}));
 const p=captureForecastReferences(context,cs,n5,opts),original=JSON.stringify(p),r=reviewForecastReferences(p,n5,opts);
 assert.equal(r.repeatedClaims.length,1);const g=r.repeatedClaims[0];assert.deepEqual(g.occurrences.map(o=>o.researchId),['r2','r3']);assert.equal(g.conflictingStance,true);assert.equal(g.conflictingImpact,true);assert.equal(r.reviewNeeded,true);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(p),original);
 const onlyOne=captureForecastReferences(context,cs.filter(x=>x.researchId!=='r3'),n5,opts);assert.deepEqual(reviewForecastReferences(onlyOne,n5,opts).repeatedClaims,[]);
});

test('868 later unselected research is recalled by exact declared links or selected risk domains, never changes captured forecast',()=>{const p=captureForecastReferences(context,choices,nb,opts),frozen=JSON.stringify(p);const mk=(id,domain,ticker='NDX',recordedAt='2024-04-03T00:00:00Z')=>({...first,researchId:id,event:{id:'event-'+id,ticker,date:'2020-04-01'},recordedAt,evidence:[ev(id,{domainId:domain,stance:'contradicts',availableAt:null})]});let n=appendNotebook(nb,mk('shared','R04'),opts);n=appendNotebook(n,mk('unrelated','R03'),opts);n=appendNotebook(n,mk('other-index','R04','SPX'),opts);n=appendNotebook(n,mk('linked','R03'),opts);n=appendNotebook(n,{...newer,researchId:'linked',version:2,recordedAt:'2024-04-04T00:00:00Z',evidence:[],relatedId:'study'},opts);const r=reviewForecastReferences(p,n,opts);assert.deepEqual(r.newResearch.candidates.map(x=>[x.researchId,x.linked,x.sharedDomains,x.unknownAvailability]),[['shared',false,['R04'],1],['linked',true,[],1]]);assert.equal(r.newResearch.unassessedCount,1);assert.equal(r.newResearch.prefixConflictCount,0);assert.equal(r.rows[0].status,'same');assert.equal(r.reviewNeeded,true);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(p),frozen);const a=prepareDiscussion(p,n,{...opts,period:'monthly'});assert.deepEqual(a.newResearch.map(x=>x.researchId),['shared','linked']);assert.doesNotMatch(JSON.stringify(a.newResearch),/synthetic shared|example.org/);assert.equal(reviewForecastReferences(p,nb,opts).reviewNeeded,false);const early=appendNotebook(nb,mk('older','R04','NDX','2024-03-02T00:00:00Z'),opts),bad=appendNotebook(early,{...newer,researchId:'older',recordedAt:'2024-04-04T00:00:00Z',evidence:[ev('added')]},opts);const rb=reviewForecastReferences(p,bad,opts);assert.equal(rb.newResearch.prefixConflictCount,1);assert.equal(rb.newResearch.candidates.length,0);assert.equal(rb.reviewNeeded,true);});

import {forecastResearchCandidates} from '../src/analysis/phase2-forecast-references.mjs';
test('forecast candidates and preserved evidence counts use the same cutoff, even across zones',()=>{
 const earlier=forecastResearchCandidates(context,context.cutoff,latest,opts);
 assert.deepEqual(earlier,forecastResearchCandidates(context,context.cutoff,nb,opts));
 assert.equal(earlier[0].versions.length,1);
 const snapshot=captureForecastReferences(context,choices,latest,opts);
 const row=reviewForecastReferences(snapshot,latest,opts).rows[0];
 assert.deepEqual(row.atCapture,earlier[0].versions[0].summary);
 assert.equal(row.atCapture.contradicts,0);assert.equal(row.newCounterEvidence,1);
 const at=forecastResearchCandidates({...context,baseDate:'2024-04-02'},'2024-04-02T09:00:00+09:00',latest,opts);
 assert.equal(at[0].versions[1].summary.contradicts,1);
 assert.deepEqual(forecastResearchCandidates({...context,ticker:'SPX'},context.cutoff,latest,opts),[]);
 assert.throws(()=>forecastResearchCandidates(context,newer.recordedAt,latest,opts));
 assert.throws(()=>forecastResearchCandidates(context,context.cutoff,latest,{...opts,consent:false}));
});
test('availability unknown stays visible as a count and prevents use',()=>{
 const unknown=appendNotebook(emptyNotebook(),{...first,evidence:[ev('missing',{availableAt:null})]},opts);
 const [v]=forecastResearchCandidates(context,context.cutoff,unknown,opts)[0].versions;
 assert.equal(v.summary.canUse,false);assert.equal(v.summary.unknown,1);assert.equal(v.summary.supports,0);
 assert.throws(()=>captureForecastReferences(context,choices,unknown,opts));
});

test('report earliest conflicting or missing version without counting incomparable evidence',()=>{
 const p=captureForecastReferences({...context,baseDate:'2024-04-02',cutoff:'2024-04-02T20:00:00Z'},[{...choices[0],version:2}],latest,opts);
 const saved=JSON.stringify(p);
 const changed={...first,reason:'changed'};
 for(const [after,status,mismatch,missing] of [
  [null,'not-compared',null,null],[emptyNotebook(),'missing',null,1],[nb,'missing',null,2],
  [appendNotebook(emptyNotebook(),changed,opts),'changed-prefix',1,null],
  [appendNotebook(nb,{...newer,reason:'changed'},opts),'changed-prefix',2,null]
 ]){
  const r=reviewForecastReferences(p,after,opts),x=r.rows[0];
  assert.deepEqual([x.status,x.firstMismatchVersion,x.firstMissingVersion],[status,mismatch,missing]);
  assert.deepEqual([x.comparisonAvailable,x.addedEvidence,x.newCounterEvidence],[false,null,null]);
  assert.equal(r.reviewNeeded,after!==null);
 }
 assert.equal(JSON.stringify(p),saved);
});
test('matching selected history allows genuine zero counts',()=>{
 const x=reviewForecastReferences(captureForecastReferences(context,choices,nb,opts),nb,opts).rows[0];
 assert.deepEqual([x.comparisonAvailable,x.addedEvidence,x.newCounterEvidence],[true,0,0]);
});

test('an unselected revision at the cutoff is not newly registered evidence',()=>{
 const at={...context,baseDate:'2024-04-02',cutoff:'2024-04-02T09:00:00+09:00'};
 const p=captureForecastReferences(at,choices,latest,opts);
 const read=n=>reviewForecastReferences(p,n,opts).rows[0];
 const x=read(latest);
 assert.deepEqual([x.status,x.savedVersion,x.unselectedAtCutoff.contradicts,x.atCapture.contradicts,x.addedEvidence,x.newCounterEvidence],['same',2,1,0,0,0]);
 const n=appendNotebook(latest,{...newer,version:3,recordedAt:'2024-04-02T00:00:01Z',evidence:[ev('later')]},opts);
 assert.deepEqual([read(n).addedEvidence,read(n).newCounterEvidence],[1,0]);
 assert.equal(read(nb).firstMissingVersion,2);
 const altered=read(appendNotebook(nb,{...newer,reason:'rewritten'},opts));
 assert.equal(altered.firstMismatchVersion,2);assert.equal(altered.addedEvidence,null);
});
test('an unexpected backfill cannot be interpreted as a later version',()=>{
 const p=captureForecastReferences(context,choices,nb,opts);
 const n=appendNotebook(nb,{...newer,recordedAt:context.cutoff},opts);
 const r=reviewForecastReferences(p,n,opts);
 assert.deepEqual([r.rows[0].firstMismatchVersion,r.rows[0].addedEvidence,r.reviewNeeded],[2,null,true]);
});
test('new claims match used source, edition and text even when stance differs',()=>{
 const p=captureForecastReferences(context,choices,nb,opts);
 const copy={...first.evidence[0],id:'copy',stance:'contradicts'};
 const n=appendNotebook(nb,{...newer,evidence:[copy,{...copy,id:'revision',sourceVersion:'v2'}]},opts);
 const more=appendNotebook(n,{...first,researchId:'extra',event:{...first.event,id:'extra'},recordedAt:'2024-04-03T00:00:00Z',evidence:[{...copy,id:'extra'}]},opts);
 const r=reviewForecastReferences(p,more,opts);
 assert.deepEqual([r.rows[0].addedEvidence,r.rows[0].newCounterEvidence,r.rows[0].reusedEvidence,r.newResearch.candidates[0].reusedEvidence],[2,2,1,1]);
 const unused=captureForecastReferences(context,[{...choices[0],disposition:'not-used',impact:'none'}],nb,opts);
 assert.equal(reviewForecastReferences(unused,more,opts).rows[0].reusedEvidence,0);
});
test('changed selected history cannot supply a new explicit cross-domain link',()=>{
 const p=captureForecastReferences(context,choices,nb,opts);
 const altered=appendNotebook(emptyNotebook(),{...first,reason:'changed'},opts);
 const other=appendNotebook(altered,{...first,researchId:'outside',event:{...first.event,id:'outside'},recordedAt:'2024-04-03T00:00:00Z',evidence:[ev('other',{domainId:'R03'})]},opts);
 const n=appendNotebook(other,{...newer,recordedAt:'2024-04-04T00:00:00Z',evidence:[],relatedId:'outside'},opts);
 const r=reviewForecastReferences(p,n,opts);
 assert.equal(r.reviewNeeded,true);assert.equal(r.newResearch.unassessedCount,1);
 assert.deepEqual(r.newResearch.candidates,[]);
});
