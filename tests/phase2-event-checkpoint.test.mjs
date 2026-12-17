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
