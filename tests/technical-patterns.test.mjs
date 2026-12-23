import test from 'node:test';import assert from 'node:assert/strict';import {buildTechnicalFeatures,compareTechnicalPatterns,partialPatternMatches,fixedPatternDistances} from '../src/analysis/technical-patterns.mjs';
const rows=[];let p=100,d=new Date('2015-01-01T00:00:00Z');for(let i=0;i<1800;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:p,volume:1000+100*(i%10)});d.setUTCDate(d.getUTCDate()+1);}
const opts={asOf:rows[1599].date,priceBasis:'split_adjusted_close',window:20,horizon:10,searchFrom:rows[300].date};
test('causal MA warmup, volume baseline excludes current observation',()=>{const f=buildTechnicalFeatures(rows);assert.equal(f[198].ma[200],null);assert.ok(f[204].slope[200]!==null);assert.equal(f[20].relativeVolume,rows[20].volume/(rows.slice(0,20).reduce((s,r)=>s+r.volume,0)/20));assert.deepEqual(f.slice(0,1600),buildTechnicalFeatures(rows.slice(0,1600)));});
test('composite match preserves dates, scale invariance and outcome exclusion',()=>{const r=compareTechnicalPatterns(buildTechnicalFeatures(rows),opts);assert.equal(r.status,'RESEARCH_ONLY');assert.equal(r.volumeUsed,true);assert.equal(r.queryStart,rows[1580].date);assert.equal(r.queryEnd,rows[1599].date);assert.deepEqual(r,compareTechnicalPatterns(buildTechnicalFeatures(rows.slice(0,1600)),opts));for(const m of r.matches){assert.ok(m.start>=opts.searchFrom&&m.outcomeEnd<r.queryStart);assert.equal(m.queryEnd,r.queryEnd);assert.ok(Number.isFinite(m.components.volume));for(const n of r.matches)if(n!==m)assert.ok(n.outcomeEnd<m.start||m.outcomeEnd<n.start);}const scaled=compareTechnicalPatterns(buildTechnicalFeatures(rows.map(r=>({...r,close:r.close*10,volume:r.volume*5}))),opts);assert.deepEqual(scaled.matches.map(m=>m.end),r.matches.map(m=>m.end));});
test('partial dates correspond to equal trading-session length, never include future of current window',()=>{const f=buildTechnicalFeatures(rows),r=compareTechnicalPatterns(f,opts),parts=partialPatternMatches(f,opts,r,5);assert.equal(parts.length,4);assert.equal(parts[0].queryStart,r.queryStart);assert.equal(parts.at(-1).queryEnd,r.queryEnd);for(const p of parts)for(const m of p.matches){assert.ok(m.outcomeEnd<r.queryStart);assert.equal(m.queryStart,p.queryStart);assert.equal(m.historyPathPct.length,5);}});
test('index never uses volume, price-only keeps only price distance, missing history no invented scores',()=>{const f=buildTechnicalFeatures(rows);const r=compareTechnicalPatterns(f,{...opts,priceBasis:'index_close'});assert.equal(r.volumeUsed,false);assert.equal(r.weights.volume,0);const p=compareTechnicalPatterns(f,{...opts,method:'price'});assert.equal(p.weights.price,1);assert.equal(p.matches[0].components.gap,null);const s=compareTechnicalPatterns(f,{...opts,asOf:rows[15].date});assert.equal(s.statistics,null);});

test('all approved counts keep exact current/past alignment, cutoff, distance, and nonoverlap',()=>{
 const features=buildTechnicalFeatures(rows);
 for(const maxMatches of [3,5,10,20]){
  const r=compareTechnicalPatterns(features,{...opts,method:'price',maxMatches,minMatches:3});
  assert.equal(r.matches.length,maxMatches);
  for(const m of r.matches){
   assert.equal(m.queryStart,r.queryStart);assert.equal(m.queryEnd,r.queryEnd);
   assert.equal(m.historyPathPct.length,20);assert.equal(m.futurePathPct.length,10);
   assert.ok(m.distancePct<=r.maxDistancePct&&m.outcomeEnd<r.queryStart);
   for(const n of r.matches)if(n!==m)assert.ok(m.outcomeEnd<n.start||n.outcomeEnd<m.start);
  }
 }
 const insufficient=compareTechnicalPatterns(features,{...opts,searchFrom:rows[1550].date,method:'price',maxMatches:20,minMatches:3});
 assert.ok(insufficient.matches.length<3);assert.equal(insufficient.statistics,null);
});
test('partial window keeps exact observed dates and leaves leading remainder unmatched',()=>{
 const f=buildTechnicalFeatures(rows),r=compareTechnicalPatterns(f,{...opts,window:37}),parts=partialPatternMatches(f,{...opts,window:37},r,5);
 assert.equal(parts.length,7);assert.equal(parts[0].queryStart,rows[1565].date);assert.equal(parts.at(-1).queryEnd,r.queryEnd);
 for(const part of parts)for(const m of part.matches)assert.ok(m.outcomeEnd<r.queryStart);
});

test('fixed original cases remain scorable outside latest selection and never use future input',()=>{const features=buildTechnicalFeatures(rows),first=compareTechnicalPatterns(features,{...opts,maxMatches:5,minMatches:3}),same=fixedPatternDistances(features,first,first.matches);assert.deepEqual(same.map(x=>x.currentDistance),first.matches.map(m=>m.distancePct));const nextOpts={...opts,asOf:rows[1604].date,searchFrom:rows[1550].date,maxMatches:3,minMatches:3};const next=compareTechnicalPatterns(features,nextOpts),fixed=fixedPatternDistances(features,next,first.matches);assert.ok(first.matches.some(m=>!next.matches.some(n=>n.start===m.start&&n.end===m.end)));assert.equal(fixed.length,5);assert.ok(fixed.every(x=>x.status==='rescored'&&Number.isFinite(x.currentDistance)));assert.deepEqual(fixed,fixedPatternDistances(features.slice(0,1605),next,first.matches));const changed={...first.matches[0],historyPathPct:first.matches[0].historyPathPct.map(x=>x+1)};assert.equal(fixedPatternDistances(features,next,[changed])[0].status,'source-path-changed');const invalid={...first.matches[0],outcomeEnd:next.queryEnd};assert.equal(fixedPatternDistances(features,next,[invalid])[0].currentDistance,null);});

test('20-5 revised intermediate observation of the original follow-up is held even if its endpoint is unchanged',()=>{
 const features=buildTechnicalFeatures(rows),result=compareTechnicalPatterns(features,{...opts,maxMatches:5,minMatches:3});
 const original=result.matches[0],copy=structuredClone(original);
 copy.futurePathPct[1]+=1;
 const [held,unchanged]=fixedPatternDistances(features,result,[copy,original]);
 assert.equal(held.status,'outcome-path-changed');
 assert.equal(held.currentDistance,null);assert.equal(held.distanceChange,null);
 assert.equal(unchanged.status,'rescored');
});
