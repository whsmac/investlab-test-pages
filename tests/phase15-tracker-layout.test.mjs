import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACKER_LAYOUT,AUXILIARY_IDS,BUYING_SUPPLEMENT_IDS,INFLATION_PAIRS} from '../src/market/phase15-tracker-layout.mjs';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
import {readFileSync} from 'node:fs';
test('Hansuk correction defines 13 sections in the exact order and keeps every original indicator once',()=>{
 assert.deepEqual(TRACKER_LAYOUT.map(x=>x.key),['summary','fed','indices','chip-prices','contracts','watch','heatmaps','inflation','sentiment','pe','earnings','credit','buying']);
 const all=TRACKER_LAYOUT.flatMap(x=>x.ids).concat(BUYING_SUPPLEMENT_IDS,AUXILIARY_IDS);
 assert.equal(all.length,new Set(all).size);
 assert.deepEqual(all.sort(),INDICATORS.map(x=>x.id).sort());
 assert.equal(all.length,48);assert.equal(INDICATORS.filter(x=>x.tracker).length,47);assert.equal(SECTIONS.length,12);
 const count=key=>TRACKER_LAYOUT.find(x=>x.key===key).ids.length;
 assert.equal(count('fed'),8);assert.equal(count('indices'),11);assert.equal(count('chip-prices'),4);assert.equal(count('sentiment'),3);assert.equal(count('pe'),3);assert.equal(count('earnings'),2);assert.equal(count('credit'),5);assert.equal(count('buying'),4);
 assert.equal(INFLATION_PAIRS.length,3);assert.deepEqual(INFLATION_PAIRS.flatMap(x=>x.slice(1)),TRACKER_LAYOUT.find(x=>x.key==='inflation').ids);
});
test('the new continuous dashboard is mounted; private data controls remain original, no separate primary nav',()=>{
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8'),mobile=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(mobile,/mountTrackerLayout\(root,chartRows,period/);assert.match(ui,/\$\('mb-nav'\).hidden=true/);
 assert.match(ui,/relocate\('il-watch','watch',null\)/);assert.match(ui,/relocate\('il-etfs','heatmaps',null\)/);assert.match(ui,/\['il-core','il-groups','il-admin'\]/);
 assert.match(ui,/chipReference\('DRAM 추가 규격 참고/);assert.match(ui,/chipReference\('NAND 추가 규격 참고/);
});
