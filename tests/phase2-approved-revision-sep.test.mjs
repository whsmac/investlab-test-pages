import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildEventRevisionArchive} from '../src/analysis/phase2-event-revision-archive.mjs';
import {revisionInsertRows,restoreRevisionRows,createEventRevisionStore,EVENT_ARCHIVE_TABLE} from '../src/sync/event-revision-archive-store.mjs';
import {officialSepTable1} from '../src/analysis/phase2-official-sep-table1.mjs';
import {OFFICIAL_SEP_DATA} from '../src/analysis/phase2-official-sep-data.mjs';
const packet=JSON.parse(readFileSync(new URL('../docs/phase2/research/policy-alternatives-notebook-20261223.json',import.meta.url),'utf8'));
const opts={consent:true,asOf:'2026-12-25T00:00:00Z'},owner='owner',id='policy-alternatives-20261223';
const mock=()=>{
 const state={user:owner,member:true,rows:[],writes:0,active:true};
 const client={auth:{getUser:async()=>({data:{user:{id:state.user}}})},from(table){
  const filters={};return {select(){return this;},eq(k,v){filters[k]=v;return this;},order(){return this;},limit:async()=>{
   const rows=table===EVENT_ARCHIVE_TABLE?state.rows:state.member?[{user_id:owner}]:[];
   return {data:rows.filter(x=>Object.entries(filters).every(([k,v])=>x[k]===v))};},
   insert:async rows=>{assert.equal(table,EVENT_ARCHIVE_TABLE);state.writes++;state.rows.push(...rows);return {error:null};}};
 }};
 return {state,store:createEventRevisionStore(client,{isCurrent:()=>state.active})};
};
test('actual notebook exact canonical restore 11+1; independent checkpoint and tamper rejection',async()=>{
 const a=await buildEventRevisionArchive(packet,opts),first={...packet,entries:packet.entries.slice(0,11)},prior=await buildEventRevisionArchive(first,opts);
 const rows=revisionInsertRows(a.rows,owner,id);
 const verified=await restoreRevisionRows(rows,{...opts,archiveId:id,owner,checkpoint:a.checkpoint});assert.deepEqual(verified.packet,packet);
 await assert.rejects(restoreRevisionRows(rows.slice(0,11),{...opts,archiveId:id,owner,checkpoint:a.checkpoint}));
 const {state,store}=mock();assert.equal(await store.read(id,opts),null);
 const x=await store.append(id,first,opts);assert.equal(x.added,11);assert.deepEqual(x.checkpoint,prior.checkpoint);
 await assert.rejects(store.append(id,packet,opts));const y=await store.append(id,packet,{...opts,checkpoint:x.checkpoint});
 assert.equal(y.added,1);assert.equal(state.writes,2);assert.deepEqual(y.packet,packet);
 assert.equal((await store.append(id,packet,{...opts,checkpoint:y.checkpoint})).added,0);
 assert.equal(state.rows.length,12);assert.equal(state.writes,2);
 const bad=structuredClone(rows);bad[1].body_text+=' ';await assert.rejects(restoreRevisionRows(bad,{...opts,archiveId:id,owner}));
});
test('private archive denies no membership, session change, no consent or stale view',async()=>{
 const {state,store}=mock();
 await assert.rejects(store.read(id,{...opts,consent:false}));state.member=false;await assert.rejects(store.read(id,opts));
 state.member=true;state.user='other';await assert.rejects(store.append(id,packet,opts));state.user=owner;state.active=false;await assert.rejects(store.append(id,packet,opts));assert.equal(state.writes,0);
});
test('official PDF SHA, 72 original cells cross-match, no future inclusion and no invented longer-core forecast',()=>{
 const json=JSON.parse(readFileSync(new URL('../data/phase2-official-sep-table1-20261225.json',import.meta.url),'utf8'));assert.deepEqual(json,OFFICIAL_SEP_DATA);
 for(const r of json.releases){const p=readFileSync(new URL('../docs/phase2/research/official-sep-20261225/fomcprojtabl'+r.releaseDate.replaceAll('-','')+'.pdf',import.meta.url));assert.equal(createHash('sha256').update(p).digest('hex'),r.pdfSha256);assert.equal(p.length,r.pdfBytes);}
 assert.equal(officialSepTable1('2026-09-16T17:59:59Z').length,0);
 assert.equal(officialSepTable1('2026-09-16T18:00:00Z').length,1);
 assert.equal(officialSepTable1('2026-12-09T18:59:59Z').length,1);
 const both=officialSepTable1('2026-12-09T19:00:00Z');assert.equal(both.length,2);
 for(const r of both){assert.equal(r.targets.filter(x=>x.median!==null).length,24);assert.equal(r.targets.find(x=>x.metric==='core_pce'&&x.target==='longer-run').median,null);assert.equal(r.modelEligible,false);assert.equal(r.indexForecast,false);}
 assert.equal(both[1].targets.find(x=>x.metric==='real_gdp'&&x.target==='2026').change,0.6);
 const bad=structuredClone(json);bad.releases[1].rows[1].cells[0]='2.0';assert.throws(()=>officialSepTable1(opts.asOf,{packet:bad}));
});

