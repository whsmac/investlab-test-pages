import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedAssumptions} from '../src/phase25/shared-assumptions.mjs';
import {sharedOutcomes} from '../src/phase25/shared-outcomes.mjs';
import {publicPair,heldScenario} from '../src/phase25/held-scenario.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const date='2026-12-28',model='fixture';
const rows=trackerDefinitions.slice(0,6).map(r=>({...r,usage:'공개 수치 미사용'}));
const used=trackerDefinitions.slice(6).map(({id})=>({id,date,source:'fixture',estimated:false}));
const events={sessions:[],other:[]};
const pair=(symbol,value)=>publicPair(symbol,date,100,{model,coverage:{used,events},estimates:Array.from({length:10},()=>({close:value}))});
test('common direction combinations agree with independent exhaustive replay of each paired path',()=>{
 for(const [x,y] of [[110,109],[90,91],[100,100],[110,89]]){
  const a=pair('NDX',x),b=pair('SPX',y);
  const h=sharedAssumptions([a,b]).studies[0].horizons[0];
  const values=Array.from({length:64},(_,mask)=>{
   const choices=new Map(rows.map((r,i)=>[r.id,mask&(1<<i)?1:-1]));
   const price=v=>heldScenario(rows,choices,{base:100,adjusted:[v]}).path[0];
   return price(x)-price(y);
  });
  assert.ok(Math.abs(h.low-Math.min(...values))<1e-9&&Math.abs(h.high-Math.max(...values))<1e-9);
  assert.equal(h.ndx,values.filter(v=>v>1e-9).length);
  assert.equal(h.spx,values.filter(v=>v< -1e-9).length);
  assert.equal(h.tie+h.ndx+h.spx,64);
  b.unresolved[0].size++;
  assert.equal(sharedAssumptions([a,b]),null);
 }
});
test('paired outcomes never use pre-issue closes, missing dates or duplicate issues',()=>{
 const issues=['NDX','SPX'].map((symbol,i)=>({symbol,date,model,inputSchema:1,events,inputs:used.map(v=>v.id),evidence:used,
  created:'2026-12-28T22:00:00.000Z',values:[100,...Array(10).fill(i?101:102)]}));
 const prices=new Map(issues.map((r,i)=>[r.symbol,[{date,close:100},{date:'2026-12-29',close:i?101:103}]]));
 const read=()=>sharedOutcomes(issues,prices,model,date);
 assert.equal(read().checked[0].state,'상단 초과');
 issues[0].created='2026-12-29T18:00:00.000Z';
 assert.equal(read().checked.length,0);
 issues[0].created=issues[1].created;
 prices.get('NDX')[1].date='2026-12-30';
 assert.equal(read().checked.length,0);
 issues.push(issues[0]);
 assert.equal(read(),null);
});
