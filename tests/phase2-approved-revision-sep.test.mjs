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
