import test from 'node:test';
import assert from 'node:assert/strict';
import {m2ReceiptPlan} from '../src/market/phase15-m2-receipts.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {PRIVATE_ARCHIVE_IDS,projectPrivateArchive,readPrivateArchive} from '../src/market/phase15-private-archive.mjs';
import {periodView,observationSegments} from '../src/market/phase15-model.mjs';
const owner='fixture-owner',today=new Date('2026-12-26T00:00:00Z'),DAY=86400000;
const nominal=['observationDate','1 Mo','1.5 Month','2 Mo','3 Mo','4 Mo','6 Mo','1 Yr','2 Yr','3 Yr','5 Yr','7 Yr','10 Yr','20 Yr','30 Yr'];
const historical=nominal.filter(x=>x!=='1.5 Month');
const day=n=>new Date(n).toISOString().slice(0,10);
// Synthetic values, with source identity/size/date boundaries from the verified metadata only.
function fixture(k){
 const treasury=k.id==='us2y',hist=treasury&&k.first<'2024';
 const fields=treasury?(hist?historical:nominal):['observationPeriod','rawValue'];
 const a=Date.parse(k.first),b=Date.parse(k.last),days=(b-a)/DAY;
 const rows=Array.from({length:k.count},(_,i)=>[day(a+Math.floor(days*i/(k.count-1))*DAY),...fields.slice(1).map((f,j)=>treasury?(f==='2 Yr'?(2+i/10000).toFixed(4):(1+j/10).toFixed(2)):String(100+i))]);
 return {user_id:owner,module:'research_reference',document_key:k.key,revision:k.revision,payload:{format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',scope:'private-descriptive-only',seriesId:k.series,sourceSha256:k.sha,sourceProvider:treasury?'U.S. Department of the Treasury':'Federal Reserve Board',sourceUrl:treasury?'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve':'https://www.federalreserve.gov/releases/h41/',rightsUrl:treasury?'https://www.copyright.gov/title17/92chap1.html':'https://www.federalreserve.gov/disclaimer.htm',unit:treasury?'percent':'USD millions',frequency:treasury?'daily':'weekly',historicalPointInTimeEligible:false,modelEligible:false,publishedAt:null,verifiedAvailableAt:null,collectedAt:null,rightsBasis:'synthetic fixture',vintageClass:'fixture',rowFields:fields,rows,...(hist?{missingPolicy:'original-empty-string-to-null',partitionFirst:k.first,partitionLast:k.last}:{})}};
}
const docs=id=>ARCHIVE_KEYS.filter(k=>k.id===id).map(fixture);
test('fixed 12 identity manifest only: exact four approved existing series with date/size metadata',()=>{
 assert.deepEqual([...new Set(ARCHIVE_KEYS.map(k=>k.id))].sort(),[...PRIVATE_ARCHIVE_IDS].sort());assert.equal(ARCHIVE_KEYS.length,12);
 assert.equal(ARCHIVE_KEYS.filter(k=>k.id==='us2y').reduce((a,k)=>a+k.count,0),6242);
 assert.equal(ARCHIVE_KEYS.filter(k=>k.id==='bank_reserves').reduce((a,k)=>a+k.count,0),1252);
});
test('weekly three H4.1 existing series projection preserves cadence, unit, owner boundary and observation age',()=>{
 for(const id of ['fed_assets','bank_reserves','tga']){
  const x=projectPrivateArchive(id,docs(id),{ownerId:owner,today});
  assert.equal(x.lastAsOf,'2026-12-09');assert.equal(x.rows.length,1252);assert.equal(x.unit,'USD 백만');assert.equal(x.status,'지연');assert.equal(x.cadence,'주간');assert.equal(x.private,true);assert.equal(x.modelEligible,false);assert.equal(x.collectedAt,null);assert.equal(x.gapCount,0);assert.equal(periodView(x,x.rows,'1d').status,'주기상 선택 불가');assert.equal(JSON.stringify(x).includes(owner),false);
 }
});
test('Treasury picks exact named 2 Yr across historical schema differences; known 2024–25 gap breaks chart and period comparison',()=>{
 const x=projectPrivateArchive('us2y',docs('us2y'),{ownerId:owner,today});
 assert.equal(x.rows.length,6242);assert.equal(x.lastAsOf,'2026-12-14');assert.equal(x.unit,'%');assert.equal(x.rows[0].value,2);assert.equal(x.status,'지연');
 assert.equal(x.rows.find(r=>r.date==='2026-01-02').breakBefore,true);
 const v=periodView(x,x.rows,'3y');assert.equal(v.change,null);assert.equal(v.status,'기간 중 관측 공백');assert.equal(observationSegments(v.points).length,2);
 assert.equal(periodView(x,x.rows,'1m').change.unit,'bp');
});
test('historical null in exact maturity never becomes zero; segment breaks, current nominal null rejected under recorded contract',()=>{
 const a=docs('us2y'),p=a[0].payload;p.rows[1][p.rowFields.indexOf('2 Yr')]=null;
 const x=projectPrivateArchive('us2y',a,{ownerId:owner,today});
 assert.equal(x.missing,1);assert.equal(x.rows.length,6241);assert.equal(x.rows[1].breakBefore,true);
 const b=a.at(-1).payload;b.rows[1][b.rowFields.indexOf('2 Yr')]=null;
 assert.throws(()=>projectPrivateArchive('us2y',a,{ownerId:owner,today}));
});
test('owner/key/series/hash/row boundary/vintage/field order mismatches refuse the affected source',()=>{
 const mutate=[d=>{d.user_id='other';},d=>{d.document_key='other';},d=>{d.payload.seriesId='other';},d=>{d.payload.sourceSha256='wrong';},d=>{d.payload.rows.pop();},d=>{d.payload.modelEligible=true;},d=>{d.payload.rowFields=['rawValue','observationPeriod'];},d=>{d.payload.sourceUrl='https://example.invalid/';}];
 for(const fn of mutate){const a=docs('fed_assets');fn(a[0]);assert.throws(()=>projectPrivateArchive('fed_assets',a,{ownerId:owner,today}));}
});
function mock({changeOwner=false,badId=null,missingKey=null}={}){
 const calls=[];let user=0;
 return {calls,auth:{getUser:async()=>({data:{user:{id:changeOwner&&user++?'changed':owner,is_anonymous:false}}})},from(table){const query={select(s){calls.push(['select',table,s]);return query;},eq(k,v){calls.push(['eq',k,v]);return query;},in(k,keys){calls.push(['in',k,keys]);query.keys=keys;return query;},like(){return query;},async limit(n){calls.push(['limit',n]);const selected=ARCHIVE_KEYS.filter(k=>query.keys?.includes(k.key));const data=selected.filter(k=>k.key!==missingKey).map(fixture);return selected.some(k=>k.id===badId)?{error:'fixture'}:{data,count:data.length};}};return query;}};
}
test('owner checked before and after, exactly scoped keys only, one failed indicator does not discard independent sources',async()=>{
 const c=mock({badId:'tga'}),r=await readPrivateArchive(c,{consent:true,today});assert.equal(r.items.size,3);assert.deepEqual(r.failed,['tga']);
 assert.equal(c.calls.filter(a=>a[0]==='select').length,4);assert.deepEqual(c.calls.filter(a=>a[0]==='in').flatMap(a=>a[2]).sort(),ARCHIVE_KEYS.map(k=>k.key).sort());
 assert.equal(c.calls.filter(a=>a[0]==='eq'&&a[1]==='user_id'&&a[2]===owner).length,4);
 const no=mock();await assert.rejects(readPrivateArchive(no,{consent:false,today}));assert.equal(no.calls.length,0);
 await assert.rejects(readPrivateArchive(mock({changeOwner:true}),{consent:true,today}));
 await assert.rejects(readPrivateArchive(mock(),{consent:true,today,isCurrent:()=>false}));
});
test('combined consent uses same owner scope and independent M2 error, never auto-fetches unrelated keys',async()=>{
 const plan=m2ReceiptPlan(),readToday=new Date(Math.max(+today,Date.parse(plan.at(-1).releaseDate+'T12:00:00Z')));
 const c=mock(),r=await readPrivateArchive(c,{consent:true,includeM2:true,today:readToday});assert.equal(r.items.size,4);assert.deepEqual(r.failed,['m2']);
 const selected=c.calls.filter(a=>a[0]==='select');assert.equal(selected.length,4+plan.length); // empty M2 documents: only reviewed exact keys, then four independent archives
 assert.deepEqual(c.calls.filter(a=>a[0]==='eq'&&a[1]==='document_key').map(a=>a[2]),plan.map(x=>x.exact));
 assert.equal(c.calls.filter(a=>a[0]==='eq'&&a[1]==='user_id'&&a[2]===owner).length,4+plan.length);
});
test('restore independently known partitions only: missing range explicitly marked, no cross-gap change, corrupt or foreign data rejected',async()=>{
 const all=docs('us2y'),missing=all[3],partial=all.filter(d=>d!==missing);
 assert.throws(()=>projectPrivateArchive('us2y',partial,{ownerId:owner,today}));
 const result=projectPrivateArchive('us2y',partial,{ownerId:owner,today,allowMissingPartitions:true});
 assert.equal(result.status,'부분 자료');assert.equal(result.archiveCoverage.restored,7);assert.equal(result.archiveCoverage.expected,8);
 assert.deepEqual(result.archiveCoverage.missing,[{start:ARCHIVE_KEYS.find(k=>k.key===missing.document_key).first,end:ARCHIVE_KEYS.find(k=>k.key===missing.document_key).last}]);
 assert.equal(result.rows.find(r=>r.date===all[4].payload.rows[0][0]).breakBefore,true);
 assert.equal(result.lastAsOf,'2026-12-14');assert.match(result.detail,/최신 확인 아님/);
 const early=projectPrivateArchive('bank_reserves',docs('bank_reserves').slice(0,1),{ownerId:owner,today,allowMissingPartitions:true});
 assert.equal(early.status,'부분 자료');assert.equal(early.lastAsOf,'2014-12-31');assert.equal(early.archiveCoverage.complete,false);
 for(const invalid of [[...partial,{...missing,user_id:'foreign'}],[...partial,partial[0]],[...partial,{...missing,document_key:'unknown'}]])assert.throws(()=>projectPrivateArchive('us2y',invalid,{ownerId:owner,today,allowMissingPartitions:true}));
 const c=mock({missingKey:missing.document_key}),r=await readPrivateArchive(c,{consent:true,today});
 assert.deepEqual(r.partial,['us2y']);assert.equal(r.items.size,4);assert.equal(c.calls.filter(x=>x[0]==='select').length,4);
 const complete=mock(),restored=await readPrivateArchive(complete,{consent:true,today,resume:r});
 assert.deepEqual(restored.partial,[]);assert.equal(restored.items.get('us2y').rows.length,6242);
 assert.deepEqual(complete.calls.filter(a=>a[0]==='in').flatMap(a=>a[2]),[missing.document_key]);
 
});

test('scoped personal archive retry reuses already verified indicators and checks identity again',async()=>{
 const firstClient=mock({badId:'tga'}),first=await readPrivateArchive(firstClient,{consent:true,today});
 const good=mock(),next=await readPrivateArchive(good,{consent:true,today,resume:first});
 assert.equal(next.items.size,4);assert.deepEqual(next.failed,[]);
 assert.equal(next.items.get('us2y'),first.items.get('us2y'));
 assert.equal(next.items.get('fed_assets'),first.items.get('fed_assets'));
 assert.ok(good.calls.length<firstClient.calls.length);
 // A second partial retry is an alias of the same verified session ticket.
 const alias=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today,resume:first});
 await assert.rejects(readPrivateArchive(mock({changeOwner:true}),{consent:true,today,resume:alias}));
 for(const resume of [first,alias]){
  const original=mock();
  await assert.rejects(readPrivateArchive(original,{consent:true,today,resume}));
  assert.equal(original.calls.length,0);
 }
 await assert.rejects(readPrivateArchive(mock(),{consent:true,today,resume:{}}));
});

