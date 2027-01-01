import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareReplayCloses} from '../scripts/phase25-tracker-audit.mjs';

test('a same-day WTI quote is not a confirmed revision, and repeats count only once',()=>{
 const previousDate='2025-01-06',date='2025-01-07';
 const inputs={wti:{date,previousDate,pair:{previous:75,current:76}}};
 const bundle={periods:{},currentBindings:{NDX:{inputs},SPX:{inputs}}};
 const file='market-trends-public-review';
 const edition=day=>new Map([[file,{source:'Yahoo Finance',generated_on:day,observations:[
  {ticker:'CL=F',trading_date:previousDate,close_price:75},
  {ticker:'CL=F',trading_date:date,close_price:76}
 ]}]]);
 const current=edition('2025-01-08'),saved=edition(date);
 const rows=saved.get(file).observations;
 const check=()=>compareReplayCloses(bundle,current,saved);
 rows[1].close_price=79;
 assert.deepEqual(check().map(p=>p.status),['일치','선물 종가 확정 전']);
 assert.deepEqual(check()[1].uses,{'NDX 현재 입력':1,'SPX 현재 입력':1});
 rows[0].close_price=74;
 assert.equal(check()[0].status,'보고값 차이');
 rows[0].estimated=true;
 assert.equal(check()[0].olderValue,null);
 rows.shift();
 assert.equal(check()[0].status,'보관본에 없음');
 rows.push({...rows[0]});
 assert.throws(check,/중복 관측일/);
 rows.pop();
 inputs.wti.pair.current=79;
 assert.throws(check,/현 판본 관측값 불일치/);
});
