import test from 'node:test';import assert from 'node:assert/strict';
import {historicalPortfolioScenario as scenario} from '../src/analysis/historical-portfolio-scenario.mjs';
const a={complete:true,mode:'KRW',total:1000,rows:[{kind:'security',ticker:'AAA',amount:400},{kind:'security',ticker:'BBB',amount:400},{kind:'cash',amount:200}]};
const row=(date,close,f=1)=>({date,close,as_traded_close:close*f,split_factor:f});
const dates=['2025-01-02','2025-01-03','2025-01-06'],market=new Map([['NDX',dates.map((d,i)=>row(d,[100,120,90][i]))],['AAA',dates.map((d,i)=>row(d,[100,120,60][i],i<2?2:1))],['BBB',dates.map((d,i)=>row(d,[100,120,60][i]))]]);
const opts={start:dates[0],end:dates[2],today:'2025-01-07'};
test('fixed current weights, split-adjusted prices, cash, drawdown from peak',()=>{
 const r=scenario(a,market,opts);assert.equal(r.status,'READY');assert.equal(r.after,680);assert.equal(r.path[1].total,1160);assert.ok(Math.abs(r.mdd-100*(680/1160-1))<1e-9);assert.equal(r.drawdownFrom,dates[1]);assert.equal(r.drawdownTo,dates[2]);assert.equal(r.concentration.equityHhi,.5);assert.equal(r.concentration.cashWeight,20);assert.equal(r.correlations.length,0);
});
test('missing, unverified, incomplete and out of range fail closed',()=>{
 const bad=new Map(market);bad.set('AAA',[market.get('AAA')[0],market.get('AAA')[2]]);assert.deepEqual(scenario(a,bad,opts).missing,['AAA']);
 bad.set('AAA',market.get('AAA').map(({date,close})=>({date,close})));assert.equal(scenario(a,bad,opts).status,'MISSING_OR_UNCHECKED_PRICE');
 assert.equal(scenario({...a,complete:false},market,opts).status,'UNAVAILABLE');assert.equal(scenario(a,market,{...opts,start:'2024-01-01'}).status,'PERIOD_UNAVAILABLE');
});
test('aligned daily returns, Pearson correlation and recent session count',()=>{
 const m=new Map(),ds=[];let d=new Date('2025-01-01T00:00:00Z');
 for(let i=0;i<70;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);ds.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+1);}
 for(const k of ['NDX','AAA','BBB'])m.set(k,ds.map((d,i)=>row(d,(k==='BBB'?2:1)*100*Math.exp(.003*i+.04*Math.sin(i/3)))));
 const r=scenario(a,m,{sessions:60,today:ds.at(-1)});assert.equal(r.returnSessions,60);assert.ok(Math.abs(r.correlations[0].values[1]-1)<1e-12);assert.equal(r.end,ds.at(-2));assert.equal(r.path.length,61);
});
