const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),d=require("../assets/long-risk-dashboard.js");
test("synthetic example is explicitly labeled",()=>{const s=d.parse(JSON.stringify(d.sample()));assert.equal(s.mode,"synthetic_example");assert.equal(s.unknown,13)});
test("unknown not outside tail",()=>{const s=d.sample();s.candidate=0;s.outside_tail=0;s.unknown=21;s.repeat_confirmed=0;s.candidate_domains=0;s.worsening_domains=0;assert.equal(d.parse(JSON.stringify(s)).unknown,21)});
test("unsafe flags and extra values blocked",()=>{const s=d.sample();s.actual_alerts_enabled=true;assert.throws(()=>d.parse(JSON.stringify(s)));s.actual_alerts_enabled=false;s.signals={};assert.throws(()=>d.parse(JSON.stringify(s)))});
test("inconsistent counts blocked",()=>{const s=d.sample();s.unknown++;assert.throws(()=>d.parse(JSON.stringify(s)));s.unknown--;s.schedule_ready=1;assert.throws(()=>d.parse(JSON.stringify(s)))});
test("duplicate keys blocked",()=>assert.throws(()=>d.parse('{"format":"x","format":"y"}')));
test("actual generated aggregate contract",()=>{const r=d.parse(fs.readFileSync(process.env.RISK_SUMMARY,"utf8"));assert.equal(r.mode,"historical_research");assert.equal(r.archive_checks,2);assert.equal(r.tracked,21);assert.equal(r.schedule_ready,0)});
