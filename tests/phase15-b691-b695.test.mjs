import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceQueueTargetAction,sourceQueueSummary,preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {prepareDailyRouteCoverage} from '../src/market/phase15-daily-route-coverage.mjs';
import {prepareDailyLanePlan} from '../src/market/phase15-daily-lane-plan.mjs';
import {readPage,readIdentity,IdentityTransportError} from '../src/market/phase15-account-read.mjs';
import {readAccountBundle} from '../src/market/phase15-account-restore.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
const h=JSON.parse(readFileSync('docs/phase15-b690-public-research-history-20261230.json')),at=h.knownAt;
test('public failed-only and split common-source coverage survive daily route and lane artifacts without new requests',()=>{
 const queue=preparePublicSourceQueue({knownAt:at,publicHistory:h});
 const coverage=prepareDailyRouteCoverage({preparedAt:at,publicHistory:h}),lane=prepareDailyLanePlan(coverage);
 const expected=[
  ['cdx_ig','https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data','review-shared-source-for-target'],
  ['algo_buying','https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16','review-public-attempt-failed'],
  ['hbm_price','https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/','review-public-attempt-failed']
 ];
 for(const x of [coverage,lane])assert.deepEqual(x.items.flatMap(r=>r.sourceTasks.filter(t=>t.targetAction).map(t=>[r.id,t.sourceUrl,t.targetAction])),expected);
 assert.ok(lane.items.flatMap(r=>r.sourceTasks).filter(t=>t.targetAction).every(t=>t.action==='reuse-today-public-evidence-first'));
 assert.match(sourceQueueSummary(queue,'algo_buying'),/공개 원문 접근 실패 기록 1개/);
 assert.equal(coverage.uniquePublicSourceTasks,95);
 assert.equal(lane.ledgerDisposition['not-checked'].length,3);
 assert.equal(lane.collectionExecuted,false);assert.equal(lane.stored,false);
});
test('mixed/omitted public reviews and paired response evidence are distinguished without weakening source-wide restrictions',()=>{
 const failed={origin:'public-check',outcome:'access-failed'},ok={origin:'public-check',outcome:'public-reference'};
 const t={publicToday:true,reviewedReferences:[failed]};
 const publicTask={action:'reuse-today-public-evidence-first'};
 assert.equal(sourceQueueTargetAction(publicTask,t),'review-public-attempt-failed');
 assert.equal(sourceQueueTargetAction(publicTask,{...t,reviewedReferences:[failed,ok]}),publicTask.action);
 assert.equal(sourceQueueTargetAction(publicTask,{...t,omittedReferences:1}),publicTask.action);
 const paired={...t,collectorChecks:[{role:'paired-source'}]};
 const audit={action:'review-existing-collector-evidence-first'};
 assert.equal(sourceQueueTargetAction(audit,paired),'review-paired-source-evidence');
 assert.equal(sourceQueueTargetAction(audit,{...paired,collectorChecks:[...paired.collectorChecks,{role:'primary'}]}),audit.action);
 assert.equal(sourceQueueTargetAction({...audit,action:'skip-paid-detail'},paired),'skip-paid-detail');
});
test('HTTP status alone blocks stale success-shaped pages and bounded retry honors status',async()=>{
 let calls=0;
 const r=await readPage(async()=>++calls===1?{data:['stale'],count:1,status:503}:{data:['fresh'],count:1,status:200},()=>true);
 assert.deepEqual(r.data,['fresh']);assert.equal(calls,2);
 for(const status of [401,403,402,404,410,429,503,0]){
  calls=0;const o=await readPage(async()=>{calls++;return {status,data:['stale'],count:1,error:null};},()=>true);
  assert.equal(o.error.status,status);assert.equal(o.data,null);assert.equal(o.count,null);
  assert.equal(calls,[429,503,0].includes(status)?2:1);
 }
 await assert.rejects(readIdentity({auth:{getUser:async()=>({status:503,data:{user:{id:'stale'}}})}},()=>true),IdentityTransportError);
});
test('a bare HTTP denial on a release prefix never restores its stale row and retry reads only that prefix',async()=>{
 const valid={user_id:'a',module:'research_reference',revision:1,document_key:'p15release20261229_z',payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',asOf:'2026-12-28',published:'2026-12-29',url:'https://example.org',series:'fixture',kind:'관측',unit:'pt',value:10}};
 let deny=true,base=0;const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({
  select(){return this},eq(){return this},like(_,p){this.p=p.slice(0,-1);return this},order(){return this},range(){calls.push(this.p);return this.p==='p15release'?{data:[valid],count:1,status:deny?403:200}:{data:[],count:0};}
 })};
 const opts={history:async()=>{base++;return ['fixture'];},extra:(c,current,o)=>readReleases(c,current,{...o,now:Date.parse(at)})};
 const first=await readAccountBundle(client,()=>true,opts);
 assert.equal(first.rows.length,0);assert.deepEqual(first.manualUnavailable,['p15release']);
 const n=calls.length;deny=false;const next=await readAccountBundle(client,()=>true,{...opts,resume:first});
 assert.equal(next.rows.length,1);assert.equal(next.unavailable,undefined);assert.equal(base,1);assert.deepEqual(calls.slice(n),['p15release']);
});