import {approvedSepArchiveRows,restoreApprovedSepArchive,SEP_ARCHIVE_ID} from '../src/analysis/phase2-sep-revision-archive.mjs';
import {readApprovedSepArchive} from '../src/ui/phase2-sep-revision-server-read.mjs';
test('approved SEP append-only checkpoint, exact 2 revisions, date cutoff and tampering',async()=>{
 const rows=revisionInsertRows(await approvedSepArchiveRows(),owner,SEP_ARCHIVE_ID);
 assert.equal(rows[0].row_hash,'26bfcf04a92b829542e9440e485b2094655340e3f755dda21fd3724ae43fa912');
 assert.equal(rows[1].row_hash,'1121bf67397d5d77408cc6764f1d358b8c9db245efa4e383598c5c7930884677');
 assert.equal(rows[1].previous_hash,rows[0].row_hash);
 const at=asOf=>restoreApprovedSepArchive(rows,{owner,asOf});
 assert.equal((await at('2026-09-16T17:59:59Z')).releases.length,0);
 assert.equal((await at('2026-12-09T18:59:59Z')).releases.length,1);
 const result=await at('2026-12-09T19:00:00Z');
 assert.equal(result.releases.length,2);assert.equal(result.storedCount,2);assert.equal(result.firstAvailableVerified,false);
 assert.deepEqual(result.releases.map(r=>r.targets.find(t=>t.metric==='federal_funds'&&t.target==='2027').median),[4.1,4.6]);
 for(const bad of [rows.slice(0,1),[rows[1],rows[0]],[...rows,rows[1]],rows.map(r=>({...r,user_id:'other'})),rows.map(r=>({...r,archive_id:'other'})),rows.map(r=>({...r,body_text:r.body_text+' '})),rows.map(r=>({...r,previous_hash:null})),rows.map(r=>({...r,row_hash:'0'.repeat(64)}))]){
  await assert.rejects(restoreApprovedSepArchive(bad,{owner,asOf:opts.asOf}));
 }
});
test('SEP read only exact owner and archive; rejects missing, extra, stale, anonymous and changed session',async()=>{
 const rows=revisionInsertRows(await approvedSepArchiveRows(),owner,SEP_ARCHIVE_ID);
 let response=rows,ident=owner,active=true,anonymous=false,changed=false,queried=0;
 const mock={auth:{getUser:async()=>({data:{user:{id:ident,is_anonymous:anonymous}}})},from(table){
  assert.equal(table,EVENT_ARCHIVE_TABLE);const filters={};queried++;
  return {select(fields){assert.equal(fields,'user_id,archive_id,ordinal,row_key,previous_hash,row_hash,body_text');return this;},
   eq(k,v){filters[k]=v;return this;},order(k,v){assert.equal(k,'ordinal');assert.deepEqual(v,{ascending:true});return this;},
   limit:async n=>{assert.equal(n,3);assert.deepEqual(filters,{user_id:owner,archive_id:SEP_ARCHIVE_ID});if(changed)ident='other';return {data:response};}};
 }};
 const read=()=>readApprovedSepArchive(mock,{asOf:opts.asOf,isCurrent:()=>active});
 assert.equal((await read()).storedCount,2);assert.equal(queried,1);
 response=[];await assert.rejects(read());response=[...rows,rows[0]];await assert.rejects(read());
 response=rows;active=false;await assert.rejects(read());active=true;
 anonymous=true;await assert.rejects(read());anonymous=false;
 changed=true;await assert.rejects(read());
 assert.equal(queried,4);
});

