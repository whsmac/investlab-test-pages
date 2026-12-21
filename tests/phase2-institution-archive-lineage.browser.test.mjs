import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const p={id:'a',groupId:'g',institution:'Synthetic',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-12-31',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'synthetic'};
const a={id:'v1',kind:'statement',previousId:null,revisionType:'initial-supplied',recordedAt:'2024-01-02T00:00:00Z',reference:'fixture',payload:p};
const b={...a,id:'v2',previousId:'v1',revisionType:'declared-revision',recordedAt:'2024-03-02T00:00:00Z',payload:{...p,id:'b',publishedAt:'2024-03-01T12:00:00Z',value:110}};
const c={...a,id:'v3',recordedAt:'2024-03-03T00:00:00Z',payload:{...b.payload,id:'other',publishedAt:'2024-03-01T21:00:00+09:00',value:115}};
test('898 local statement chain collision stays visible and clears with consent at desktop/mobile widths',async()=>{
const browser=await chromium.launch(),root=path.resolve('.'),origin='https://research.invalid';
try{for(const width of [1280,390,320]){const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const outside=[],errors=[];await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET'){outside.push(u.href);return route.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'missing'});}});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/institution-outlook.html');await page.locator('#institutionTab').selectOption('comparison');await page.locator('#institutionArchivePanel > details > summary').click();await page.locator('#iaConsent').check();
 await page.locator('#iaFile').setInputFiles({name:'synthetic-statements.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_ARCHIVE_LOCAL_V1',entries:[a,b,c]}))});
 await page.waitForFunction(()=>document.querySelector('#iaStatus').textContent.includes('보존 이력 3건'));assert.equal(await page.locator('#iaResults article').count(),2);
 assert.match(await page.locator('[data-archive-lineage="v1"]').innerText(),/별도 계보 2개 · v1, v3 · 동일 발표시각 중복 1건/);
 assert.match(await page.locator('[data-archive-lineage-slot]').first().innerText(),/v2 \(발표 b\), v3 \(발표 other\)/);
 await page.locator('#iaSearch').fill('v3');assert.equal(await page.locator('#iaResults article').count(),1);assert.match(await page.locator('[data-archive-lineage="v3"]').innerText(),/자동 병합 없음/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);await page.locator('#iaConsent').uncheck();assert.equal(await page.locator('[data-archive-lineage]').count(),0);assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
}finally{await context.close();}}}finally{await browser.close();}
});