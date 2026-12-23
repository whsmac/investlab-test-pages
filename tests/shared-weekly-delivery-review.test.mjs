import test from 'node:test';import assert from 'node:assert/strict';
import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
import {prepareWeeklyReview,readWeeklyReview,weeklyReviewText,reviewWeeklyReservation} from '../src/analysis/shared-weekly-delivery-review.mjs';
const scheduledAt='2024-01-08T00:00:00Z',asOf='2024-01-08T03:00:00Z',opt={asOf,consent:true};
const make=(kind='weekly',at=asOf,end='2024-01-08')=>assembleSharedReport({records:[],kind,end,asOf:at,id:'weekly-a',selectedIds:[],agenda:'합성 연구 검토'},{consent:true});
const input=()=>({report:make(),scheduledAt,reviewedAt:asOf,marketReview:[{ticker:'NDX',status:'insufficient',note:'검증 자료 없음'},{ticker:'SPX',status:'insufficient',note:'출처 미확인'}],scheduledEvents:{format:'INVESTLAB_SCHEDULED_EVENTS_LOCAL_V1',records:[{id:'fixture-a',version:1,title:'합성 경제 일정',category:'economic-release',scheduledDate:'2024-01-10',scheduledAt:null,recordedAt:'2024-01-01T00:00:00Z',status:'scheduled',sourceUrl:'https://example.com/calendar'}]}});
test('preserve report and explicit two-index review, scheduled event snapshot and hash',async()=>{const p=await prepareWeeklyReview(input(),opt);assert.deepEqual(await readWeeklyReview(p,opt),p);assert.equal(p.actualDelivery,false);assert.match(await weeklyReviewText(p,opt),/합성 경제 일정/);assert.match(await weeklyReviewText(p,opt),/나스닥100 \(NDX\) · 급등·급락 자료 부족[\s\S]*S&P500 \(SPX\) · 급등·급락 자료 부족/);await assert.rejects(readWeeklyReview({...p,contentHash:'0'.repeat(64)},opt));await assert.rejects(readWeeklyReview({...p,recipient:'private'},opt));});
test('no nonweekly, stale or incomplete review; no false verified market probability',async()=>{for(const patch of [{report:make('daily')},{report:make('weekly','2024-01-07T23:00:00Z')},{report:make('weekly',asOf,'2024-01-06')},{marketReview:[]},{marketReview:[{ticker:'NDX',status:'reviewed',note:'확률'}]},{reviewedAt:'2024-01-08T04:00:00Z'}])await assert.rejects(prepareWeeklyReview({...input(),...patch},opt));await assert.rejects(prepareWeeklyReview(input(),{...opt,consent:false}));});
test('dry run consent, duplicate, uncertain outcome and exact-content retry',async()=>{const p=await prepareWeeklyReview(input(),opt),args={...opt,userId:'synthetic-A',optedIn:true};const a=await reviewWeeklyReservation(p,args);assert.equal(a.reserve,true);assert.equal(a.sendEmail,false);assert.equal(a.record.contentHash,p.contentHash);assert.equal((await reviewWeeklyReservation(p,{...args,optedIn:false})).reserve,false);assert.equal((await reviewWeeklyReservation(p,{...args,previous:{...a.record,status:'uncertain'}})).reserve,false);const b=await reviewWeeklyReservation(p,{...args,previous:{...a.record,status:'confirmed-not-sent'}});assert.equal(b.record.attempts,2);assert.equal((await reviewWeeklyReservation(p,{...args,previous:{...b.record,status:'confirmed-not-sent'}})).reserve,false);await assert.rejects(reviewWeeklyReservation(p,{...args,previous:{...a.record,contentHash:'wrong'}}));await assert.rejects(reviewWeeklyReservation(p,{...args,asOf:'2024-01-09T04:00:00Z'}));});

test('retry is bound to recipient account, week, report version and original content',async()=>{
 const p=await prepareWeeklyReview(input(),opt),args={...opt,userId:'synthetic-A',optedIn:true};
 const a=await reviewWeeklyReservation(p,args),prior={...a.record,status:'confirmed-not-sent'};
 await assert.rejects(reviewWeeklyReservation(p,{...args,userId:'synthetic-B',previous:prior}));
 await assert.rejects(reviewWeeklyReservation(p,{...args,previous:{...prior,week:'2024-01-01'}}));
 assert.equal((await reviewWeeklyReservation(p,{...args,previous:{...prior,reportVersion:2}})).reserve,false);
 assert.equal((await reviewWeeklyReservation(p,{...args,optedIn:false,previous:prior})).reserve,false);
 assert.equal((await reviewWeeklyReservation(p,{...args,previous:{...prior,status:'sent'}})).reserve,false);
});

test('448 monthly and custom report snapshots cannot enter weekly delivery review or reservation',async()=>{const monthly=make('monthly'),custom=assembleSharedReport({records:[],kind:'custom',start:'2024-01-01',end:'2024-01-08',asOf,id:'custom-a',selectedIds:[]},{consent:true});const prepared=await prepareWeeklyReview(input(),opt);for(const report of [monthly,custom]){assert.equal(report.actualDelivery,false);await assert.rejects(prepareWeeklyReview({...input(),report},opt),/최신 주간 보고서/);const replaced={...prepared,report};await assert.rejects(readWeeklyReview(replaced,opt));await assert.rejects(reviewWeeklyReservation(replaced,{...opt,userId:'synthetic-A',optedIn:true}));}});

import {compareStoredWeeklyReview} from '../src/analysis/shared-weekly-delivery-review.mjs';
test('26-13 exact historical version remains readable without reviving delivery eligibility',async()=>{
 const p=await prepareWeeklyReview(input(),opt),later={...opt,asOf:'2024-04-08T03:00:00Z'};
 const match=await compareStoredWeeklyReview(p,make(),later);
 assert.equal(match.reserve,false);assert.equal(match.sendEmail,false);
 assert.equal(match.actualDelivery,false);assert.equal(match.contentHash,p.contentHash);
 await assert.rejects(reviewWeeklyReservation(p,{...later,userId:'synthetic-A',optedIn:true}));
 for(const report of [{...make(),version:2},{...make(),id:'other'},{...make(),agenda:'다른 원문'},make('daily')])
  await assert.rejects(compareStoredWeeklyReview(p,report,later));
 await assert.rejects(compareStoredWeeklyReview({...p,contentHash:'invalid'},make(),later));
 await assert.rejects(compareStoredWeeklyReview(p,make(),{...later,consent:false}));
 await assert.rejects(compareStoredWeeklyReview(p,make(),{...later,asOf:scheduledAt}));
});