test('access denial invalidates a personal restore retry despite stale user data, transport failure does not',async()=>{
 const first=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today});
 const failing=(status,after=false)=>{
  const c=mock();let calls=0;
  c.auth.getUser=async()=>({data:{user:{id:owner}},status:after&&calls++===0?200:status});
  return c;
 };
 await assert.rejects(readPrivateArchive(failing(503),{consent:true,today,resume:first}));
 const partial=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today,resume:first});
 await assert.rejects(readPrivateArchive(failing(403,true),{consent:true,today,resume:partial}));
 for(const resume of [first,partial]){
  const c=mock();await assert.rejects(readPrivateArchive(c,{consent:true,today,resume}));
  assert.equal(c.calls.length,0);
 }
 const second=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today});
 await assert.rejects(readPrivateArchive(failing(401),{consent:true,today,resume:second}));
 await assert.rejects(readPrivateArchive(mock(),{consent:true,today,resume:second}));
});

test('foreign document or module revokes every retry alias, while a fresh verified read remains possible',async()=>{
 for(const patch of [{user_id:'foreign'},{module:'other-module'}]){
  const first=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today});
  const alias=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today,resume:first});
  const c=mock(),originalFrom=c.from;
  c.from=table=>{
   const q=originalFrom(table),limit=q.limit;
   q.limit=async n=>{const r=await limit.call(q,n);return {...r,data:r.data.map(d=>({...d,...patch}))};};
   return q;
  };
  await assert.rejects(readPrivateArchive(c,{consent:true,today,resume:alias}),/소유자 또는 모듈/);
  for(const resume of [first,alias]){
   const fresh=mock();await assert.rejects(readPrivateArchive(fresh,{consent:true,today,resume}));
   assert.equal(fresh.calls.length,0);
  }
  assert.equal((await readPrivateArchive(mock(),{consent:true,today})).items.size,4);
 }
});
test('foreign M2 document aborts the combined archive before other indicators are queried',async()=>{
 const plans=m2ReceiptPlan(),readToday=new Date(Math.max(+today,Date.parse(plans.at(-1).releaseDate+'T12:00:00Z')));
 const c=mock(),originalFrom=c.from;
 c.from=table=>{const q=originalFrom(table);q.limit=async()=>({data:[{user_id:'foreign',module:'research_reference',document_key:plans[0].exact}]});return q;};
 await assert.rejects(readPrivateArchive(c,{consent:true,includeM2:true,today:readToday}),/소유자 또는 모듈/);
 assert.equal(c.calls.filter(a=>a[0]==='select').length,1);
});

