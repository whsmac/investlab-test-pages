import {validateOperations} from '../src/analysis/index-operations.mjs';
import {validateIndexForwardHistory} from '../src/analysis/index-forward-history.mjs';
import {validateIndexForwardSummary} from '../src/analysis/index-forward-summary.mjs';
// Verify the actual assembled release, not just individual source fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {validateResearchSummary} from '../src/analysis/research-dashboard.mjs';
import {validateReturnResearch} from '../src/analysis/return-research-schema.mjs';
import {validateMacroSummary} from '../src/analysis/macro-research-summary.mjs';
import {validateModelReview,validateForwardReview} from '../src/analysis/model-review.mjs';
const site=path.resolve(process.env.INVESTLAB_TEST_SITE??'.');
if(!process.env.INVESTLAB_TEST_SITE)throw Error('assembled site required');
const ROOT='https://release.invalid/investlab-test-pages/';
const base=new URL(ROOT);
const read=async name=>JSON.parse(await readFile(path.join(site,name),'utf8'));
const menus=['my-portfolio.html','investment-performance.html','virtual-trade-simulator.html','investment-strategy-tracker.html','company-investment-analysis.html','market-trends.html','pilot-ledger.html','pattern-research.html'];
const history=validateResearchDataset(await read('research/public-price-history.json'));
const summary=validateResearchSummary(await read('research/research-summary.json'));
validateReturnResearch(summary.returnResearch,summary.observedThrough);
validateMacroSummary(await read('research/macro-research-summary.json'));
validateModelReview(await read('research/model-review.json'));
let forward=null;try{forward=validateForwardReview(await read('research/forward-review.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
let indexForward=null;try{indexForward=validateIndexForwardSummary(await read('research/index-forward-summary.json'));}catch(e){if(e.code!=='ENOENT'||process.env.INVESTLAB_REQUIRE_INDEX_FORWARD==='1')throw e;}
let indexHistory=null;try{indexHistory=validateIndexForwardHistory(await read('research/index-forward-history.json'));}catch(e){if(e.code!=='ENOENT'||process.env.INVESTLAB_REQUIRE_INDEX_FORWARD==='1')throw e;}
let ops=null;try{ops=validateOperations(await read('research/index-operations.json'));}catch(e){if(e.code!=='ENOENT'||process.env.INVESTLAB_REQUIRE_INDEX_OPS==='1')throw e;}
const MIME={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
test('assembled research assets, navigation, no source archive or enabled alert',async()=>{
 for(const file of [...menus,'model-review.html','macro-research.html','pattern-research.html','data-management.html'])assert.ok((await stat(path.join(site,file))).isFile(),file);
 const list=await readdir(path.join(site,'research'));
 assert.deepEqual(list.sort(),['macro-research-summary.json','model-review.json','research-summary.json',...(forward?['forward-review.json']:[]),...(indexForward?['index-forward-summary.json']:[]),...(indexHistory?['index-forward-history.json']:[]),...(ops?['index-operations.json']:[]),'public-price-history.json'].sort());
 assert.match(await readFile(path.join(site,'pilot-ledger.html'),'utf8'),/const STATEMENT_REGISTRATION_ENABLED=false;/);
 assert.equal(summary.notificationsEnabled,false);
 if(forward&&summary.shadowProgress){assert.equal(forward.recordCount,summary.shadowProgress.recordCount);assert.equal(forward.latestSession,summary.shadowProgress.latestSession);}
});
test('assembled release research navigation on PC and mobile, public research only GETs',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});let research=false;const bad=[],errors=[];
 try{
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||r.request().method()!=='GET'){if(research)bad.push(u.href);return r.abort();}
  const f=path.resolve(site,u.pathname.slice(base.pathname.length)||'index.html');if(!f.startsWith(site+path.sep))return r.abort();
  try{return await r.fulfill({body:await readFile(f),contentType:MIME[path.extname(f)]??'application/octet-stream'});}catch{return r.fulfill({status:404,body:'not found'});}
 });
 const p=await c.newPage();p.on('pageerror',e=>{if(research)errors.push(e.message);});
 await p.clock.setFixedTime(new Date(Date.parse(history.asOf)+36*3600000));
 await p.goto(ROOT+'index.html');const hrefs=await p.locator('a.card').evaluateAll(a=>a.map(x=>x.getAttribute('href')));assert.deepEqual(hrefs,menus.map(x=>'./'+x));
 research=true;await p.goto(ROOT+'pattern-research.html');await p.locator('#analyze').waitFor();assert.deepEqual(await p.locator('#symbol option').evaluateAll(a=>a.map(x=>x.value)),['NDX','SPX','TSLA','QLD','USD']);await p.locator('#source').getByText(/자동 수집 공개 시세/).waitFor();assert.ok(await p.locator('#longChart svg').count());assert.ok(await p.locator('#indexPairChart svg').count());assert.ok(await p.locator('#indexSpreadChart svg').count());assert.equal(await p.locator('#indexPairMetrics .metric').count(),6);await p.locator('#indexPairPeriod').selectOption('5');assert.match(await p.locator('#indexPairStatus').innerText(),/실제 종가 5거래일/);assert.ok(await p.locator('#topCases button').count()>0);await p.locator('#topCases button').first().click();assert.match(await p.locator('#caseDates').innerText(),/현재 .*↔ 과거/);assert.equal(await p.locator('#pairedDays tr').count(),20);assert.ok(await p.locator('#caseCurrent svg').count());assert.ok(await p.locator('#partialCases button').count()>0);await p.locator('#partialResearch summary').click();await p.locator('#partialCases button').first().click();assert.equal(await p.locator('#pairedDays tr').count(),5);await p.locator('#window').selectOption('5');await p.locator('#analyze').click();assert.match(await p.locator('#status').innerText(),/연구용|부족/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);if(ops){await p.locator('#indexOperationsPanelDetails summary').click();await p.locator('#opsEvaluation tr').last().waitFor();assert.equal(await p.locator('#opsRows tr').count(),10);assert.equal(await p.locator('#opsEvaluation tr').count(),3);assert.match(await p.locator('#opsStatus').innerText(),/실제 경보 비활성/);}if(indexForward){await p.locator('#indexForwardPanelDetails summary').click();await p.locator('#forwardMetrics tr').last().waitFor();assert.equal(await p.locator('#forwardMetrics tr').count(),4);await p.locator('#forwardCohort').selectOption('macro');assert.equal(await p.locator('#forwardMetrics tr').count(),6);assert.equal(await p.locator('#forwardReadiness tr').count(),6);assert.match(await p.locator('#indexForwardStatus').innerText(),/실제 경보 비활성/);}else{await p.locator('#indexForwardStatus').getByText(/미게시/).waitFor();}if(indexHistory?.records.length){await p.locator('#indexHistoryPanelDetails summary').click();await p.locator('#historyCaseRows tr').last().waitFor();assert.equal(await p.locator('#historyCaseRows tr').count(),6);assert.ok(await p.locator('#historyPathChart svg').count());await p.locator('#historyIndex').selectOption('SPX');await p.locator('#historyHorizon').selectOption('5');assert.match(await p.locator('#historyCaseInfo').innerText(),/기준 종가/);}assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);await p.locator('a[href="./research-dashboard.html"]').click();await p.locator('#scores tr').last().waitFor();assert.equal(await p.locator('#scores tr').count(),5);assert.equal(await p.locator('#returnRows tr').count(),5);
 await p.locator('[data-ticker="NDX"][data-field="selected"]').check();await p.locator('#preview').click();assert.match(await p.locator('#previewRows').innerText(),/실제 알림 없음/);
 await p.locator('a[href="./model-review.html"]').click();await p.locator('#metrics tr').last().waitFor();assert.equal(await p.locator('#metrics tr').count(),4);if(forward){await p.locator('#forwardRows tr').last().waitFor();assert.equal(await p.locator('#forwardRows tr').count(),5);}else{await p.locator('#forwardStatus').getByText(/미게시/).waitFor();}
 await p.locator('a[href="./macro-research.html"]').click();await p.locator('#comparison tr').last().waitFor();assert.equal(await p.locator('#comparison tr').count(),5);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
