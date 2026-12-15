import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const pages=['market-research-overview.html','pattern-research.html','long-risk-research.html','market-inflection-research.html','model-review.html','institution-outlook.html','knowledge-center.html'];
const tables={
 'market-research-overview.html':[['historyRows',6,13],['coverageRows',4,13]],
 'market-inflection-research.html':[['edRows',6,14],['edHistoricalRows',6,14],['edCountRows',7,14],['edHits',4,14],['edFollow',5,14],['edRiskRows',4,14],['edRiskIndicators',4,14]],
 'institution-outlook.html':[['itRows',5,14],['institutionGroupRows',9,14]]
};
test('integrated mobile breakpoint preserves all eleven table semantics including unopened details',async()=>{
 const b=await chromium.launch();try{for(const width of [320,390,650,651,1280]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',writes=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(q.request().method()!=='GET'){writes.push(q.request().method());return q.abort();}if(u.origin!==origin)return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));const mobile=width<=650;
 for(const page of pages){
  await p.goto(origin+'/'+page);
  const nav=p.locator('.phase2-nav a');assert.equal(await nav.count(),7,page);assert.equal(await p.locator('.phase2-nav a[aria-current="page"]').count(),1,page);
  const navSizes=await nav.evaluateAll(xs=>xs.map(x=>({font:parseFloat(getComputedStyle(x).fontSize),min:parseFloat(getComputedStyle(x).minHeight)})));
  assert.ok(navSizes.every(x=>x.font===(mobile?17:15)&&x.min>=(mobile?48:44)),page+width+JSON.stringify(navSizes));
  for(const [id,cols,desktopFont] of tables[page]??[]){
   const body=p.locator('#'+id),box=body.locator('xpath=ancestor::div[@role="region"][1]');assert.equal(await box.count(),1,id);
   const metrics=await box.evaluate(x=>{const desc=x.getAttribute('aria-describedby'),hint=document.getElementById(desc);return {tab:x.getAttribute('tabindex'),label:x.getAttribute('aria-label'),desc,descriptionCount:[...document.querySelectorAll('[id]')].filter(e=>e.id===desc).length,hint:hint?.textContent,display:hint&&getComputedStyle(hint).display,font:parseFloat(getComputedStyle(x.querySelector('table')).fontSize),cols:x.querySelectorAll('thead th').length};});
   assert.equal(metrics.tab,'0',id);assert.ok(metrics.label,id);assert.equal(metrics.descriptionCount,1,id);assert.match(metrics.hint,/좌우로 이동/);assert.equal(metrics.cols,cols,id);
   assert.equal(metrics.font,mobile?16:desktopFont,id+' '+width+' '+JSON.stringify(metrics));assert.equal(metrics.display,mobile?'block':'none',id+' '+width);
  }
  if(page==='market-inflection-research.html'){const tabs=await p.locator('#eventTabs button[role=tab]').evaluateAll(xs=>xs.map(x=>parseFloat(getComputedStyle(x).fontSize)));assert.equal(tabs.length,4);assert.ok(tabs.every(x=>x===(mobile?17:15)),JSON.stringify(tabs));assert.equal(await p.locator('#evtPanel2').isHidden(),true);}
  if(page==='model-review.html')assert.equal(await p.locator('#fvControls').isHidden(),true);
  if(page==='institution-outlook.html'){assert.equal(await p.locator('#itTimeline').isHidden(),true);assert.equal(await p.locator('#institutionGroupSummary').isHidden(),true);}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false,page+' '+width);
 }
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