test('exact research document HTTP denial revokes private retry aliases even when identity remains valid',async()=>{
 for(const status of [401,403]){
  const first=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today});
  const alias=await readPrivateArchive(mock({badId:'tga'}),{consent:true,today,resume:first});
  const c=mock(),originalFrom=c.from;
  c.from=table=>{
   const q=originalFrom(table),limit=q.limit;
   q.limit=async n=>({...await limit.call(q,n),status:200,error:{status}});
   return q;
  };
  await assert.rejects(readPrivateArchive(c,{consent:true,today,resume:alias}),/접근 거부/);
  assert.equal(c.calls.filter(a=>a[0]==='select').length,1);
  for(const resume of [first,alias]){
   const fresh=mock();await assert.rejects(readPrivateArchive(fresh,{consent:true,today,resume}));
   assert.equal(fresh.calls.length,0);
  }
  assert.equal((await readPrivateArchive(mock(),{consent:true,today})).items.size,4);
 }
});

test('M2 HTTP access denial aborts combined restore without looking up other indicators',async()=>{
 const plans=m2ReceiptPlan(),readToday=new Date(Math.max(+today,Date.parse(plans.at(-1).releaseDate+'T12:00:00Z')));
 const c=mock(),originalFrom=c.from;
 c.from=table=>{const q=originalFrom(table);q.limit=async()=>({status:403,data:[]});return q;};
 await assert.rejects(readPrivateArchive(c,{consent:true,includeM2:true,today:readToday}),/접근 거부/);
 assert.equal(c.calls.filter(a=>a[0]==='select').length,1);
});