import {existingResearchCheckpoint,APPROVED_EXISTING_RESEARCH_ARCHIVE,EXISTING_RESEARCH_CHECKPOINT,CURRENT_RESEARCH_CHECKPOINT,ANALYSIS_EDITIONS_RECORDED_AT,summarizeStoredResearchCoverage} from '../src/analysis/phase2-event-archive-preservation.mjs';
test('23-47 established outside-window research is retained in full with the independently recorded default archive checkpoint',async()=>{
 const original=structuredClone(packet),a=await buildEventRevisionArchive(packet,opts);
 assert.deepEqual(a.checkpoint,EXISTING_RESEARCH_CHECKPOINT);
 assert.equal(existingResearchCheckpoint(APPROVED_EXISTING_RESEARCH_ARCHIVE),CURRENT_RESEARCH_CHECKPOINT);
 assert.equal(existingResearchCheckpoint('other-archive'),undefined);
 const rows=revisionInsertRows(a.rows,owner,id);
 const anchors=through=>['NDX','SPX'].map(ticker=>({ticker,through}));
 const oldDate=summarizeStoredResearchCoverage(packet,anchors('2025-12-23'),opts),newDate=summarizeStoredResearchCoverage(packet,anchors('2026-12-23'),opts),unlinked=summarizeStoredResearchCoverage(packet,[],opts);
 assert.deepEqual([oldDate.historicalCount,oldDate.recentCount,newDate.historicalCount,newDate.recentCount,unlinked.unclassifiedCount],[4,2,6,0,6]);
 for(const v of [oldDate,newDate,unlinked]){
  assert.equal(v.caseCount,6);assert.equal(v.revisionCount,12);assert.equal(v.restoreIncludesAll,true);
  assert.ok(!v.operationalAccepted&&!v.modelEligible);
  assert.deepEqual(v.items.map(x=>x.id),oldDate.items.map(x=>x.id));
 }
 assert.deepEqual(packet,original);
 const {state,store}=mock();state.rows=rows;
 const first=await store.read(id,{...opts,checkpoint:EXISTING_RESEARCH_CHECKPOINT});assert.deepEqual(first.packet,original);assert.equal(first.retainedPrefixComplete,true);
 // Simulate a new page: only the separately recorded default anchor is known.
 state.rows=rows.slice(0,11);await assert.rejects(store.read(id,{...opts,checkpoint:EXISTING_RESEARCH_CHECKPOINT}));
 state.rows=[];await assert.rejects(store.read(id,{...opts,checkpoint:EXISTING_RESEARCH_CHECKPOINT}));assert.equal(state.writes,0);
});

test('approved event archive CSP pins only the existing TEST host and SDK, with no general network or script permission',()=>{
 const html=readFileSync(new URL('../market-inflection-research.html',import.meta.url),'utf8');
 const csp=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
 assert.ok(csp);
 const rules=Object.fromEntries(csp.split(';').map(x=>{const [name,...args]=x.trim().split(/ +/);return [name,args];}));
 assert.deepEqual(rules['default-src'],["'none'"]);
 assert.deepEqual(rules['script-src'],["'self'",'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0']);
 assert.deepEqual(rules['connect-src'],["'self'",'https://gopofxyezhwpfxbecrxd.supabase.co']);
 assert.deepEqual(rules['base-uri'],["'none'"]);assert.deepEqual(rules['form-action'],["'none'"]);
});

