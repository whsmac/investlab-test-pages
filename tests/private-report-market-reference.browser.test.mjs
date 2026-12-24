import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {fixture} from './fixtures/private-market-reference.mjs';
import {exportBackup} from '../src/analysis/knowledge-backup.mjs';
const root=path.resolve('.'),origin='https://research.invalid';
const file=(name,x)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
test('08 non-sample and 10 index-only producer files connect to private briefing, not shared demo',async()=>{
 const b=await chromium.launch();try{for(const width of [320,1280]){
  const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block',acceptDownloads:true});
  try{
   const snapshot=fixture(),outside=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}
    if(u.pathname.endsWith('/local-market-snapshot-worker.mjs'))return q.fulfill({body:'self.onmessage=()=>self.postMessage('+JSON.stringify({ok:true,result:snapshot})+');',contentType:'text/javascript'});
    const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();
    try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.clock.setFixedTime(new Date('2026-12-25T02:00:00Z'));
   const download=async locator=>{const pending=p.waitForEvent('download');await locator.click();return JSON.parse(await readFile(await (await pending).path(),'utf8'));};
   await p.goto(origin+'/market-research-overview.html');
   await p.locator('#moSample').click();await p.locator('#moContinuousChart svg').waitFor();assert.equal(await p.locator('#moPrivateMarketExport').count(),0);
   if(!await p.locator('#moConsent').isVisible())await p.locator('#moConsent').locator('xpath=ancestor::details[1]/summary').click();
   await p.locator('#moConsent').check();await p.locator('#moFile').setInputFiles(file('worker-fixture.json',{}));await p.locator('#moRun').click();await p.locator('#moPrivateMarketExport').waitFor();
   assert.equal(await p.locator('#moReportOverviewExport').count(),0);
   const graph=await p.locator('#moContinuousChart [data-series="A"]').getAttribute('d');
   const a=await download(p.locator('#moPrivateMarketExport'));assert.equal(a.module,'08');assert.deepEqual(a.snapshot.recent,snapshot.recent);
   await p.goto(origin+'/long-risk-research.html');await p.locator('#lsDate').fill('2026-12-23');await p.locator('#lsLevel').fill('100');
   await p.locator('#ls-optimistic-index').fill('15');await p.locator('#ls-base-index').fill('3');await p.locator('#ls-pessimistic-index').fill('-10');
   await p.locator('#lsTotal').fill('987654321');await p.locator('#lsCash').fill('123456789');await p.locator('#lsTarget').fill('30');await p.locator('#lsRun').click();
   const z=await download(p.locator('#lsPrivateMarketExport'));assert.equal(z.module,'10');assert.equal(z.snapshot.rows[1].indexEndpoint,103);assert.doesNotMatch(JSON.stringify(z),/987654321|123456789|portfolio|assetReturnPct/);
   await p.goto(origin+'/knowledge-center.html#knowledgeBriefing');
   await p.locator('#brief-ownConsent').check();await p.locator('#brief-backup').setInputFiles({name:'own.json',mimeType:'application/json',buffer:Buffer.from(exportBackup([],{consent:true}))});await p.locator('#brief-output').waitFor({state:'visible'});
   const panel=p.locator('#brief-marketReferences');await panel.locator('summary').first().click();
   assert.equal(await p.locator('#brief-marketFiles').isDisabled(),true);
   await p.locator('#brief-marketConsent').check();await p.locator('#brief-marketFiles').setInputFiles([file('08.json',a),file('10.json',z)]);
   await p.waitForFunction(()=>document.querySelectorAll('#brief-marketOutput [data-private-market-module]').length===2);
   assert.match(await panel.innerText(),/미검증/);assert.match(await panel.locator('[data-private-long-scenario=base]').innerText(),/3%.*103/);
   const reportGraph=panel.locator('[data-report-overview-chart] [data-series="A"]');assert.ok(graph&&await reportGraph.getAttribute('d'));
   const sum=panel.locator('[data-report-overview-summary]');assert.match(await sum.innerText(),/10%.*110/);
   await panel.getByRole('combobox',{name:'보고서 연구 기간'}).selectOption('long');assert.match(await sum.innerText(),/충분한 연구 경로 없음/);
   await p.locator('#brief-exportConsent').check();const without=await download(p.locator('#brief-download'));assert.equal(without.marketReferences,undefined);
   await p.locator('#brief-marketInclude').check();const withRefs=await download(p.locator('#brief-download'));assert.deepEqual(withRefs.marketReferences,[a,z]);assert.equal(withRefs.marketReferencesVerified,false);
   await p.locator('#brief-end').fill('2026-12-24');await p.waitForFunction(()=>document.querySelector('#brief-marketStatus').textContent.includes('표시 0건'));assert.equal(await p.locator('#brief-marketInclude').isDisabled(),true);
   await p.locator('#brief-end').fill('2026-12-25');await p.waitForFunction(()=>document.querySelectorAll('#brief-marketOutput [data-private-market-module]').length===2);assert.equal(await p.locator('#brief-marketInclude').isChecked(),false);
   await p.locator('#brief-marketFiles').setInputFiles(file('bad.json',{...a,sample:true}));await p.waitForFunction(()=>document.querySelector('#brief-marketStatus').textContent.includes('이전 연결 유지'));assert.equal(await panel.locator('[data-private-market-module]').count(),2);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   await p.locator('#brief-ownConsent').uncheck();assert.equal(await panel.locator('[data-private-market-module]').count(),0);assert.equal(await p.locator('#brief-marketConsent').isChecked(),false);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});
