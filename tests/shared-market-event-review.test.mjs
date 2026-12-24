import test from 'node:test';import assert from 'node:assert/strict';
import {recentMarketEventReview} from '../src/analysis/shared-market-event-review.mjs';
const make=(ticker='NDX',mode='weekly')=>({format:'INVESTLAB_EVENT_ANCHORS_V1',ticker,mode,source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:mode==='weekly'?[{id:'MA-2024-01-05',observation_date:'2024-01-05',context_cutoff_date:'2024-01-09',kind:'weekly_below'},{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]:[{id:'DD-2024-01-10',observation_date:'2024-01-10',context_cutoff_date:'2024-01-10',kind:'decline'}]});
const opt={asOf:'2024-01-16T00:00:00Z',consent:true};
test('confirmation period, older observation and distinct ticker, no actual notices',()=>{const r=recentMarketEventReview([make(),make('SPX','decline')],opt);assert.equal(r.start,'2024-01-09');assert.equal(r.end,'2024-01-15');assert.equal(r.total,3);assert.equal(r.rows[0].confirmationDate,'2024-01-15');assert.equal(r.rows.at(-1).observationDate,'2024-01-05');assert.equal(r.rows[1].ticker,'SPX');assert.equal(r.popupEligible,false);assert.deepEqual(r.notices,[]);assert.equal(r.scheduledEventsConnected,false);});
test('same day compilation, duplicate source, consent and invalid period rejected',()=>{for(const p of [[make(),make()],[{...make(),data_as_of:'2024-01-16'}]])assert.throws(()=>recentMarketEventReview(p,opt));assert.throws(()=>recentMarketEventReview([make()],{...opt,days:3}));assert.throws(()=>recentMarketEventReview([make()],{...opt,consent:false}));});
test('omitted candidates counted and empty review not proof of coverage',()=>{const r=recentMarketEventReview([make()],{...opt,limit:1});assert.equal(r.total,2);assert.equal(r.omittedCount,1);assert.equal(r.coverageVerified,false);const empty=recentMarketEventReview([make()],{...opt,asOf:'2024-02-01T00:00:00Z'});assert.equal(empty.total,0);assert.equal(empty.coverageVerified,false);});

test('common recent event review uses same duplicate/version guard with stricter cutoff',()=>{assert.throws(()=>recentMarketEventReview([make(),make()],opt),/동일 이벤트 파일 중복/);assert.throws(()=>recentMarketEventReview([make(),{...make(),events:make().events.slice(0,1)}],opt),/서로 다른 자료 버전/);assert.throws(()=>recentMarketEventReview([{...make(),data_as_of:'2024-01-16'}],opt),/기준일 이후/);});
test('25-50 confirmation order and cutoff are preserved on every displayed page',()=>{
 const packets=[make(),make('SPX','decline')];
 const full=recentMarketEventReview(packets,opt);
 const pages=[0,1,2].map(offset=>recentMarketEventReview(packets,{...opt,offset,limit:1}));
 assert.deepEqual(pages.flatMap(x=>x.rows),full.rows);
 assert.ok(pages.every(x=>x.total===3&&x.omittedCount===2&&x.asOf===opt.asOf));
 assert.equal(recentMarketEventReview(packets,{...opt,offset:3}).omittedCount,3);
 for(const offset of [-1,0.5,'2'])assert.throws(()=>recentMarketEventReview(packets,{...opt,offset}));
});
