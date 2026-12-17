import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverMAStructure} from '../src/analysis/phase2-ma-structure-events.mjs';
import {isLocalResearchCandidateId} from '../src/analysis/phase2-local-candidate-identity.mjs';
import {createEventCheckpoint,compareEventCheckpoint} from '../src/analysis/phase2-event-checkpoint.mjs';
import {emptyNotebook,appendNotebook,reviewNotebook,notebookEventResearchNumber,notebookExistingEvent} from '../src/analysis/phase2-event-notebook.mjs';
import {PROCESS_FORMAT,PROCESS_STAGES,reviewEventProcess} from '../src/analysis/phase2-event-process.mjs';
const rows=[...Array(20).fill(100),110,120,125,130,135,130,90,85,80,75,70].map((close,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),close}));
const through=rows.at(-1).date,ticker='NDX';
const candidates=discoverMAStructure(rows,{ticker,from:rows[0].date,to:through,periods:[5,10],pairs:[[5,10]],gapThresholds:{5:[3]},slopeSessions:2,slopeFlatPct:0,sequenceSessions:5,failureSessions:5}).events;
const slash=candidates.filter(e=>e.id.includes('/'));
const opts={consent:true,asOf:'2024-05-01T00:00:00Z'};
const context={ticker,through,profile:'synthetic',rows,candidates};
const identity=e=>({id:e.id,ticker,date:e.date});
test('all four generated slash-key families retain their exact identities',()=>{
 for(const k of ['ma-pair','ma-sequence','ma-order','ma-gap'])assert.ok(slash.some(e=>e.kind===k),k);
 for(const e of slash){assert.ok(isLocalResearchCandidateId(e.id,identity(e)),e.id);assert.equal(isLocalResearchCandidateId(e.id,{ticker:'SPX',date:e.date}),false);assert.equal(isLocalResearchCandidateId(e.id,{ticker,date:'2020-01-01'}),false);}
 for(const id of ['a/b','../secret','MAS-NDX-ma-pair-5/5-2020-01-01-up','MAS-NDX-ma-pair-5/10-2020-02-30-up','MAS-NDX-ma-pair-5%2F10-2020-01-01-up','MAS-NDX-ma-gap-5/-3-2020-01-01-up','MAS-NDX-ma-order-10/5-2020-01-01-flat','MAS-NDX-ma-pair-5/10-2020-01-01-flat','MAS-NDX-ma-sequence-5/10/5-2020-01-01-down'])assert.equal(isLocalResearchCandidateId(id),false,id);
 assert.ok(isLocalResearchCandidateId('legacy_123.foo'));
 assert.equal(notebookEventResearchNumber({id:'legacy_123.foo',ticker,date:'2020-01-01'}),'EVR/NDX/2020-01-01/legacy_123.foo');
});
test('checkpoint roundtrip preserves generated IDs and rejects a mismatched embedded date or index',async()=>{
 const p=await createEventCheckpoint([context]);assert.equal(p.records[0].events.length,candidates.length);assert.ok(p.records[0].events.some(e=>e.id===slash[0].id));assert.ok(!JSON.stringify(p).includes('"close"'));
 const r=await compareEventCheckpoint(p,[context]);assert.equal(r.records[0].status,'same-through');assert.deepEqual(r.records[0].newIds,[]);
 for(const replace of [e=>({...e,date:rows[0].date}),e=>({...e,id:e.id.replace('MAS-NDX','MAS-SPX')})]){const bad=structuredClone(p),i=bad.records[0].events.findIndex(e=>e.id===slash[0].id);bad.records[0].events[i]=replace(bad.records[0].events[i]);await assert.rejects(()=>compareEventCheckpoint(bad,[context]));}
});
test('notebook and process use original event key, encoded research number, and no general token widening',()=>{
 const e=identity(slash[0]);const entry={researchId:'fixture',version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:e,title:'synthetic',reason:'synthetic',evidence:[],relatedId:null};
 const p=appendNotebook(emptyNotebook(),entry,opts),r=reviewNotebook(p,opts);
 assert.deepEqual(r.records[0].event,e);assert.equal(notebookEventResearchNumber(e),'EVR/'+ticker+'/'+e.date+'/'+encodeURIComponent(e.id));
 assert.equal(notebookExistingEvent(r.records,e).exact.length,1);assert.throws(()=>appendNotebook(emptyNotebook(),{...entry,researchId:'fixture/path'},opts));
 const packet={format:PROCESS_FORMAT,eventId:e.id,ticker,eventDate:e.date,caseType:'unknown',evidence:[],stages:Object.fromEntries(PROCESS_STAGES.map(([k])=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 assert.doesNotThrow(()=>reviewEventProcess(packet,{...opts,event:e}));
 assert.throws(()=>reviewEventProcess({...packet,ticker:'SPX'},{...opts,event:{...e,ticker:'SPX'}}));
 assert.throws(()=>reviewEventProcess({...packet,eventDate:rows[0].date},{...opts,event:{...e,date:rows[0].date}}));
 assert.throws(()=>reviewEventProcess({...packet,evidence:[{id:'source/path',domainId:'R04',indicatorId:null,observedDate:'2020-01-01',publishedAt:'2020-01-01T01:00:00Z',availableAt:null,sourceUrl:'https://example.org',sourceVersion:'v1',claim:'synthetic',stance:'supports'}]},{...opts,event:e}));
});
