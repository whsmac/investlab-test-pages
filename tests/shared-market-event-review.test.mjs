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

import {compareScheduledDates,SCHEDULED_EVENTS_FORMAT} from '../src/analysis/shared-scheduled-event-review.mjs';
test('25-50 schedule comparison cannot silently treat a partial market page as the full period',()=>{
 const market=recentMarketEventReview([make()],{...opt,limit:1});
 const packet={format:SCHEDULED_EVENTS_FORMAT,records:[]};
 assert.throws(()=>compareScheduledDates(packet,market,opt),/전체 시장 후보/);
});

import {marketEventSnapshot,marketEventPage} from '../src/analysis/shared-market-event-review.mjs';
test('25-50 full-period comparison reaches past 100, with prior cancellation separate and both tickers counted once',()=>{
 const day=i=>new Date(Date.parse('2024-01-15')-i*86400000).toISOString().slice(0,10);
 const packets=['NDX','SPX'].map(ticker=>({...make(ticker,'decline'),events:Array.from({length:55},(_,i)=>{
  const date=day(54-i);
  return {id:'DD-'+date,kind:'decline',observation_date:date,context_cutoff_date:date};
 })}));
 const market=marketEventSnapshot(packets,{...opt,days:90});
 const date=day(54);
 const first={id:'old',title:'합성 일정',category:'monetary-policy',version:1,scheduledDate:date,scheduledAt:date+'T12:00:00Z',recordedAt:date+'T11:00:00Z',sourceUrl:'https://example.com/calendar',status:'scheduled'};
 const prior={...first,id:'cancel'};
 const packet={format:SCHEDULED_EVENTS_FORMAT,records:[first,prior,{...prior,version:2,status:'cancelled',recordedAt:date+'T13:00:00Z'}]};
 assert.equal(market.total,110);
 assert.throws(()=>marketEventSnapshot(packets,{...opt,consent:false}));
 const result=compareScheduledDates(packet,market,opt);
 assert.equal(result.disposition.matched,1);
 assert.equal(result.disposition.cancelled,1);
 assert.equal(result.disposition.unmatched,0);
 assert.equal(result.counts.both,2);
 assert.equal(result.priorMatches.length,2);
 assert.equal(result.events.filter(x=>x.state==='both').length,2);
 assert.equal(result.actualAlertsEnabled,false);
 for(const offset of [0,30,60,90]){
  const page=marketEventPage(market,{offset});
  assert.deepEqual(page.rows,market.rows.slice(offset,offset+30));
  assert.throws(()=>compareScheduledDates(packet,page,opt),/전체 시장 후보/);
 }
 assert.deepEqual(compareScheduledDates(packet,market,opt),result);
});
