import test from 'node:test';import assert from 'node:assert/strict';import {createEventCheckpoint,compareEventCheckpoint,EVENT_CHECKPOINT_FORMAT} from '../src/analysis/phase2-event-checkpoint.mjs';
const oldRows=[{date:'2024-01-02',close:100},{date:'2024-01-03',close:90},{date:'2024-01-04',close:95}],newRows=[...oldRows,{date:'2024-01-05',close:100}];
const prior={ticker:'NDX',through:'2024-01-04',profile:'synthetic-config-v1',rows:oldRows,candidates:[{id:'old',date:'2024-01-03'}]};
const current={...prior,through:'2024-01-05',rows:newRows,candidates:[...prior.candidates,{id:'reconstructed-earlier',date:'2024-01-04'},{id:'new',date:'2024-01-05'}]};
test('checkpoint saves identities and input digest only, compares exact prefix and selects strictly later unrecorded events',async()=>{
 const p=await createEventCheckpoint([prior]);assert.equal(p.format,EVENT_CHECKPOINT_FORMAT);assert.deepEqual(Object.keys(p.records[0]),['ticker','through','profile','rowCount','prefixDigest','events']);assert.equal(p.records[0].prefixDigest.length,64);assert.equal(p.records[0].rowCount,3);assert.ok(!JSON.stringify(p).includes('"close"'));
 const before=JSON.stringify(p),r=await compareEventCheckpoint(p,[current]);assert.deepEqual(r.records[0].newIds,['new']);assert.equal(r.records[0].earlierUnrecordedCount,1);assert.equal(r.records[0].status,'compared');assert.equal(r.checkpointAuthenticated,false);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(p),before);
});
test('reject mismatch, modified or missing prefix, earlier dates, other index; same date is not newly observed',async()=>{
 const p=await createEventCheckpoint([prior]);
 for(const [c,status] of [[{...current,profile:'other'},'profile-mismatch'],[{...current,rows:[{...newRows[0],close:101},...newRows.slice(1)]},'prefix-mismatch'],[{...current,rows:newRows.slice(1)},'prefix-mismatch'],[{...prior,through:'2024-01-03'},'earlier-current'],[{...current,ticker:'SPX'},'no-checkpoint'],[prior,'same-through']]){
 const r=(await compareEventCheckpoint(p,[c])).records[0];assert.equal(r.status,status);assert.deepEqual(r.newIds,[]);
 }
});
test('strict schema, duplicate and future identities, unobserved end and extra fields fail closed',async()=>{
 const p=await createEventCheckpoint([prior]);
 await assert.rejects(createEventCheckpoint([{...prior,candidates:[prior.candidates[0],prior.candidates[0]]}]));
 await assert.rejects(createEventCheckpoint([{...prior,candidates:[{id:'later',date:'2024-01-05'}]}]));
 await assert.rejects(createEventCheckpoint([{...prior,through:'2024-01-05'}]));
 await assert.rejects(compareEventCheckpoint({...p,raw:[]},[current]));
 await assert.rejects(compareEventCheckpoint({...p,records:[{...p.records[0],events:[{id:'bad',date:'2024-01-05'}]}]},[current]));
});

test('same candidate ID with a different observed date blocks all new labels for that ticker',async()=>{
 const p=await createEventCheckpoint([prior]),tampered={...p,records:[{...p.records[0],events:[{id:'old',date:'2024-01-02'}]}]},r=(await compareEventCheckpoint(tampered,[current])).records[0];
 assert.equal(r.status,'candidate-date-conflict');assert.equal(r.dateConflictCount,1);assert.deepEqual(r.dateConflictExamples,[{id:'old',previousDate:'2024-01-02',currentDate:'2024-01-03'}]);assert.deepEqual(r.newIds,[]);assert.equal(r.earlierUnrecordedCount,0);
 // A distinct ticker with correct input retains its independent comparison.
 const p2=await createEventCheckpoint([{...prior,ticker:'SPX'}]);const mixed={format:p.format,records:[tampered.records[0],p2.records[0]]};
 const both=await compareEventCheckpoint(mixed,[current,{...current,ticker:'SPX'}]);assert.equal(both.records[0].status,'candidate-date-conflict');assert.equal(both.records[1].status,'compared');assert.deepEqual(both.records[1].newIds,['new']);
});
test('checkpoint candidate dates must be exact supplied valid closes, including imported saved records',async()=>{
 const p=await createEventCheckpoint([prior]);
 const missingDate={...p,records:[{...p.records[0],events:[{id:'old',date:'2024-01-01'}]}]};
 const r=(await compareEventCheckpoint(missingDate,[current])).records[0];assert.equal(r.status,'checkpoint-date-unobserved');assert.equal(r.unobservedStoredCount,1);assert.deepEqual(r.newIds,[]);
 await assert.rejects(createEventCheckpoint([{...prior,candidates:[{id:'unobserved',date:'2024-01-01'}]}]),/실제 입력 관측값 미확보/);
 const nullRows=[oldRows[0],{...oldRows[1],close:null},oldRows[2]],nullPrior={...prior,rows:nullRows,candidates:[]},nullPacket=await createEventCheckpoint([nullPrior]),stored={...nullPacket,records:[{...nullPacket.records[0],events:[{id:'null-date',date:'2024-01-03'}]}]};
 assert.equal((await compareEventCheckpoint(stored,[nullPrior])).records[0].status,'checkpoint-date-unobserved');
 await assert.rejects(compareEventCheckpoint(p,[{...current,candidates:[{id:'bad',date:'2024-01-01'}]}]),/실제 입력 관측값 미확보/);
});
