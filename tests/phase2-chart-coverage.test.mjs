// Follow the seven live module entry points without executing scripts or opening market data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const screens={
 'market-research-overview':'market-overview-page overview-case-detail-panel overview-continuous-panel overview-risk-review-panel shared-report-overview-panel',
 'pattern-research':'index-confluence-panel index-forward-history-panel local-comparison-panel pattern-correspondence pattern-research-page phase2-price-chart',
 'long-risk-research':'local-comparison-panel phase2-allocation-strategies-panel phase2-long-history-panel phase2-regime-panel phase2-valuation-chart wave-research-panel',
 'market-inflection-research':'market-inflection-page phase2-event-discovery-panel phase2-hike-comparison-panel',
 'model-review':'phase2-forecast-view-panel',
 'knowledge-center':'briefing-compound-chart shared-report-overview-panel',
 'institution-outlook':'institution-outlook-page phase2-institution-premises-panel phase2-institution-target-timeline-panel'
};
// Sites producing several plots can include multiple controls or use a single linked axis.
const multiple={
 'index-forward-history-panel':2,'overview-case-detail-panel':2,'pattern-correspondence':4,
 'pattern-research-page':4,'phase2-event-discovery-panel':2,'phase2-forecast-view-panel':2,'phase2-regime-panel':2
};
const helpers=new Set([
 'pilot-tracker-chart','phase2-event-range-chart', // shared renderers
 'historical-event-overlay','phase2-statement-dates', // markers on a host axis
 'phase2-pattern-range-editor', // chooses the analysis input itself
 'knowledge-photos' // image resizing canvas
]);
const read=url=>readFileSync(url,'utf8');
function imports(page,html){
 const seen=new Map();
 function visit(url){
  url.search='';url.hash='';
  if(seen.has(url.href))return;
  const code=read(url);seen.set(url.href,code);
  for(const [,path] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([.][^'"]+?\.m?js(?:\?[^'"]*)?)['"]/g))visit(new URL(path,url));
 }
 for(const [,src] of html.matchAll(/<script[^>]+src=["']([^"']+)["']/g))visit(new URL(src,page));
 return seen;
}
for(const [name,expected] of Object.entries(screens))test('23-116 chart range coverage '+name,()=>{
 const page=new URL('../'+name+'.html',import.meta.url),html=read(page);
 assert.match(html,/assets\/event-research-workspace\.css/);
 assert.match(html,/assets\/phase2-navigation\.css/);
 const modules=imports(page,html),found=[];
 const controller=new URL('src/ui/phase2-event-range-chart.mjs',page);
 assert.ok(modules.has(controller.href));
 for(const [url,code] of modules){
  const id=url.split('/').at(-1).replace(/\.m?js$/,'');
  if(helpers.has(id))continue;
  if(!/createElementNS|<svg\b|<canvas\b|\.getContext\(|\b(?:mountEventRange|drawTrackerChart|drawOhlcv)\(/.test(code))continue;
  assert.match(code,/\bmountEventRange\(/,url);
  assert.match(code,/from\s*['"].*phase2-event-range-chart\.mjs['"]/,url);
  assert.equal(code.match(/\bmountEventRange\(/g).length,multiple[id]??1,url);
  found.push(id);
 }
 assert.deepEqual(found.sort(),expected.split(' ').sort());
});
