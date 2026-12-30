import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {intakeRoutePlan} from '../src/market/phase15-intake-route-plan.mjs';
import {intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {parseReviewFile} from '../src/phase25/route-checks.mjs';

const completedAt='2026-12-29T17:00:00.000Z',end='2026-12-29';
for(const [feed,id] of [['comp','nasdaq'],['sox','sox']])test('B648 comparison only · '+feed,()=>{
 const row={feed:'giw'+feed,role:'comparison',stored:false,scope:'indicator',status:'peer-differences',kind:'보고',
  httpStatus:null,sourceUrl:dailyUrl('giw'+feed,end),peerSourceUrl:dailyUrl(feed,end,'2026-12-28'),
  retrievedAt:completedAt,peerRetrievedAt:completedAt,observation:null,publishedOn:null,sourceThrough:end,
  overlapCount:2,differenceCount:1,reason:'published-precision-two-decimals'};
 const raw={format:'P15_TRACKER_INTAKE_AUDIT_1',stored:false,formalOutcome:null,completedAt,
  items:intakeRoutePlan().map(r=>({id:r.id,stored:false,formalOutcome:null,checks:r.id===id?[row]:[]}))};
 const read=()=>parseReviewFile(raw,Date.parse(completedAt));
 const data=read();
 assert.equal(data.items.get(id)[0].observation,null);
 assert.match(intakeAuditSummary({view:()=>({data})},id),/공통 비교 마지막 날짜 2026-12-29.*비교 2건 · 불일치 1건/);
 for(const change of [{observation:end},{differenceCount:3},{status:'peer-agree'},{sourceUrl:dailyUrl(feed==='comp'?'giwsox':'giwcomp',end)}]){
  const saved={...row};
  Object.assign(row,change);assert.throws(read);Object.assign(row,saved);
 }
 Object.assign(row,{status:'peer-no-overlap',sourceThrough:null,overlapCount:0,differenceCount:0,sourceUrl:null,retrievedAt:null});
 assert.equal(read().items.get(id)[0].sourceThrough,null);
});

import {sourceReview} from '../src/phase25/route-checks.mjs';
import notes from '../src/phase25/reviewed-b638.mjs';
import {currentPublicReferenceIds,reviewFollowup} from '../src/market/phase15-review-followup.mjs';
test('B638 joins 30 distinct references once and preserves the prior issue',()=>{
 const before=sourceReview(null,new Date(Date.parse(notes.completedAt)-1).toISOString());
 assert.equal(before.total,82);
 const after=sourceReview(null,notes.completedAt);
 assert.deepEqual([after.total,after.published,after.dated],[112,74,44]);
 assert.equal(sourceReview(notes,notes.completedAt).total,112);
 const context={todayIds:currentPublicReferenceIds({references:[{id:'sox',publicDays:['2026-12-30']}]},'2026-12-30')};
 assert.equal(reviewFollowup('sox',[],null,context),'review-public-reference');
 assert.equal(reviewFollowup('sox',[{}],null,context),'review-existing-audit');
});
test('HTTP failure reuse and reported gaps are diagnostics only',()=>{
 const row={feed:'comp',stored:false,scope:'indicator',status:'retry',kind:'보고',httpStatus:403,
  httpObservedAt:completedAt,reusedHttpFailure:true,reviewIssues:[['gaps',2]],sourceUrl:null,
  retrievedAt:null,observation:null,publishedOn:null,sourceThrough:null};
 const raw={format:'P15_TRACKER_INTAKE_AUDIT_1',stored:false,formalOutcome:null,completedAt,
  items:intakeRoutePlan().map(r=>({id:r.id,stored:false,formalOutcome:null,checks:r.id==='nasdaq'?[row]:[]}))};
 const read=()=>parseReviewFile(raw,Date.parse(completedAt));
 const data=read();
 assert.match(intakeAuditSummary({view:()=>({data})},'nasdaq'),/직전 HTTP 결과 재사용.*누락 구간 2건/);
 row.reviewIssues.push(['gaps',1]);assert.throws(read);row.reviewIssues.pop();
 row.httpStatus=null;assert.throws(read);
});

import {sourceCheckText} from '../src/phase25/route-checks.mjs';
import {attachSourceQueueAudit} from '../src/market/phase15-public-source-queue.mjs';
test('counterpart receipt never inherits HTTP failure, quote or unrelated indicator',()=>{
 const sourceUrl='https://irates.today/credit.html',peerSourceUrl='https://irates.today/cds_series.json';
 const base={tasks:[sourceUrl,peerSourceUrl].map(url=>({sourceUrl:url,targets:[{id:'cdx_ig'},{id:'cdx_hy'}]}))};
 const row={feed:'cdx_ig',status:'retry',sourceUrl,httpStatus:403,peerSourceUrl,peerRetrievedAt:completedAt,observation:end};
 const data={items:new Map([['cdx_ig',[row,{...row,peerRetrievedAt:null}]]]),sectionChecks:new Map(),itemOmitted:new Map(),sectionOmitted:new Map(),completedAt};
 const [,paired]=attachSourceQueueAudit(base,data).tasks;
 const [ig,hy]=paired.targets;
 assert.equal(hy.collectorChecks.length,0);
 assert.equal(ig.collectorChecks.length,1);
 const text=sourceCheckText(ig.collectorChecks[0]);
 assert.match(text,/관측값 제외/);
 assert.doesNotMatch(text,/403|관측 2026/);
 assert.match(sourceCheckText({...row,overlapCount:0,differenceCount:0}),/공통 건수 0 · 불일치 0/);
});

import {FED_PE_REPORT_URL} from '../src/market/phase15-account-fsr.mjs';
test('only the exact FSR edition supplies document evidence for the figure, never a quote',()=>{
 const url=FED_PE_REPORT_URL.split('#')[0];
 const rows=[url,url.replace('november','may'),url.replace('accessibility-tables','overview')].map(sourceUrl=>
  ({sourceUrl,feed:'fsr',status:'retry',httpStatus:403,publishedOn:'2026-11-13',observation:null}));
 const base={tasks:[{sourceUrl:FED_PE_REPORT_URL,targets:[{id:'sp500_forward_pe'}]}]};
 const data={items:new Map([['sp500_forward_pe',rows]]),sectionChecks:new Map(),itemOmitted:new Map(),sectionOmitted:new Map(),completedAt};
 const [task]=attachSourceQueueAudit(base,data).tasks;
 const checks=task.targets[0].collectorChecks;
 assert.equal(checks.length,1);
 assert.equal(checks[0].collectorSourceUrl,url);
 assert.equal(checks[0].observation,null);
 assert.equal(task.action,'review-access-failure-no-bypass');
 assert.match(sourceCheckText(checks[0]),/HTTP 403.*확인 문서.*발표 2026-11-13/);
});
