import test from 'node:test';
import assert from 'node:assert/strict';
import {oppositeObservedCases} from '../src/analysis/phase2-opposite-observed-cases.mjs';
const closes=Array(96).fill(100);
for(const [start,direction] of [[10,1],[35,-1],[65,-1]]){closes[start]=95;for(let j=1;j<=5;j++)closes[start+j]=95+direction*j;for(let j=6;j<=10;j++)closes[start+j]=closes[start+5]+(100-closes[start+5])*(j-5)/5;}
const rows=closes.map((close,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close}));
const move=(i)=>({id:'EVT-NDX-down-'+rows[i].date,ticker:'NDX',kind:'move',direction:'down',from:rows[i-1].date,date:rows[i].date,lastDate:rows[i].date,hits:[{date:rows[i].date,window:1,threshold:3}]});
test('755 all supplied move history finds an actual opposite observed path, not merely a declared hypothesis',()=>{
 const r=oppositeObservedCases(rows,move(65),[],{sessions:5});
 assert.equal(r.scope,'all-supplied-move-history');assert.equal(r.current.direction,'down');assert.equal(r.oppositeDirection,'up');assert.ok(r.oppositeCount>=1);assert.ok(r.oppositeExamples.some(x=>x.event.date===rows[10].date));assert.ok(r.oppositeExamples.every(x=>x.outcome.date<r.cutoff&&x.outcome.direction==='up'));assert.equal(r.sourceVerified,false);assert.equal(r.modelEligible,false);
 const pending=oppositeObservedCases(rows.slice(0,66),move(65),[],{sessions:5});assert.equal(pending.current,null);assert.equal(pending.oppositeCount,null);assert.equal(pending.oppositeExamples.length,0);assert.ok(pending.alternatives.length>0);
});
test('755 exact MA condition, missing followup, overlap and unsupported event type fail closed',()=>{
 const ma=(i,other={})=>({id:'ma-'+i,ticker:'NDX',kind:'daily-ma',period:20,direction:'down',date:rows[i].date,...other});
 const selected=ma(65),r=oppositeObservedCases(rows,selected,[ma(10),ma(35),ma(10,{id:'wrong',period:60}),ma(61),ma(10,{id:'late',confirmationDate:rows[66].date}),ma(20,{id:'wrongindex',ticker:'SPX'})],{sessions:5});
 assert.equal(r.scope,'current-exploration');assert.equal(r.counts.compatible,4);assert.equal(r.counts.observed,2);assert.equal(r.counts.overlap,2);assert.deepEqual(r.oppositeExamples.map(x=>x.event.id),['ma-10']);assert.equal(oppositeObservedCases(rows,{...selected,kind:'compound'},[],{sessions:5}).supported,false);
 const gap=rows.slice();gap[12]={...gap[12],close:null};const g=oppositeObservedCases(gap,selected,[ma(10),ma(35)],{sessions:5});assert.equal(g.counts.unavailable,1);assert.equal(g.oppositeCount,0);
});