import {createAnalysisEdits} from '../scripts/build-policy-archive-analysis-editions.mjs';
test('23-36 actual 6 analysis editions extend the independent 12 baseline to 18, alongside declared sources, hypotheses and validation results',async()=>{
 const a=await createAnalysisEdits(ANALYSIS_EDITIONS_RECORDED_AT),clock={consent:true,asOf:ANALYSIS_EDITIONS_RECORDED_AT};
 assert.deepEqual(a.priorCheckpoint,EXISTING_RESEARCH_CHECKPOINT);
 assert.deepEqual(a.checkpoint,CURRENT_RESEARCH_CHECKPOINT);
 assert.deepEqual(a.packet.entries.slice(0,12),packet.entries);
 const rows=a.rows.map(r=>({...r,user_id:owner})),{state,store}=mock();
 state.rows=rows.slice(0,12);
 await assert.rejects(store.read(id,{...clock,checkpoint:existingResearchCheckpoint(id)}));
 state.rows=rows.slice(0,17);
 await assert.rejects(store.read(id,{...clock,checkpoint:existingResearchCheckpoint(id)}));
 state.rows=rows;
 const read=await store.read(id,{...clock,checkpoint:existingResearchCheckpoint(id)});
 assert.deepEqual(read.packet,a.packet);assert.equal(read.retainedPrefixComplete,true);assert.equal(state.writes,0);
 const report=summarizeStoredResearchCoverage(read.packet,['NDX','SPX'].map(ticker=>({ticker,through:'2026-12-23'})),clock);
 assert.deepEqual([report.caseCount,report.revisionCount,report.historicalCount],[6,18,6]);
 assert.deepEqual([report.content.sourceEditions,report.content.evidenceEntries,report.content.declaredFacts,report.content.recordedAnalysisNotes,report.content.declaredHypotheses,report.content.declaredVerificationResults],[4,54,6,6,24,24]);
 assert.equal(report.content.rawOriginalsVerified,false);assert.equal(report.content.sourceVerified,false);
 assert.equal(report.content.processEditions,0);assert.equal(report.content.followupEditions,0);assert.equal(report.content.attachmentNotes,0);
 assert.equal(a.packet.entries.slice(12).every(e=>e.noteRef.kind==='analysis-opinion'&&e.noteRef.text.includes('5관측일 후')&&e.noteRef.text.includes('20관측일 후')&&e.noteRef.text.includes('판단 보류')),true);
});

import {officialSepDots} from '../src/analysis/phase2-official-sep-dots.mjs';
import {OFFICIAL_SEP_DOTS} from '../src/analysis/phase2-official-sep-dots-data.mjs';
test('actual Figure 2 plotted dots; release cutoff, all targets and Table 1 precision',()=>{
 assert.equal(officialSepDots('2026-09-16T17:59:59Z').length,0);
 const old=officialSepDots('2026-12-09T18:59:59Z'),both=officialSepDots('2026-12-09T19:00:00Z');
 assert.equal(old.length,1);assert.deepEqual(old[0],both[0]);assert.equal(both.length,2);
 assert.deepEqual(both.map(r=>r.targets.map(t=>t.participantCount)),[[18,18,17,17,18],[18,18,17,17,18]]);
 assert.deepEqual(both.map(r=>r.targets.map(t=>t.medianBp)),[[412.5,412.5,387.5,362.5,325],[412.5,462.5,412.5,362.5,343.75]]);
 assert.equal(both[1].targets[0].populationVarianceBp2,0);
 assert.equal(both[1].targets[1].change.medianBp,50);
 assert.deepEqual(both[1].targets[1].distribution,[{rateBp:362.5,count:1},{rateBp:462.5,count:9},{rateBp:487.5,count:8}]);
 assert.equal(both[1].targets[1].above,8);assert.equal(both[1].targets[1].below,1);
 assert.ok(both.every(r=>!r.marketImpliedAvailable&&!r.firstAvailableVerified&&!r.modelEligible));
 for(const row of both)for(const t of row.targets)assert.equal(t.below+t.at+t.above,t.participantCount);
});
test('Figure 2 rejects duplicated bins, wrong PDF, changed target, count, and distribution outside Table 1 precision',()=>{
 for(const alter of [x=>x.releases[0].pdfSha256='0'.repeat(64),x=>x.releases[0].targets[0].dots.push(x.releases[0].targets[0].dots[0]),x=>x.releases[0].targets[0].target='2027',x=>x.releases[0].targets[0].participantCount=17,x=>x.releases[0].targets[0].dots[0][0]=0,x=>x.releases.reverse()]){
  const bad=structuredClone(OFFICIAL_SEP_DOTS);alter(bad);assert.throws(()=>officialSepDots(opts.asOf,{packet:bad}));
 }
});
