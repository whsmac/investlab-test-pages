import test from 'node:test';import assert from 'node:assert/strict';
import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
import {weeklyScreenText,prepareWeeklyReview,weeklyReviewText} from '../src/analysis/shared-weekly-delivery-review.mjs';
const now='2026-12-21T03:00:00Z',report=assembleSharedReport({records:[],kind:'weekly',end:'2026-12-21',asOf:now,id:'fixture-weekly',selectedIds:[],agenda:'합성 검토'},{consent:true});
test('on-demand screen uses exact validated weekly content without email/schedule; stale clearly labeled',()=>{
 const s=weeklyScreenText(report,{asOf:now,consent:true,requested:true});assert.match(s.text,/화면만 표시/);assert.match(s.text,/실제 이메일 미발송/);assert.equal(s.sendEmail,false);assert.equal(s.reserve,false);assert.equal(s.actualDelivery,false);
 const old=weeklyScreenText(report,{asOf:'2026-12-28T03:00:00Z',consent:true,requested:true});assert.match(old.text,/최신 자료 아님/);assert.equal(old.stale,true);
 assert.throws(()=>weeklyScreenText(report,{asOf:now,consent:true}));assert.throws(()=>weeklyScreenText(report,{asOf:now,requested:true}));
 assert.throws(()=>weeklyScreenText({...report,agenda:'changed',modelEligible:true},{asOf:now,consent:true,requested:true}));
});
test('legacy email preparation packet and no-send flag unchanged',async()=>{
 const p=await prepareWeeklyReview({report,scheduledAt:'2026-12-21T00:00:00Z',reviewedAt:now,marketReview:[{ticker:'NDX',status:'insufficient',note:'fixture'},{ticker:'SPX',status:'insufficient',note:'fixture'}]},{asOf:now,consent:true});
 assert.equal(p.actualDelivery,false);assert.match(await weeklyReviewText(p,{asOf:now,consent:true}),/실제 이메일 미발송/);
});
