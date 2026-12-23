import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
const html=await readFile('long-risk-research.html','utf8');
const section=html.slice(html.indexOf('<section id="portfolioPaths">'),html.indexOf('<details id="allocationStrategies">'))+'</details></section>';
for(const width of [1280,390,320])test('885 basic path fee panel '+width,async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://offline.test/**',async route=>{
  const p=new URL(route.request().url()).pathname;
  if(p==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>.wave-scroll{overflow-x:auto}input{max-width:100%;box-sizing:border-box}</style><select id="lsTicker"><option>NDX</option></select><input id="lsDate" type="date" value="2024-01-31"><select id="lsHorizon"><option>3</option></select><button id="lsClear">clear</button>'+section+'<script type="module" src="/src/ui/phase2-portfolio-paths-panel.mjs"></script>'});
  if(/^\/src\/(ui|analysis)\/[a-z0-9-]+\.mjs$/.test(p))return route.fulfill({contentType:'application/javascript',body:await readFile('.'+p,'utf8')});
  return route.abort();
 });
 await page.goto('http://offline.test/');await page.locator('#ppPlan0').waitFor({state:'attached'});
 await page.locator('#portfolioPaths>details>summary').click();
 for(const [id,v] of Object.entries({ppGrowth:600,ppDefensive:100,ppLeveraged:100,ppCash:200,ppFloor:100,ppGoal:5,ppLimit:30,ppPlan0:50,ppPlan1:50,ppPlan2:0,ppFeePct:2}))await page.locator('#'+id).fill(String(v));
 await page.locator('#ppPaths details').evaluateAll(ds=>ds.forEach(d=>d.open=true));
 for(const s of ['optimistic','base','pessimistic'])for(let i=0;i<3;i++)for(const a of ['growth','defensive','leveraged'])await page.locator('#pp-'+s+'-'+i+'-'+a).fill('0');
 await page.locator('#ppRun').click();assert.match(await page.locator('#ppOutput').innerText(),/가상 매매비용 2%/);assert.match(await page.locator('#ppOutput').innerText(),/전체 비용 원/);assert.equal(await page.locator('#ppOutput table').first().locator('tbody tr').count(),9);
 await page.locator('#ppFeePct').fill('6');assert.equal(await page.locator('#ppOutput').innerText(),'');await page.locator('#ppRun').click();assert.match(await page.locator('#ppStatus').innerText(),/계산 보류/);
 await page.locator('#ppFeePct').fill('');await page.locator('#ppRun').click();assert.match(await page.locator('#ppOutput').innerText(),/매매비용 미반영/);assert.doesNotMatch(await page.locator('#ppOutput').innerText(),/전체 비용 원/);
 await page.locator('#ppClear').click();assert.equal(await page.locator('#ppOutput').innerText(),'');assert.equal(await page.locator('#ppFeePct').inputValue(),'');assert.deepEqual(errors,[]);
 await page.locator('#ppPositions summary').click();
 const input=page.locator('#ppPositionText'),amount=page.locator('#ppGrowth');
 await input.fill('기준일,자산군,구분코드,평가액원\n2024-01-31,성장,A,700\n2024-01-31,현금,B,300');
 await page.locator('#ppApplyPositions').click();
 assert.equal(await input.inputValue(),'');
 assert.equal(await amount.inputValue(),'700');
 assert.equal(await amount.isEditable(),false);
 await page.locator('#lsDate').fill('2024-02-01');
 assert.equal(await amount.inputValue(),'');
 assert.equal(await amount.isEditable(),true);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
