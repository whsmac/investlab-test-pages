import test from 'node:test';
import assert from 'node:assert/strict';
import {separatePatternEpisodes,reviewPatternBlocks} from '../src/analysis/phase2-pattern-episode-review.mjs';
import {compareTechnicalPatterns,buildTechnicalFeatures} from '../src/analysis/technical-patterns.mjs';
const rows=Array.from({length:1100},(_,i)=>({date:new Date(Date.UTC(2016,0,i+1)).toISOString().slice(0,10),close:100}));
const day=i=>rows[i].date;

test('two disjoint date ranges in one decline retain only the nearest match without padding',()=>{
 const data=rows.map((r,i)=>({...r,close:i>=65&&i<145?90:100}));
 const result={queryStart:day(155),matches:[[70,90,2],[100,130,1],[10,40,3]].map(([a,b,rank])=>({start:day(a),outcomeEnd:day(b),rank}))};
 const r=separatePatternEpisodes(data,'NDX',result,day(0));
 assert.deepEqual(r.excluded,[2]);assert.deepEqual(r.matches.map(x=>x.rank),[1,3]);
 assert.equal(r.independenceVerified,false);assert.equal(result.matches.length,3);
 assert.deepEqual(separatePatternEpisodes(data.slice(0,155),'NDX',result,day(0)),r);
 assert.throws(()=>separatePatternEpisodes(data,'NDX',{...result,queryStart:day(130)},day(0)));
 assert.equal(separatePatternEpisodes(data,'TSLA',result,day(0)),null);
});

test('candidate exclusions partition history and count neither cap nor cutoff as overlap',()=>{
 const r=compareTechnicalPatterns(buildTechnicalFeatures(rows),{asOf:day(1099),window:20,horizon:20,method:'price',priceBasis:'index_close',minMatches:20,maxMatches:20});
 const a=r.selectionAudit;
 assert.equal(a.selected,20);assert.equal(a.overlap,19*39);
 assert.ok(a.unexamined>0);assert.equal(Object.values(a).reduce((s,v)=>s+v),r.candidateCount);
});

test('walk forward freezes the sample, withholds short samples and ignores the incomplete tail',()=>{
 const opts={ticker:'SPX',from:day(840),to:day(929),searchFrom:day(0)};
 const r=reviewPatternBlocks(rows,opts);
 assert.equal(r.blocks,2);assert.equal(r.tail,10);assert.equal(r.outcomes.length,2);
 assert.equal(r.outcomes[0].through,day(879));
 const changed=rows.map((v,i)=>i===879?{...v,close:80}:v);
 const [a]=reviewPatternBlocks(changed,opts).outcomes;
 assert.equal(a.median,r.outcomes[0].median);assert.ok(a.actual<-19);assert.equal(a.strict,true);
 assert.deepEqual(reviewPatternBlocks(rows.slice(0,930),opts),r);
 const short=reviewPatternBlocks(rows,{...opts,from:day(600),to:day(639)});
 assert.equal(short.skipped.insufficient,1);assert.equal(short.outcomes.length,0);
});
test('a long gap during follow-up is withheld rather than counted as a price move',()=>{
 const data=rows.filter((_,i)=>i<865||i>880);
 const r=reviewPatternBlocks(data,{ticker:'NDX',from:day(840),to:day(900),searchFrom:day(0)});
 assert.equal(r.skipped.followGap,1);assert.equal(r.outcomes.length,0);
});
