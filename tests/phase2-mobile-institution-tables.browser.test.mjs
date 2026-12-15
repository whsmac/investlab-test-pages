import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const a={id:'a',groupId:'g1',institution:'fixture A',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2098-06-28',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
const rows=[a,{...a,id:'b',groupId:'g2',institution:'fixture B',value:120},{...a,id:'c',publishedAt:'2024-02-01T12:00:00Z',value:110}];
test('institution tables retain cells and scroll locally with keyboard focus on mobile',async()=>{
 const b=await chromium.launch();try{for(const width of [320,390,1280]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:rows}))});
 await p.locator('#institutionGroupSummary').waitFor({state:'visible'});await p.locator('#itTimeline').waitFor({state:'visible'});
 assert.equal(await p.locator('#itRows tr').count(),2);assert.equal(await p.locator('#itRows .it-detail-button').count(),2);assert.match(await p.locator('#itRows').innerText(),/2098-06-28/);assert.equal(await p.locator('#institutionGroupRows tr').count(),1);assert.match(await p.locator('#institutionGroupRows').innerText(),/115 포인트/);
 for(const [selector,cols] of [['#itTimeline .it-table',5],['#institutionGroupSummary .institution-summary-scroll',9]]){
  const box=p.locator(selector);assert.equal(await box.getAttribute('role'),'region');assert.equal(await box.getAttribute('tabindex'),'0');assert.ok(await box.getAttribute('aria-label'));assert.equal(await box.locator('thead th').count(),cols);
  const before=await box.locator('tbody').innerText();await box.focus();assert.equal(await box.evaluate(x=>document.activeElement===x),true);
  const sizes=await box.evaluate(x=>({font:parseFloat(getComputedStyle(x.querySelector('table')).fontSize),client:x.clientWidth,scroll:x.scrollWidth}));
  if(width<650){assert.ok(sizes.font>=16);assert.ok(sizes.scroll>sizes.client);await box.evaluate(x=>x.scrollLeft=x.scrollWidth);assert.ok(await box.evaluate(x=>x.scrollLeft>0));}
  assert.equal(await box.locator('tbody').innerText(),before);
 }
 const button=p.locator('#itRows .it-detail-button').first();assert.ok(await button.count());if(width<650){const a=await button.evaluate(x=>({font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height}));assert.ok(a.font>=17&&a.height>=48);}
 await button.click();assert.match(await p.locator('#itDetail').innerText(),/fixture [AB]/i);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#institutionConsent').uncheck();assert.equal(await p.locator('#itRows tr').count(),0);assert.equal(await p.locator('#institutionGroupRows tr').count(),0);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
