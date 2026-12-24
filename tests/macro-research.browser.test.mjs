import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {validateMacroSummary} from '../src/analysis/macro-research-summary.mjs';
const data=JSON.parse(await readFile('research/macro-research-summary.json','utf8'));
test('actual reviewed aggregate matches paired counts and rejects activation or changed event counts',()=>{
 validateMacroSummary(data);assert.equal(data.series.NDX.eligible,87);assert.equal(data.series.BITU.eligible,0);
 assert.throws(()=>validateMacroSummary({...data,notificationsEnabled:true}));
 const bad=structuredClone(data);bad.series.TSLA.regimes.HIGH.v4.tp++;assert.throws(()=>validateMacroSummary(bad));
});
test('macro report responsive and suppresses small regime sample metrics; no external requests',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
  const c=await b.newContext({viewport:{width,height:850}});let broken=false;const unexpected=[];
  try{
   await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://research.invalid'||r.request().method()!=='GET'){unexpected.push(u.href);return r.abort();}
    if(broken&&u.pathname==='/research/macro-research-summary.json')return r.fulfill({status:404,body:'missing'});
    const root=path.resolve('.'),f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();
    try{return await r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}
   });
   const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('https://research.invalid/macro-research.html');await p.locator('#comparison tr').last().waitFor();
   assert.equal(await p.locator('#comparison tr').count(),5);await p.locator('#ticker').selectOption('TSLA');assert.match(await p.locator('#regimes tr').last().innerText(),/표본 부족/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   broken=true;await p.reload();await p.locator('#source').filter({hasText:'확인 불가'}).waitFor({timeout:6000});assert.equal(await p.locator('#ticker').isDisabled(),true);assert.equal(await p.locator('#comparison tr').count(),0);
   broken=false;
   await p.getByRole('button',{name:'시장 환경 연구 자료 다시 확인'}).click();
   await p.locator('#comparison tr').last().waitFor({timeout:6000});
   assert.equal(await p.locator('#comparison tr').count(),5);
   assert.equal(await p.locator('#coverage tr').count(),2);
   assert.equal(await p.locator('#ticker').isEnabled(),true);
   assert.equal(await p.locator('#ticker option[value=NDX]').textContent(),'나스닥100 (NDX)');
   assert.match(await p.locator('#comparison').innerText(),/S&P500 \(SPX\)/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});
