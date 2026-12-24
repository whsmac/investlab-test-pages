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
 'pattern-research-page':4,'phase2-event-discovery-panel':2,'phase2-forecast-view-panel':2,'phase2-regime-panel':2,
 'phase2-allocation-strategies-panel':2 // fixed-period replay and independent continuous-price-cycle replay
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

import {mountCaseChartGroups} from '../src/ui/pattern-case-chart-groups.mjs';
test('24-13 selected case mobile group state preserves all six chart hosts and focus',()=>{
 const ownerDocument={activeElement:null},node=(dataset={})=>{
  const attrs=new Map(),events=new Map();
  return {dataset,setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),toggleAttribute:(k,v)=>v?attrs.set(k,''):attrs.delete(k),hasAttribute:k=>attrs.has(k),addEventListener:(k,fn)=>events.set(k,fn),click:()=>events.get('click')(),focus(){ownerDocument.activeElement=this;},contains(n){return n===this.child;}};
 };
 const choices=['relative','actual','follow'].map(caseChartChoice=>node({caseChartChoice}));choices[0].setAttribute('aria-pressed','true');
 const groups=['relative','actual','follow','follow'].map(caseChartGroup=>node({caseChartGroup}));groups.forEach(g=>g.child={originalRange:['2025-01-01','2025-02-01']});
 const original=groups.map(g=>g.child),title=node();
 const detail={ownerDocument,querySelectorAll:s=>s.includes('choice')?choices:groups,querySelector:()=>title};
 const media={matches:true,addEventListener(_event,fn){this.change=fn;}};
 const state=mountCaseChartGroups(detail,media),selected=()=>groups.map(g=>g.hasAttribute('data-case-chart-selected'));
 assert.equal(state.selected,'relative');assert.deepEqual(selected(),[true,false,false,false]);
 choices[1].focus();choices[1].click();assert.deepEqual(selected(),[false,true,false,false]);
 assert.deepEqual(choices.map(b=>b.getAttribute('aria-pressed')),['false','true','false']);
 media.matches=false;media.change();assert.equal(ownerDocument.activeElement,title);
 ownerDocument.activeElement=groups[0].child;media.matches=true;media.change();assert.equal(ownerDocument.activeElement,choices[1]);
 choices[2].focus();choices[2].click();assert.deepEqual(selected(),[false,false,true,true]);
 assert.deepEqual(groups.map(g=>g.child),original);assert.equal(state.selected,'follow');
 const html=read(new URL('../pattern-research.html',import.meta.url));
 for(const id of ['caseCurrent','casePast','caseActualCurrent','caseActualPast','caseVolume','caseFuture'])assert.equal(html.match(new RegExp('id="'+id+'"','g')).length,1,id);
 assert.match(html,/@media\(max-width:650px\)\{\.case-chart-choice\{display:grid;[^}]*\}[^]*?#caseDetail \[data-case-chart-group\]:not\(\[data-case-chart-selected\]\)\{display:none!important\}/);
});
