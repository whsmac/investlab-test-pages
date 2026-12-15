import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {auditExisting} from '../scripts/audit-phase2-stored-policy-consensus.mjs';
test('existing sample coverage is visible on actual institution page without fabricated outcomes',async()=>{
 const a=auditExisting(),browser=await chromium.launch();
 try{for(const width of [1280,390,320]){
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  try{
   const origin='https://research.invalid',root=path.resolve('.'),outside=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
   const section=p.locator('#storedPolicyConsensusCoverage');await section.locator('summary').click();
   const value=key=>section.locator('[data-coverage="'+key+'"]').innerText();
   assert.equal(await value('decisions'),a.decisions.distinctDates.length+'건');
   assert.equal(await value('sep'),a.projections.length+'건 / '+a.projections.filter(x=>x.sameDayStatementMetadata).length+'건');
   assert.equal(await value('forecasts'),a.forecast.length+'건 / 미확인');
   assert.match(await value('filings'),new RegExp('^'+a.filings.length+'건'));
   assert.match(await value('positions'),new RegExp('^'+a.positions.length+'건'));
   assert.equal(await value('paired'),a.blockers.matchedThreeSourcePolicyWindows+'건 · 비교 불가');
   const txt=await section.innerText();assert.ok(txt.includes(a.indexRange.last));assert.ok(txt.includes(a.positions[0].observationDate));assert.ok(txt.includes(a.positions[0].scheduledReleaseDate));assert.match(txt,/실시간 자료 아님/);assert.match(txt,/모델 및 경보 반영 없음/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});
