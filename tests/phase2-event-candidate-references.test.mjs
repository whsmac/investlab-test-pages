import test from 'node:test';import assert from 'node:assert/strict';
import {createCandidateReferences,readCandidateReferences,compareCandidateReferences,candidateReferencesThrough,matchCandidateReferenceHistory,CANDIDATE_REFERENCES_FORMAT} from '../src/analysis/phase2-event-candidate-references.mjs';
import {discoverMAStructure} from '../src/analysis/phase2-ma-structure-events.mjs';
const rows=[...Array(20).fill(100),110,120,125,130,135,130,90,85,80,75,70].map((close,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),close}));
const ticker='NDX',through=rows.at(-1).date;
const candidates=discoverMAStructure(rows,{ticker,from:rows[0].date,to:through,periods:[5,10],pairs:[[5,10]],gapThresholds:{5:[3]},slopeSessions:2,slopeFlatPct:0,sequenceSessions:5,failureSessions:5}).events;
const context={ticker,through,profile:'private declared profile',rows,candidates};
test('exchange preserves real generated family identity, exports metadata only and compares exact local input',async()=>{
 const p=await createCandidateReferences([context]),r=await readCandidateReferences(p),serialized=JSON.stringify(p);
 assert.equal(p.format,CANDIDATE_REFERENCES_FORMAT);assert.equal(r.records[0].events.length,candidates.length);assert.ok(r.records[0].events.some(e=>e.id.includes('/')));
 assert.equal(serialized.includes('"close"'),false);assert.equal(serialized.includes(context.profile),false);assert.equal(serialized.includes('"follow"'),false);
 assert.equal(r.sourceVerified,false);assert.equal(r.packetAuthenticated,false);assert.equal(r.permanentRegistry,false);assert.equal(r.modelEligible,false);
 assert.equal((await compareCandidateReferences(p,[context])).records[0].status,'exact-local-match');
 assert.equal((await compareCandidateReferences(p,[{...context,profile:'other'}])).records[0].status,'profile-mismatch');
 assert.equal((await compareCandidateReferences(p,[{...context,rows:rows.map((x,i)=>i?x:{...x,close:99})}])).records[0].status,'prefix-mismatch');
 assert.equal((await compareCandidateReferences(p,[{...context,candidates:candidates.slice(1)}])).records[0].status,'candidate-mismatch');
 assert.deepEqual(await createCandidateReferences([{...context,candidates:candidates.slice().reverse()}]),p);
});
test('retrospective cutoff withholds entire later record, never dates or members derived using later inputs',async()=>{
 const p=await createCandidateReferences([context]);const earlier=await candidateReferencesThrough(p,rows.at(-2).date);assert.deepEqual(earlier.records,[]);assert.deepEqual(earlier.withheld,[{ticker,through}]);assert.equal((await candidateReferencesThrough(p,through)).records.length,1);
 await assert.rejects(()=>candidateReferencesThrough(p,'1999-12-31'));
});
test('tampering, mismatched slash kind, unobserved event, unknown kinds and foreign data blocked',async()=>{
 const p=await createCandidateReferences([context]);
 for(const change of [x=>x.records[0].events[0].direction='flat',x=>x.records[0].prefixDigest='0'.repeat(64),x=>x.records[0].events[0].close=100,x=>x.records[0].events.push(x.records[0].events[0]),x=>x.records[0].events.find(e=>e.id.includes('/')).kind='other',x=>x.records[0].recordDigest='0'.repeat(64)]){
  const q=structuredClone(p);change(q);if(JSON.stringify(q)!==JSON.stringify(p))await assert.rejects(()=>readCandidateReferences(q));
 }
 for(const c of [{...candidates[0],ticker:'SPX'},{...candidates[0],kind:'manual-event'},{...candidates[0],id:'manual-missing',date:rows[3].date}]){const input={...context,candidates:[c]};if(c.id==='manual-missing')input.rows=rows.map(r=>r.date===c.date?{...r,close:null}:r);await assert.rejects(()=>createCandidateReferences([input]));}
});

test('independent indices remain separately scoped; exact cutoff mismatch is not a match',async()=>{
 const spx={...context,ticker:'SPX',through:rows.at(-2).date,rows:rows.slice(0,-1),candidates:[]};
 const packet=await createCandidateReferences([context,spx]);const cutoff=await candidateReferencesThrough(packet,spx.through);
 assert.deepEqual(cutoff.records.map(r=>r.ticker),['SPX']);assert.deepEqual(cutoff.withheld,[{ticker:'NDX',through}]);
 assert.equal((await compareCandidateReferences(packet,[context])).records.find(r=>r.ticker==='SPX').status,'index-unavailable');
 const shorter={...context,through:rows.at(-2).date,rows:rows.slice(0,-1),candidates:candidates.filter(e=>e.date<=rows.at(-2).date)};
 assert.equal((await compareCandidateReferences(packet,[shorter,spx])).records[0].status,'cutoff-mismatch');
});

test('cross-chart history must reproduce the full reference prefix and cannot verify candidate discovery profile',async()=>{
 const packet=await createCandidateReferences([context]),later='2020-02-01';
 const exact=await matchCandidateReferenceHistory(packet,{ticker,rows:[{date:'1999-12-31',close:77},...rows,{date:later,close:123}],cutoff:later});
 assert.equal(exact.status,'observed-prefix-match');assert.equal(exact.events.length,candidates.length);assert.equal(exact.profileRecomputed,false);assert.equal(exact.sourceVerified,false);assert.ok(exact.events.every(e=>e.recordThrough===through&&e.declaredCandidate));
 for(const [status,input] of [['record-after-cutoff',{ticker,rows,cutoff:rows[10].date}],['index-unavailable',{ticker:'SPX',rows,cutoff:through}],['prefix-mismatch',{ticker,rows:rows.slice(1),cutoff:through}],['prefix-mismatch',{ticker,rows:rows.map((x,i)=>i?x:{...x,close:99}),cutoff:through}],['prefix-unavailable',{ticker,rows:rows.slice(0,-1),cutoff:through}]]){const a=await matchCandidateReferenceHistory(packet,input);assert.equal(a.status,status);assert.deepEqual(a.events,[]);}
});
