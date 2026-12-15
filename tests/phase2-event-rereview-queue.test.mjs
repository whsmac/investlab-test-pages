import test from 'node:test';import assert from 'node:assert/strict';
import {reviewEventRereviewQueue as review} from '../src/analysis/phase2-event-rereview-queue.mjs';
import {replayStructuralVintages} from '../src/analysis/phase2-structural-vintage-replay.mjs';
import {emptyNotebook,appendNotebook,attachNotebookProcess,attachNotebookFollowup} from '../src/analysis/phase2-event-notebook.mjs';
const day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),at=i=>day(i)+'T21:00:00Z',opts={consent:true,asOf:'2025-02-01T00:00:00Z'};
function packet(){const sessions=Array.from({length:320},(_,i)=>({date:day(i),closeAt:day(i)+'T20:00:00Z'}));return {format:'INVESTLAB_STRUCTURAL_WORKFLOW_LOCAL_V1',notebook:emptyNotebook(),replay:{format:'INVESTLAB_STRUCTURAL_VINTAGE_LOCAL_V1',classification:'synthetic',design:{ticker:'NDX',from:day(0),calendarId:'fixture',providerId:'fixture',sourceUrl:'https://example.org/fixture',windowSessions:5,minFamilies:2},sessions,records:sessions.map((s,i)=>({id:'r'+i,date:s.date,providerId:'fixture',basis:'price-index-close',close:i<250?100:80-(i-250)*.1,publishedAt:at(i),availableAt:at(i),sourceVersion:'v1'})),cutoffs:[at(255),at(319)]}}}
async function fixture(){const p=packet(),replay=await replayStructuralVintages(p.replay,opts),c=replay.snapshots[0].candidates[0];assert.ok(c);const event={id:c.identityId,ticker:'NDX',date:c.qualificationDate};const create={researchId:'study',version:1,action:'create',recordedAt:at(256),event,title:'fixture',reason:'explicit local study',evidence:[],relatedId:null};
 const processRef={version:1,asOf:at(256),packet:{format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))}};
 return {p,event,create,processRef}}

async function setup(){
 const {p,event,create,processRef}=await fixture();
 p.notebook=appendNotebook(p.notebook,create,opts);
 p.notebook=attachNotebookProcess(p.notebook,{researchId:'study',event,processRef,recordedAt:at(257)},opts);
 const proposal={id:'change',researchId:'study',eventId:event.id,baseProcessNotebookVersion:2,receivedAt:at(261),proposedAsOf:at(260),packet:structuredClone(processRef.packet)};
 return {format:'INVESTLAB_EVENT_REREVIEW_QUEUE_LOCAL_V1',workflow:p,proposals:[proposal]}
}
const evidence={id:'new',domainId:'R01',indicatorId:'I01',observedDate:day(200),publishedAt:at(201),availableAt:at(201),sourceUrl:'https://example.org/evidence',sourceVersion:'v1',claim:'synthetic contrary evidence',stance:'contradicts'};
function add(p,linked=true){const q=p.proposals[0].packet;q.evidence.push({...evidence});if(linked)q.stages.early={status:'hypothesis',note:'review contrary evidence',evidenceIds:['new']};return p}
test('new contrary evidence prioritized without changing historical inputs or forecast',async()=>{const p=add(await setup()),before=JSON.stringify(p),r=await review(p,opts);assert.equal(r.counts['counterevidence-review'],1);assert.equal(r.queue[0].added[0].declaredPreEvent,true);assert.equal(r.queue[0].added[0].eligibleAsOriginalForecastEvidence,false);assert.deepEqual(r.queue[0].newlyLinkedContrary,['new']);assert.equal(JSON.stringify(p),before);assert.equal(r.automaticResearchUpdate,false);assert.equal(r.modelEligible,false)});
test('unlinked evidence and unchanged proposal separately routed',async()=>{const p=add(await setup(),false);assert.equal((await review(p,opts)).queue[0].priority,'record-quality-review');const q=await setup();assert.equal((await review(q,opts)).queue[0].priority,'no-change')});
test('substantive hypothesis change, stale base and competing proposals',async()=>{const p=await setup();p.proposals[0].packet.caseType='gradual-hypothesis';assert.equal((await review(p,opts)).queue[0].priority,'substantive-review');p.proposals[0].baseProcessNotebookVersion=1;assert.equal((await review(p,opts)).queue[0].status,'missing-or-stale-base');p.proposals[0].baseProcessNotebookVersion=2;p.proposals.push({...p.proposals[0],id:'other'});assert.ok((await review(p,opts)).queue.every(q=>q.status==='competing-proposals'))});
test('wrong event, historical identity or chronology blocks proposal',async()=>{const p=await setup();p.proposals[0].eventId='other';assert.equal((await review(p,opts)).queue[0].status,'event-mismatch');const q=await setup();q.proposals[0].proposedAsOf=at(257);assert.equal((await review(q,opts)).queue[0].status,'proposal-chronology-mismatch');const r=await setup();r.workflow.replay.records.push({...r.workflow.replay.records[0],id:'revision',close:99,publishedAt:at(260),availableAt:at(260),sourceVersion:'v2'});assert.equal((await review(r,opts)).queue[0].status,'workflow-link-review')});
test('prior evidence cannot be edited; malformed and missing consent blocked',async()=>{const p=add(await setup());p.workflow.notebook.entries[1].processRef.packet=structuredClone(p.proposals[0].packet);p.proposals[0].packet.evidence[0].claim='changed';assert.equal((await review(p,opts)).queue[0].status,'invalid-revision-or-original-changed');await assert.rejects(()=>review(p,{...opts,consent:false}));const q=await setup();q.proposals.push({...q.proposals[0]});await assert.rejects(()=>review(q,opts))});

test('completed research with mismatched followup cannot advance proposal',async()=>{
 const p=add(await setup()),w=p.workflow,event=w.notebook.entries[0].event;
 const i=w.replay.records.findIndex(r=>r.date===event.date),rows=w.replay.records.slice(i,i+61).map(({date,close})=>({date,close}));
 w.notebook=attachNotebookFollowup(w.notebook,{researchId:'study',event,followRef:{processNotebookVersion:2,through:rows.at(-1).date,source:'fixture https://example.org/fixture',rows},recordedAt:at(319)},opts);
 w.notebook=appendNotebook(w.notebook,{researchId:'study',version:4,action:'complete',recordedAt:at(320),event:null,title:null,reason:'synthetic completion',evidence:[{id:'completion',domainId:'R01',sourceUrl:'https://example.org/complete',sourceVersion:'v1',publishedAt:at(201),availableAt:at(201),claim:'synthetic completion',stance:'supports'}],relatedId:null},opts);
 p.proposals[0].receivedAt=at(322);p.proposals[0].proposedAsOf=at(321);
 let r=await review(p,opts);assert.equal(r.queue[0].priority,'counterevidence-review');assert.equal(r.queue[0].nextAction,'explicit-reopen-and-review');
 w.notebook.entries[2].followRef.source='other';const before=JSON.stringify(p);r=await review(p,opts);assert.equal(r.queue[0].status,'workflow-link-review');assert.equal(r.queue[0].reopenRequired,true);assert.equal(JSON.stringify(p),before);assert.equal(r.automaticResearchUpdate,false);
});
