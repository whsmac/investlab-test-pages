// Static complement to phase2-navigation.browser.test.mjs. No DOM or production data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {researchIndexLabel,researchModelLabel,researchObservationPeriod} from '../src/ui/phase2-research-display.mjs';

const pages=['market-research-overview','pattern-research','long-risk-research',
 'market-inflection-research','model-review','knowledge-center','institution-outlook'];
const read=url=>readFileSync(url,'utf8');
function sources(page){
 const modules=new Map();
 function visit(url){
  url.search='';
  if(modules.has(url.href))return;
  const code=read(url);
  modules.set(url.href,code);
  for(const [,src] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']+\.(?:mjs|js))["']/g))visit(new URL(src,url));
 }
 for(const [,src] of read(page).matchAll(/<script[^>]+src="([^"]+)"/g))visit(new URL(src,page));
 return [...modules].filter(([url])=>/\/(src\/ui|assets)\//.test(url));
}
for(const name of pages)test('05/09/18 screen inventory '+name,()=>{
 const page=new URL('../'+name+'.html',import.meta.url);
 const source=read(page).replaceAll('&amp;','&');
 for(const [,code,label] of source.matchAll(/<option[^>]*value="(NDX|SPX)"[^>]*>([^<]+)/g)){
  assert.ok(label.trim().startsWith(researchIndexLabel(code).split(' ')[0]),label);
 }
 if(name==='pattern-research'||name==='long-risk-research'){
  const caption=source.match(/<p id="lcModelNames">([^<]+)<\/p>/);
  assert.equal(caption?.[1],[...'ABCD'].map(researchModelLabel).join(' · '));
  assert.doesNotMatch(source,/복합 유사패턴 연구 \(A\/B\/C\/D\)/);
 }
 const scripts=sources(page);
 assert.ok(scripts.length);
 for(const [url,text] of scripts){
  // Display captions only. File names, storage keys and raw codes in parentheses stay intact.
  assert.doesNotMatch(text,/\.modelId\s*\+\s*['"] · /,url);
  assert.doesNotMatch(text,/\b(?:horizon|horizonSessions|window)\s*\+\s*['"] ?관측일 · /,url);
  if(!/phase2-(earnings-quarter-review|sec-cash-capacity|security-paths)-panel\.mjs$/.test(url))
   assert.doesNotMatch(text,/\bticker\s*\+\s*['"] · /,url);
 }
});
test('common labels preserve IDs, unknown symbols and non-standard period counts',()=>{
 for(const id of 'ABCDEF')assert.ok(researchModelLabel(id).endsWith(' ('+id+')'));
 assert.equal(researchIndexLabel('MSFT'),'MSFT');
 for(const [n,label] of [[5,'1주'],[10,'2주'],[20,'1개월'],[60,'3개월'],[120,'6개월'],[240,'1년']])
  assert.equal(researchObservationPeriod(n),label+' ('+n+' 관측일)');
 for(const n of [1,3,63,126,252])assert.equal(researchObservationPeriod(n),n+' 관측일');
});
