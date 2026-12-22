import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

for(const width of [320,1280])test('993 same baseline, independent cumulative periods '+width,async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width,height:900}});
  page.setDefaultTimeout(7000);
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.origin!=='http://offline.test')return route.abort();
   if(p==='/')return route.fulfill({contentType:'text/html',body:await readFile('long-risk-research.html')});
   if(/^\/(src|assets)\/[a-zA-Z0-9._/-]+\.(mjs|js|css)$/.test(p)){
    try{return await route.fulfill({contentType:p.endsWith('.css')?'text/css':'application/javascript',body:await readFile('.'+p)});}catch{}
   }
   return route.abort();
  });
  await page.goto('http://offline.test/');
  await page.waitForSelector('#lsBalances',{state:'attached'});
  const set=(id,v)=>page.evaluate(([id,v])=>{
   const x=document.getElementById(id);x.value=String(v);
   for(const name of ['input','change'])x.dispatchEvent(new Event(name,{bubbles:true}));
  },[id,v]);
  const click=id=>page.locator('#'+id).evaluate(x=>x.click());
  await set('lsDate','2024-02-29');await set('lsTotal',100000);await set('lsCash',20000);await set('lsTarget',50);
  for(const [i,m] of [3,6,12,24,36].entries()){
   await set('lsHorizon',m);
   for(const [s,n] of [['optimistic',10],['base',0],['pessimistic',-20]]){
    await set('ls-'+s+'-asset',n);await set('ls-'+s+'-index',n);
   }
   await click('lsRun');
   assert.equal(await page.locator('#lsBalances tr[data-months]').count(),3*(i+1),await page.locator('#lsStatus').textContent());
  }
  const result=await page.locator('#lsBalances').textContent();
  assert.match(result,/2025-02-28/);assert.match(result,/2027-02-28/);
  assert.match(result,/108,000원 · 8%105,000원 · 5%/);
  assert.match(result,/84,000원 · -16%90,000원 · -10%/);
  await set('ls-base-asset','');
  assert.equal(await page.locator('#lsBalances tr[data-months]').count(),12);
  await set('lsCash',0);
  assert.equal(await page.locator('#lsBalances').textContent(),'');
 }finally{await browser.close();}
});
