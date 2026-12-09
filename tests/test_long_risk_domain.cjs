const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),d=require("../assets/long-risk-domain.js");
const actual=()=>JSON.parse(fs.readFileSync(process.env.RISK_DOMAIN_SUMMARY,"utf8"));
test("actual pinned aggregate and domain totals",()=>{const r=d.parse(JSON.stringify(actual()));assert.equal(r.domains.length,10);assert.equal(r.daily.length,1);assert.equal(r.daily[0].checks,2);assert.equal(r.previous_recorded_day,null);assert.equal(r.summary.unknown,13)});
test("reject extra raw fields",()=>{const r=actual();r.domains[0].value=1;assert.throws(()=>d.parse(JSON.stringify(r)))});
test("reject altered counts",()=>{const r=actual();r.domains[0].unknown++;assert.throws(()=>d.parse(JSON.stringify(r)))});
test("reject fake prior day",()=>{const r=actual();r.previous_recorded_day="2026-12-01";assert.throws(()=>d.parse(JSON.stringify(r)))});
test("reject duplicate domain and invalid day",()=>{const r=actual();r.domains[1]=r.domains[0];assert.throws(()=>d.parse(JSON.stringify(r)));const x=actual();x.daily[0].day_kst="2026-02-30";assert.throws(()=>d.parse(JSON.stringify(x)))});
test("guard unsafe summary",()=>{const r=actual();r.summary.actual_alerts_enabled=true;assert.throws(()=>d.parse(JSON.stringify(r)))});
