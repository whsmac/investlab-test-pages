const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const core=require("../assets/research-ai-core.js");require("../assets/research-ai-data.js");
const db=globalThis.INVESTLAB_RESEARCH_DATA;
function sample(){const x=structuredClone(db.sample);x.format=core.V2;x.claims[0].numeric.period_start="2026-01-01";return x}
const p=x=>core.preview(JSON.stringify(x),db.facts);
test("generated public facts and sample unchanged",()=>{assert.deepEqual(db.facts,JSON.parse(fs.readFileSync("docs/long-risk-ai-cash-comparison-20261208.json")));assert.deepEqual(db.sample,JSON.parse(fs.readFileSync("docs/long-risk-ai-exchange-example.json")))});
test("V2 exact periods and reviewed value",()=>{assert.deepEqual(p(sample()).map(x=>x.status),["numeric_match","needs_review"])});
test("V1 missing start not match",()=>assert.equal(p(db.sample)[0].status,"legacy_period_unconfirmed"));
test("quarter mismatch",()=>{const x=sample();x.claims[0].numeric.period_start="2026-07-01";assert.equal(p(x)[0].status,"needs_review")});
test("numeric mismatch",()=>{const x=sample();x.claims[0].numeric.value++;assert.equal(p(x)[0].status,"numeric_mismatch")});
test("wrong scope and URL",()=>{const x=sample();x.claims[0].numeric.scope="cash_ppe_including_internal_software";assert.equal(p(x)[0].status,"needs_review");x.claims[0].numeric.scope="cash_ppe";x.claims[0].source_urls=["https://example.org"];assert.equal(p(x)[0].status,"needs_review")});
test("duplicate keys nested",()=>assert.throws(()=>core.strictParse('{"x":{"a":1,"\\u0061":2}}')));
test("invalid JSON and size/depth",()=>{for(const x of ["[1,]","01","1e999","x".repeat(65537),"[".repeat(20)+"0"+"]".repeat(20)])assert.throws(()=>core.strictParse(x))});
test("unsafe URL and injected fields",()=>{const x=sample();x.claims[0].source_urls=["javascript:alert(1)"];assert.throws(()=>p(x));x.claims[0].source_urls=[];x.portfolio={};assert.throws(()=>p(x))});
test("invalid and future date",()=>{const x=sample();for(const d of ["2026-02-30","2027-01-01"]){x.claims[0].numeric.period_end=d;assert.throws(()=>p(x))}});
test("untrusted claim plain text",()=>{const x=sample();x.claims[0].claim="<img src=x onerror=alert(1)>";assert.equal(p(x)[0].claim,x.claims[0].claim)});
test("selected export excludes raw fields and cannot approve risk",()=>{const r=core.notes(p(sample()),["example-1"]);assert.equal(r.claims.length,1);assert.equal(r.claims[0].claim,undefined);assert.equal(r.claims[0].source_urls,undefined);assert.equal(r.claims[0].numeric,undefined);assert.equal(r.claims[0].eligible_for_risk_signal,false);assert.equal(r.narrative_verified,false)});
test("opt-in raw export and selection guard",()=>{const r=p(sample());assert.equal(core.notes(r,["example-2"],true).claims[0].claim,r[1].claim);assert.throws(()=>core.notes(r,[]));assert.throws(()=>core.notes(r,["unknown"]))});

test("default export replaces original IDs and omits unknown issuer",()=>{const x=sample();x.claims[1].id="PRIVATE_1234";x.claims[1].issuer="PRIVATE123";const n=core.notes(p(x),["PRIVATE_1234"]);assert.equal(n.claims[0].id,"note-1");assert.equal(n.claims[0].issuer,null);assert.ok(!JSON.stringify(n).includes("PRIVATE"));const raw=core.notes(p(x),["PRIVATE_1234"],true);assert.equal(raw.claims[0].original_id,"PRIVATE_1234")});
