import test from 'node:test';import assert from 'node:assert/strict';import {createDemoReadingSession} from '../src/analysis/demo-reading-session.mjs';import {searchSharedWorkspace} from '../src/analysis/shared-workspace-search.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),a=id(1),b=id(2);const records=[{id:a,author_id:'A',entry_kind:'research',parent_ids:[],created_at:'2024-01-01T00:00:00Z',published_date:null,title:'a',body:'a',topic:'market',ticker:'NDX'},{id:b,author_id:'B',entry_kind:'feedback',parent_ids:[a],created_at:'2024-01-02T00:00:00Z',published_date:null,title:'b',body:'b',topic:'market',ticker:'NDX'}];
test('352 synthetic readers separated, save toggle, unread and filter before limit',()=>{const x=createDemoReadingSession();x.open('A',a,id(10));x.toggleSaved('A',a);assert.deepEqual(x.status('A',a),{read:true,saved:true});assert.deepEqual(x.status('B',a),{read:false,saved:false});assert.deepEqual([...x.ids('A',records,'unread')],[b]);assert.equal(searchSharedWorkspace(records,{asOf:'2024-02-01T00:00:00Z',allowedIds:x.ids('A',records,'saved'),limit:1}).hits[0].record.id,a);x.toggleSaved('A',a);assert.equal(x.ids('A',records,'saved').size,0);x.reset();assert.equal(x.ids('A',records,'unread').size,2);});
test('353 view retry dedup, unique readers and direct discussion independent',()=>{const x=createDemoReadingSession();x.open('A',a,id(10));x.open('A',a,id(10));x.open('A',a,id(11));x.open('B',a,id(10));assert.throws(()=>x.open('A',b,id(10)));const c=x.counts(a,records);assert.equal(c.viewCount,3);assert.equal(c.uniqueReaders,2);assert.equal(c.feedbackCount,1);assert.equal(c.discussionParticipants,1);assert.equal(c.researchImportance,null);assert.equal(c.modelEligible,false);x.reset();assert.equal(x.counts(a,records).viewCount,0);});
test('25-7 saving an unopened entry does not count as a view or affect other readers',()=>{
 const x=createDemoReadingSession();
 x.toggleSaved('A',a);
 assert.deepEqual([...x.ids('A',records,'saved-unread')],[a]);
 assert.equal(x.ids('B',records,'saved-unread').size,0);
 assert.equal(x.counts(a,records).viewCount,0);
 x.open('B',a,id(20));
 assert.equal(x.ids('A',records,'saved-unread').size,1);
 x.open('A',a,id(21));
 assert.equal(x.ids('A',records,'saved-unread').size,0);
 assert.equal(x.ids('A',records,'saved').size,1);
 x.reset();
 assert.equal(x.ids('A',records,'saved').size,0);
});
