import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve('.'),origin='https://research.invalid';
const destinations=[
 ['market-research-overview.html','시장 종합현황'],['pattern-research.html','과거 유사패턴 연구'],
 ['long-risk-research.html','시장 구조·중장기 전망'],['market-inflection-research.html','시장 주요 이벤트 연구'],
 ['model-review.html','예측성과·자료 관리'],['knowledge-center.html','공동 투자 지식센터'],
 ['institution-outlook.html','기관 전망·투자동향']];
test('seven actual navigation destinations, active label, touch size and legacy briefing link',async()=>{
 const browser=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();
 const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();
 try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/'+destinations[0][0]); 
 for(let i=0;i<destinations.length;i++){
 const [file,label]=destinations[i],nav=p.locator('nav.phase2-nav');
 assert.equal(new URL(p.url()).pathname,'/'+file);
 assert.equal(await p.locator('h1').innerText(),label);
 if(file==='pattern-research.html'){const purpose=p.locator('#patternResearchPurpose');assert.equal(await p.title(),'INVESTLAB | 과거 유사패턴 연구');assert.equal(await purpose.isVisible(),true);assert.equal(await purpose.innerText(),'과거와 현재의 시장 흐름을 비교하고 패턴이 반복되는 원인과 이후 주가 움직임을 연구합니다. 반복 여부와 원인은 검증할 연구가설이며, 미래 주가의 반복을 전제하지 않습니다.');assert.match(await p.locator('#patternFormation > p').first().innerText(),/검증할 연구가설/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);}
 assert.equal(await nav.locator('a').count(),7);
 assert.equal(await nav.locator('a[aria-current="page"]').count(),1);
 assert.equal(await nav.locator('a[aria-current="page"]').getAttribute('href'),file);
 assert.deepEqual(await nav.locator('a').allTextContents(),destinations.map(([,s],j)=>String(j+8).padStart(2,'0')+'. '+s));
 assert.ok(await nav.locator('a').evaluateAll(as=>as.every(a=>a.getBoundingClientRect().height>=44)));
 assert.ok(await nav.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'navigation horizontal overflow: '+file);
 if(i===0){assert.equal(await p.locator('#marketRiskState').innerText(),'판단 보류');assert.equal(await p.locator('#chartNDX svg').count(),0);}
 // Common alert entry uses the same synthetic controller on every actual module.
 const before=await p.evaluate(()=>JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()]));
 await p.locator('#commonAlertOpen').click();
 await p.locator('#commonAlertDialog').waitFor({state:'visible'});
 await p.locator('#caStart').click();
 await p.waitForFunction(()=>document.querySelector('#caInfo')?.textContent.includes('미확인 0건'));
 assert.equal(await p.locator('#caDailyPopup').count(),0);
 await p.locator('#commonAlertDialog > button').filter({hasText:'닫기'}).click();
 await p.locator('#commonAlertDialog').waitFor({state:'detached'});
 assert.equal(await p.evaluate(()=>JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])),before);
 const next=destinations[(i+1)%destinations.length][0];
 await Promise.all([p.waitForURL(origin+'/'+next),nav.locator('a[href="'+next+'"]').click()]);
 }
 const headline=p.locator('#dailyHeadlines a[href="knowledge-center.html#knowledgeBriefing"]').first();
 assert.ok(await headline.count());
 await Promise.all([p.waitForURL(origin+'/knowledge-center.html#knowledgeBriefing'),headline.click()]);
 assert.equal(await p.locator('#knowledgeBriefing').count(),1);
 await p.goto(origin+'/news-briefing.html');
 await Promise.all([p.waitForURL(origin+'/knowledge-center.html#knowledgeBriefing'),p.locator('a[href="knowledge-center.html#knowledgeBriefing"]').click()]);
 assert.equal(await p.locator('#knowledgeBriefing').count(),1);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await browser.close();}
});
