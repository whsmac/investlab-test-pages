import test from 'node:test';
import assert from 'node:assert/strict';
import {FARSIDE_B174 as a,FARSIDE_B174_BLANK_DATES as d,farsideB174Disposition,b147FarsideWindowFlags} from '../src/market/phase15-btc-farside-audit.mjs';
import {BTC_ETF_HISTORY_RECEIPT as receipt} from '../src/market/phase15-btc-etf-local-history.mjs';
test('B174 fixed receipt aggregate arithmetic and disposition never assert same tracker or extend to new edition',()=>{
 assert.equal(a.coinBossSha,receipt.sha);assert.equal(a.coinBossRows,receipt.count);
 assert.equal(a.commonDateRows,a.matchedDisplayedTotals+a.differentDisplayedTotals);
 assert.equal(a.commonDateRows,a.nonblankRows+a.allBlankCommonRows);
 assert.equal(a.matchedDisplayedTotals,a.matchedNonblank+a.allBlankCommonRows);
 assert.equal(a.commonDateRows-a.matchedAtOneDecimal,a.differentAfterRounding);
 assert.equal(a.farsideDateRows,a.commonDateRows+1);
 assert.equal(d.length,new Set(d).size);assert.equal(d.length,a.allBlankCommonRows);
 assert.equal(Number((a.sumCoinBoss-a.sumFarsideDisplayedDaily).toFixed(3)),a.coinBossMinusFarsideDaily);
 assert.equal(a.sameTracker,false);assert.equal(a.fullSeriesEqual,false);assert.equal(a.exactOnlineConnected,false);
 for(const date of d)assert.equal(farsideB174Disposition(date),'source-unconfirmed');
 assert.equal(farsideB174Disposition(a.latestAllBlankNotInCoinBoss),'not-flagged');
 assert.equal(farsideB174Disposition(a.differentFirst),'different-provider-total');
 assert.deepEqual(b147FarsideWindowFlags(d.map(date=>({date})),false),{sourceHeld:[],differentProvider:[]});
});
