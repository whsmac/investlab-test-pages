import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const targets={
 'market-research-overview.html':['#overviewPeriod'],
 'pattern-research.html':['#symbol','#window','#horizon','#caseCount'],
 'long-risk-research.html':['#lsTicker','#lsHorizon'],
 'market-inflection-research.html':['#ticker','#mode','#evtTab1','#evtTab2','#evtTab3','#evtTab4'],
 'model-review.html':['#forecastView #fvProfileInfo summary'],
 'institution-outlook.html':['#institutionTab']
};
test('selected research controls are readable at 320 and 390 CSS pixels without forcing data access',async()=>{
 const b=await chromium.launch();try{for(const width of [320,390]){const c=await b.newContext({viewport:{width,height:850},isMobile:true,hasTouch:true,serviceWorkers:'block'});try{
 const origin='https://research.invalid',root=path.resolve('.'),writes=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(q.request().method()!=='GET'){writes.push(q.request().method());return q.abort();}if(u.origin!==origin)return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();
 for(const [page,selectors] of Object.entries(targets)){
  await p.goto(origin+'/'+page);
  for(const selector of selectors){
   const x=p.locator(selector);assert.equal(await x.count(),1,page+selector);
   const a=await x.evaluate(el=>({font:parseFloat(getComputedStyle(el).fontSize),min:parseFloat(getComputedStyle(el).minHeight),height:el.getBoundingClientRect().height,visible:el.getClientRects().length>0}));
   assert.ok(a.font>=17&&a.min>=48,page+selector+JSON.stringify(a));if(a.visible)assert.ok(a.height>=48,page+selector+JSON.stringify(a));
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false,page);
  if(page==='institution-outlook.html'){await p.locator('#institutionTab').selectOption('monetary');assert.equal(await p.locator('#institutionTab').inputValue(),'monetary');assert.match(await p.locator('#institutionPanel').innerText(),/연준/);}
  if(page==='market-inflection-research.html'){assert.equal(await p.locator('#evtTab1').getAttribute('aria-selected'),'true');await p.locator('#evtTab2').click();assert.equal(await p.locator('#evtTab2').getAttribute('aria-selected'),'true');await p.locator('#evtTab1').click();assert.equal(await p.locator('#evtTab1').getAttribute('aria-selected'),'true');}
  if(page==='model-review.html'){assert.equal(await p.locator('#fvControls').isHidden(),true);const a=await p.locator('#fvTicker').evaluate(el=>({font:parseFloat(getComputedStyle(el).fontSize),min:parseFloat(getComputedStyle(el).minHeight)}));assert.ok(a.font>=17&&a.min>=48);}
 }
 assert.deepEqual(writes,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
