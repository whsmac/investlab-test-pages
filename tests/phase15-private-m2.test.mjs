import test from 'node:test';
import assert from 'node:assert/strict';
import {projectStoredBoardM2,readStoredBoardM2,readBoardM2ForOwner,existingM2Client,AUTH_STORAGE,CONFIG_STORAGE} from '../src/market/phase15-private-m2.mjs';
import {BOARD_M2_RECEIPTS,m2ReceiptPlan} from '../src/market/phase15-m2-receipts.mjs';
import {periodView} from '../src/market/phase15-model.mjs';
const owner='fixture-owner',today=new Date('2026-12-26T00:00:00Z');
const release=(date,base)=>({releaseDate:date,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+date.replaceAll('-','')+'/',publishedAt:null,verifiedAvailableAt:null,rows:Array.from({length:17},(_,i)=>[new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7))-2-16+i,1)).toISOString().slice(0,7),(base+i).toFixed(1)])});
const make=(document_key,date,base)=>({user_id:owner,module:'research_reference',document_key,revision:1,payload:{format:'INVESTLAB_BOARD_H6_RELEASES_V1',scope:'private-descriptive-only',sourceProvider:'Federal Reserve Board',rightsUrl:'https://www.federalreserve.gov/disclaimer.htm',seriesId:'H6/H6_M2/M2.M',unit:'USD billions',seasonalAdjustment:'SA',sourceTable:'Table 1',datePrecision:'day',modelEligible:false,historicalPointInTimeEligible:false,firstAvailableVerified:false,reviewDate:date,releases:[release(date,base)]}});
const plan=m2ReceiptPlan(),readToday=new Date(Math.max(+today,Date.parse(plan.at(-1).releaseDate+'T12:00:00Z')));
const docs=[make('board_h6_releases_202312_202611','2026-11-24',100),make(BOARD_M2_RECEIPTS[1].exact,'2026-12-22',110)];
test('M2 exact existing dated Board releases, monthly precision and latest revision preserved',()=>{
 const x=projectStoredBoardM2(docs,{ownerId:owner,today,additionalReceipts:[]});
 assert.equal(x.id,'m2');assert.equal(x.private,true);assert.equal(x.unit,'USD 십억');assert.equal(x.lastAsOf,'2026-11');assert.equal(x.rows.at(-1).value,126);assert.equal(x.rows.length,18);
 assert.equal(x.sourcePublishedOn,'2026-12-22');assert.equal(x.collectedAt,null);assert.equal(x.modelEligible,false);assert.equal(x.rows.at(-1).releaseDate,'2026-12-22');assert.ok(x.rows.at(-1).sourceUrl.endsWith('20261222/'));
 assert.equal(periodView(x,x.rows,'1d').change,null);assert.equal(periodView(x,x.rows,'1m').baseline,'2026-10-01');
 assert.equal(projectStoredBoardM2(docs,{ownerId:owner,today:new Date('2027-02-12'),additionalReceipts:[]}).status,'지연');
 assert.equal(JSON.stringify(x).includes(owner),false);
});
test('wrong owner, key, date or payload refused without source fallback',()=>{
 for(const changed of [[{...docs[0],user_id:'other'},docs[1]],[{...docs[0],document_key:'other'},docs[1]],[docs[0],{...docs[1],document_key:'board_h6_releases_20261222_unreviewed'}],[docs[0],{...docs[1],revision:2}],[docs[0],{...docs[1],payload:{...docs[1].payload,scope:'public'}}]])assert.throws(()=>projectStoredBoardM2(changed,{ownerId:owner,today,additionalReceipts:[]}));
});
function mock({userIds=[owner,owner],result=docs}={}){
 const calls=[];let i=0,j=0;return {calls,auth:{getUser:async()=>{calls.push(['getUser']);return {data:{user:{id:userIds[i++],is_anonymous:false}}};}},from(table){calls.push(['from',table]);const q={select(v){calls.push(['select',v]);return q;},eq(k,v){calls.push(['eq',k,v]);return q;},like(k,v){calls.push(['like',k,v]);return q;},async limit(n){calls.push(['limit',n]);const next=result[j++];return {data:next?[next]:[]};}};return q;}};
}
test('explicit owner-scoped SELECT only: exact keys, existing owner before and after, no other docs',async()=>{
 const client=mock();const x=await readStoredBoardM2(client,{consent:true,today:readToday});
 assert.equal(x.id,'m2');assert.equal(client.calls.filter(c=>c[0]==='getUser').length,2);
 assert.deepEqual(client.calls.filter(c=>c[0]==='from'),Array(plan.length).fill(['from','investlab_phase2_documents']));
 assert.deepEqual(client.calls.filter(c=>c[0]==='eq'&&c[1]==='user_id'),Array(plan.length).fill(['eq','user_id',owner]));
 assert.deepEqual(client.calls.filter(c=>c[0]==='eq'&&c[1]==='module'),Array(plan.length).fill(['eq','module','research_reference']));
 assert.deepEqual(client.calls.filter(c=>c[0]==='eq'&&c[1]==='document_key').map(c=>c[2]),plan.map(r=>r.exact));
 assert.equal(client.calls.filter(c=>c[0]==='like').length,0);
 assert.equal(x.archiveCoverage.expected,plan.length);assert.equal(x.archiveCoverage.restored,2);assert.equal(x.archiveCoverage.complete,plan.length===2);
 const rejected=mock();await assert.rejects(readStoredBoardM2(rejected,{consent:false,today:readToday}));assert.equal(rejected.calls.length,0);
 await assert.rejects(readStoredBoardM2(mock({userIds:[owner,'changed']}),{consent:true,today:readToday}));
 await assert.rejects(readStoredBoardM2(mock(),{consent:true,today:readToday,isCurrent:()=>false}));
});
test('existing connection exclusively permits present TEST publishable key/session; no login and no new config',async()=>{
 const good={url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture'},calls=[];
 const scope={localStorage:{getItem:k=>k===CONFIG_STORAGE?JSON.stringify(good):k===AUTH_STORAGE?'session-fixture':null},supabase:{createClient:(url,key,opts)=>{calls.push([url,key,opts]);return {fixture:true};}}};
 assert.deepEqual(await existingM2Client(scope),{fixture:true});assert.equal(calls[0][2].auth.storageKey,AUTH_STORAGE);assert.equal(calls[0][2].auth.autoRefreshToken,false);
 for(const config of [{...good,key:'sb_secret_fixture'},{...good,url:'https://example.invalid'}]){
  await assert.rejects(existingM2Client({...scope,localStorage:{getItem:k=>k===CONFIG_STORAGE?JSON.stringify(config):'fixture'}}));
 }
});

test('synthetic reviewed future exact receipt, no additional wildcard or implicit permission',async()=>{
 const date='2027-01-26',future=make('board_h6_releases_20270126_fixture',date,120);
 const receipt={exact:future.document_key,releaseDate:date,receipt:'https://github.com/whsmac/investlab-test-pages/blob/1234567/docs/fixture.md'};
 const nextToday=new Date('2027-01-27T00:00:00Z'),result=[...docs,future];
 assert.throws(()=>projectStoredBoardM2(result,{ownerId:owner,today:nextToday,additionalReceipts:[]}));
 const client=mock({result}),x=await readBoardM2ForOwner(client,{ownerId:owner,today:nextToday,additionalReceipts:[receipt]});
 assert.equal(x.lastAsOf,'2026-12');assert.equal(x.editionHistory.editions.length,3);
 assert.deepEqual(client.calls.filter(c=>c[0]==='eq'&&c[1]==='document_key').map(c=>c[2]),[docs[0].document_key,docs[1].document_key,future.document_key]);
 assert.equal(client.calls.filter(c=>c[0]==='like').length,0);
 for(const r of [{...receipt,releaseDate:'2027-02-26'},{...receipt,prefix:'board_'},{...receipt,receipt:'https://example.invalid/'},{...receipt,releaseDate:'2026-12-22'}]){
  const rejected=mock({result});await assert.rejects(readBoardM2ForOwner(rejected,{ownerId:owner,today:nextToday,additionalReceipts:[r]}));assert.equal(rejected.calls.length,0);
 }
 const before=mock({result});await assert.rejects(readBoardM2ForOwner(before,{ownerId:owner,today,additionalReceipts:[receipt]}));assert.equal(before.calls.length,0);
});
test('empty known receipt preserves only decoded existing M2 editions, never claims latest; malformed or wrong owner still rejected',async()=>{
 for(const [index,partial] of [[0,[null,docs[1]]],[1,[docs[0],null]]]){
  assert.throws(()=>projectStoredBoardM2(partial,{ownerId:owner,today,additionalReceipts:[]}));
  const x=projectStoredBoardM2(partial,{ownerId:owner,today,additionalReceipts:[],allowMissingPartitions:true});
  assert.equal(x.status,'부분 자료');assert.equal(x.archiveCoverage.restored,1);assert.equal(x.archiveCoverage.missing[0].releaseDate,docs[index].payload.reviewDate);
  assert.equal(x.editionHistory.editions.length,1);assert.match(x.detail,/최신 확인 아님/);
 }
 assert.throws(()=>projectStoredBoardM2([null,null],{ownerId:owner,today,additionalReceipts:[],allowMissingPartitions:true}));
 assert.throws(()=>projectStoredBoardM2([null,{...docs[1],user_id:'other'}],{ownerId:owner,today,additionalReceipts:[],allowMissingPartitions:true}));
 const reads=[],client={auth:{getUser:async()=>({data:{user:{id:owner,is_anonymous:false}}})},from(){const q={select(){return q;},eq(){return q;},like(){return q;},async limit(){reads.push(true);return {data:reads.length===1?[docs[0]]:[]};}};return q;}};
 const x=await readStoredBoardM2(client,{consent:true,today:readToday});assert.equal(reads.length,plan.length);assert.equal(x.status,'부분 자료');assert.equal(x.sourcePublishedOn,'2026-11-24');
});


test('M2 retry preserves verified releases and requests only missing exact receipt',async()=>{
 const first=await readStoredBoardM2(mock({result:[docs[0],null]}),{consent:true,today:readToday});
 const client=mock({result:[docs[1]]}),next=await readStoredBoardM2(client,{consent:true,today:readToday,resume:first});
 assert.equal(next.archiveCoverage.complete,true);assert.equal(next.sourcePublishedOn,'2026-12-22');
 assert.deepEqual(client.calls.filter(c=>c[0]==='eq'&&c[1]==='document_key').map(c=>c[2]),[docs[1].document_key]);
 const foreign=mock({userIds:['other','other'],result:[docs[1]]});
 await assert.rejects(readStoredBoardM2(foreign,{consent:true,today:readToday,resume:first}));
 assert.equal(foreign.calls.filter(c=>c[0]==='from').length,0);
});
test('transient M2 read failure leaves verified edition partial; denied response fails closed',async()=>{
 function client(status){
  const requested=[];
  return {requested,auth:{getUser:async()=>({data:{user:{id:owner}}})},from(){let key;const q={select(){return q;},eq(k,v){if(k==='document_key')key=v;return q;},async limit(){requested.push(key);return key===docs[0].document_key?{data:[docs[0]]}:{error:{status},status};}};return q;}};
 }
 const c=client(503),first=await readStoredBoardM2(c,{consent:true,today:readToday});
 assert.equal(first.archiveCoverage.complete,false);assert.deepEqual(first.archiveCoverage.transportMissing,['2026-12-22']);
 assert.equal(first.sourcePublishedOn,'2026-11-24');assert.equal(c.requested.filter(k=>k===docs[1].document_key).length,2);
 await assert.rejects(readStoredBoardM2(client(403),{consent:true,today:readToday}));
});

 test('M2 authentication transport and bare status are checked before permissive stored rows',async()=>{
  const denied=mock();denied.auth.getUser=async()=>({status:403,data:{user:{id:owner}}});
  await assert.rejects(readStoredBoardM2(denied,{consent:true,today:readToday}));assert.equal(denied.calls.length,0);
  const recovery=mock();let auth=0;recovery.auth.getUser=async()=>({status:++auth===1?503:200,data:{user:{id:owner}}});
  const restored=await readStoredBoardM2(recovery,{consent:true,today:readToday});assert.equal(restored.id,'m2');assert.equal(auth,3);
  const changed=mock();let checked=0;changed.auth.getUser=async()=>({status:++checked===1?200:403,data:{user:{id:owner}}});
  await assert.rejects(readStoredBoardM2(changed,{consent:true,today:readToday}));
 });
