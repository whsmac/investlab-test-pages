const test=require("node:test"),assert=require("node:assert/strict"),s=require("../assets/research-ai-scenario.js");
const calc=x=>s.calculate(JSON.stringify(x));
test("weighted hypothetical loss",()=>{const r=calc(s.sample());assert.equal(r.return_bps,-1450);assert.equal(r.end_index,85.5);assert.equal(r.portfolio_writes,0)});
test("full loss",()=>{const p=s.sample();p.positions.forEach(x=>x.shock_bps=-10000);assert.equal(calc(p).end_index,0)});
test("weights and duplicate symbols",()=>{const p=s.sample();p.positions[0].weight_bps--;assert.throws(()=>calc(p));p.positions[0].weight_bps++;p.positions[1].symbol=p.positions[0].symbol;assert.throws(()=>calc(p))});
test("real account fields rejected",()=>{const p=s.sample();p.account="private";assert.throws(()=>calc(p));delete p.account;p.positions[0].quantity=100;assert.throws(()=>calc(p))});
test("bounds and unknown symbol",()=>{const p=s.sample();p.positions[0].shock_bps=-10001;assert.throws(()=>calc(p));p.positions[0].shock_bps=0;p.positions[0].symbol="PRIVATE";assert.throws(()=>calc(p))});
test("requires explicit hypothetical flag and no automated trade",()=>{const p=s.sample();p.hypothetical=false;assert.throws(()=>calc(p));p.hypothetical=true;p.execute=true;assert.throws(()=>calc(p))});
