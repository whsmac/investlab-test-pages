import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const html=await readFile('long-risk-research.html','utf8');
const start=html.indexOf('<section id="portfolioPaths">');
const section=html.slice(start,html.indexOf('</section>',start)+10);
for(const width of [1280,390,320])test('991 strategy replay '+width,async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
 const page=await browser.newPage({viewport:{width,height:900}});
 page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),p=u.pathname;
  if(u.origin!=='http://offline.test')return route.abort();
  if(p==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>.wave-scroll{overflow-x:auto}input{max-width:100%;box-sizing:border-box}</style><select id="lsTicker"><option>NDX</option></select><input id="lsDate" type="date" value="2024-01-31"><select id="lsHorizon"><option>3</option></select><button id="lsClear">clear</button>'+section+'<script type="module" src="/src/ui/phase2-allocation-strategies-panel.mjs"></script>'});
  if(/^\/src\/[a-z-]+\/[a-zA-Z0-9._-]+\.mjs$/.test(p))return route.fulfill({contentType:'application/javascript',body:await readFile('.'+p,'utf8')});
  return route.abort();
 });
 await page.goto('http://offline.test/');
 await page.locator('#arRun').waitFor({state:'attached'});
 await page.locator('details').evaluateAll(ds=>ds.forEach(d=>d.open=true));
 const rows=Array.from({length:100},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:i===20?60:100}));
 const data={series:{NDX:{rows},SPX:{rows},TQQQ:{rows}}};
 await page.locator('#arHistory').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 for(const [id,x] of Object.entries({arDate:'2024-01-01',ppGrowth:600,ppDefensive:100,ppLeveraged:100,ppCash:200,ppFloor:50,ppGoal:10,ppLimit:30,asFixed:20,asLow:10,asNeutral:20,asHigh:40,asDip1:10,asDip2:20,asGrowth:40,asDefensive:30,asLeveraged:10,asCash:20,asFeePct:0}))await page.locator('#'+id).fill(String(x));
 await page.locator('#arRun').click();
 await page.waitForFunction(()=>document.querySelector('#arOutput').textContent.length>0);
 assert.equal(await page.locator('#arOutput tbody tr').count(),6,await page.locator('#arOutput').innerText());
 assert.match(await page.locator('#arOutput tbody tr').first().innerText(),/2024-01-21.*초과/);
 await page.selectOption('#arSort','cash');
 await page.selectOption('#arCompare','periodic');
 assert.equal(await page.locator('#arChart svg').count(),1);
 assert.match(await page.locator('#arChart').innerText(),/정기 리밸런싱/);
 await page.locator('#asLow').fill('5');
 assert.equal(await page.locator('#arOutput').innerText(),'');
 await page.locator('#ppPaths input').evaluateAll(items=>items.forEach(x=>x.value=x.id.includes('optimistic')?'20':x.id.includes('pessimistic')?'-20':'0'));
 await page.locator('#asRun').click();
 assert.equal(await page.locator('#asTradeoff tbody tr').count(),15,await page.locator('#asStatus').innerText());
 assert.match(await page.locator('#asTradeoff').innerText(),/비용 반영 0%/);
 await page.locator('#asClear').click();
 assert.equal(await page.locator('#arHistory').inputValue(),'');
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
