import './phase2-reading-preference.test.mjs';
import './phase2-chart-coverage.test.mjs';
import './phase2-mobile-research-readability.browser.test.mjs';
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
 const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<=650,serviceWorkers:'block'});try{
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();
 const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();
 try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/'+destinations[0][0]); 
 for(let i=0;i<destinations.length;i++){
 const [file,label]=destinations[i],nav=p.locator('nav.phase2-nav');
 assert.equal(new URL(p.url()).pathname,'/'+file);
 assert.equal(await p.locator('h1').innerText(),label);
 if(file==='pattern-research.html'||file==='long-risk-research.html'){
  const names=p.locator('#lcModelNames');
  assert.equal(await names.textContent(),'기술적 분석 (A) · 거시경제 결합 (B) · 파동 분석 결합 (C) · 종합 분석 (D)');
  assert.equal(await names.evaluate(n=>n.previousElementSibling.tagName),'H2');
 }
 // Include unopened panels. Check displayed names separately from the submitted values.
 const indexOptions=await p.locator('select option[value="NDX"],select option[value="SPX"]').evaluateAll(nodes=>
  nodes.map(o=>[o.parentElement.id,o.value,o.label.trim()]));
 for(const [id,code,title] of indexOptions){
  assert.ok(title.includes(code==='NDX'?'나스닥100':'S&P500'),file+' '+width+'px '+id+' '+title);
 }
 if(file==='market-inflection-research.html'){
  assert.equal(await p.locator('#edLevStatus').textContent(),'나스닥100 (NDX)·TQQQ 자료 미연결');
  assert.match(await p.locator('label').filter({has:p.locator('#edLevFile')}).textContent(),/나스닥100 .*INVESTLAB_NDX_TQQQ_LOCAL_V1/);
 }
 if(file==='market-inflection-research.html')assert.equal(await p.title(),'INVESTLAB | 시장 주요 이벤트 연구');
 if(file==='market-research-overview.html')assert.equal(await p.locator('a[href="market-inflection-research.html"]').filter({hasText:/^시장 주요 이벤트 연구$/}).count(),1);
 if(file==='pattern-research.html'){const purpose=p.locator('#patternResearchPurpose');assert.equal(await p.title(),'INVESTLAB | 과거 유사패턴 연구');assert.equal(await purpose.isVisible(),true);assert.equal(await purpose.innerText(),'과거와 현재의 시장 흐름을 비교하고 패턴이 반복되는 원인과 이후 주가 움직임을 연구합니다. 반복 여부와 원인은 검증할 연구가설이며, 미래 주가의 반복을 전제하지 않습니다.');assert.match(await p.locator('#patternFormation > p').first().innerText(),/검증할 연구가설/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);}
 if(file==='long-risk-research.html'){
 const core=p.locator('#longCoreNav');assert.equal(await core.isVisible(),true);assert.equal(await core.locator('a').count(),5);assert.ok(await core.locator('a').evaluateAll(items=>items.every(e=>e.getBoundingClientRect().height>=44)));assert.equal(await core.evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
 for(const id of ['longScenario','regimeReview','portfolioPaths','quarterlyDiscussion']){await core.locator('a[href="#'+id+'"]').click();assert.equal(new URL(p.url()).hash,'#'+id);assert.equal(await p.locator('#'+id).isVisible(),true);}
 assert.equal(await p.locator('#portfolioPaths > details').evaluate(e=>e.open),true);assert.equal(await p.locator('#quarterlyDiscussion').evaluate(e=>e.open),true);assert.ok(await p.locator('#qpPublic h3').count());assert.equal(await p.locator('#qpConsent').isChecked(),false);
 await core.locator('a[href="institution-outlook.html#institutionHistory"]').click();await p.waitForURL(origin+'/institution-outlook.html#institutionHistory');assert.equal(await p.locator('#institutionHistory').isVisible(),true);assert.equal(await p.locator('#institutionConsent').isChecked(),false);
 await p.goto(origin+'/'+file);assert.match(await p.locator('#longResearchPurpose').innerText(),/매일.*주간·월간·분기별/);
 }
 const menu=p.locator('.phase2-menu'),content=p.locator('.phase2-content'),investment=menu.locator('.phase2-investment-menu');
 if(file==='market-inflection-research.html'){
 const toggle=p.locator('#eventMarketMenuToggle');if(width<=650){
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await nav.isHidden(),true);assert.ok((await toggle.boundingBox()).height>=48);
 await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.equal(await nav.isVisible(),true);
 const links=await nav.locator('a').evaluateAll(nodes=>nodes.map(n=>({x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y,w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})));
 assert.equal(links.length,7);assert.ok(links.every((a,i)=>a.w>=44&&a.h>=44&&Math.abs(a.x-links[0].x)<2&&(!i||a.y>links[i-1].y)));
 await toggle.click();assert.equal(await nav.isHidden(),true);await toggle.click();
 assert.equal(await p.locator('#edIndex').evaluate(el=>getComputedStyle(el.closest('.ed-controls')).gridTemplateColumns.split(' ').length),1);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }else{assert.equal(await toggle.isHidden(),true);assert.equal(await nav.isVisible(),true);}
 }

 // Inspect native disclosures without loading a file or confirming consent.
 const summaries=content.locator('details > summary:visible');
 const sizes=await summaries.evaluateAll(nodes=>nodes.map(n=>({
  label:n.textContent.slice(0,40),height:n.getBoundingClientRect().height,font:parseFloat(getComputedStyle(n).fontSize)
 })));
 assert.ok(sizes.length,file+' visible details');
 for(const item of sizes){
  assert.ok(item.height>=(width<=650?48:44),file+' '+width+' '+JSON.stringify(item));
  if(width<=650)assert.ok(item.font>=17,file+' '+width+' '+JSON.stringify(item));
 }
 // Keep the same node across layout changes caused by opening details.
 const summary=await summaries.first().elementHandle();
 const isOpen=()=>summary.evaluate(n=>n.parentElement.open);
 const initial=await isOpen();
 // Test each input method independently. Await the native toggle event before
 // the next action, including on views that populate details as they open.
 async function toggle(method,expected){
  await summary.evaluate(node=>{
   node.parentElement.addEventListener('toggle',()=>{node.dataset.testToggled='yes';},{once:true});
   delete node.dataset.testToggled;
  });
  if(method==='touch')await summary.tap();
  else{await summary.focus();await p.keyboard.press(method);}
  await p.waitForFunction(node=>node.dataset.testToggled==='yes',summary,{timeout:3000})
   .catch(()=>assert.fail(file+' '+width+' '+method+' did not toggle '+sizes[0].label));
  await summary.evaluate(node=>{delete node.dataset.testToggled;});
  assert.equal(await isOpen(),expected,file+' '+width+' '+method);
 }
 await toggle('Enter',!initial);
 await toggle('Space',initial);
 assert.equal(await summary.evaluate(n=>n===document.activeElement&&getComputedStyle(n).outlineStyle!=='none'),true,file+' focus');
 if(width<=650){
  await toggle('touch',!initial);
  await toggle('touch',initial);
 }
 assert.equal(await menu.locator('.phase2-menu-title').innerText(),'시장예측');
 assert.equal(await nav.getAttribute('aria-label'),'시장예측 메뉴');
 assert.equal(await investment.locator('summary').innerText(),'투자관리');
 assert.equal(await investment.getAttribute('open'),null);
 await investment.locator('summary').click();
 assert.deepEqual(await investment.locator('nav a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),['index.html','my-portfolio.html','investment-performance.html','virtual-trade-simulator.html','investment-strategy-tracker.html','company-investment-analysis.html','market-trends.html','pilot-ledger.html','data-management.html']);
 assert.ok(await investment.locator('nav a').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)));
 await investment.locator('summary').click();
 const mb=await menu.boundingBox(),cb=await content.boundingBox();assert.ok(mb&&cb);
 if(width>=1100)assert.ok(mb.x+mb.width<=cb.x+1,'desktop left menu '+file);
 else assert.ok(mb.y+mb.height<=cb.y+1,'mobile menu above content '+file);
 assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'menu overflow '+file);
 assert.equal(await nav.locator('a').count(),7);
 assert.equal(await nav.locator('a[aria-current="page"]').count(),1);
 assert.equal(await nav.locator('a[aria-current="page"]').getAttribute('href'),file);
 assert.deepEqual(await nav.locator('a').allTextContents(),destinations.map(([,s],j)=>String(j+8).padStart(2,'0')+'. '+s));
 assert.ok(await nav.locator('a').evaluateAll(as=>as.every(a=>a.getBoundingClientRect().height>=44)));
 assert.ok(await nav.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'navigation horizontal overflow: '+file);
 if(i===0){assert.equal(await p.locator('#marketRiskState').innerText(),'판단 보류');assert.equal(await p.locator('#chartNDX svg').count(),0);}
 // 10. Navigate without opening research tools, altering consent or changing routes.
 const jump=menu.locator('.phase2-jump'),finder=p.locator('dialog.phase2-finder');
 const openFinder=jump.locator('button').last();
 const navState=()=>p.evaluate(()=>({
  url:location.href,
  open:[...document.querySelectorAll('.phase2-content details')].map(d=>d.open),
  consent:[...document.querySelectorAll('.phase2-content input[type=checkbox]')].map(n=>n.checked)
 }));
 const prior=await navState();
 assert.ok(await jump.locator('button').evaluateAll(ns=>ns.length===2&&ns.every(n=>n.getBoundingClientRect().height>=48&&parseFloat(getComputedStyle(n).fontSize)>=17)));
 await jump.locator('button').first().click();
 assert.ok(await content.locator('h1').evaluate(n=>n===document.activeElement));
 if(width===320)await openFinder.tap();else await openFinder.click();
 const field=finder.locator('input'),hits=finder.locator('.phase2-finder-list button');
 assert.ok(await field.evaluate(n=>document.activeElement===n));
 assert.ok(await hits.count()>0,file+' section targets');
 assert.ok(await finder.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().width<=innerWidth),file);
 const target=await hits.first().innerText();
 await field.fill('NO_SUCH_SECTION_2768');
 assert.equal(await hits.count(),0);
 await field.fill(target.replace(/\s+/g,''));
 await field.press('ArrowDown');
 assert.ok(await hits.first().evaluate(n=>document.activeElement===n));
 await hits.first().press('Enter');
 assert.equal(await finder.count(),0);
 assert.equal(await p.evaluate(()=>document.activeElement.innerText.trim().replace(/\s+/g,' ')),target);
 await openFinder.click();
 await field.press('Escape');
 await finder.waitFor({state:'detached'});
 assert.ok(await openFinder.evaluate(n=>n===document.activeElement));
 assert.deepEqual(await navState(),prior);
 // Actual visible subsection title was omitted by the old h2-only finder.
 // A heading replaced while the dialog is open must not receive stale focus.
 if(file==='market-research-overview.html'&&width===390){
  await openFinder.click();
  await field.fill('과거 관측');
  const sub=hits.filter({hasText:/^과거 관측$/});
  assert.equal(await sub.count(),1);
  await sub.press('Enter');
  assert.equal(await finder.count(),0);
  assert.equal(await p.evaluate(()=>document.activeElement.tagName+':'+document.activeElement.textContent),'H3:과거 관측');
  await openFinder.click();
  await field.fill('과거 관측');
  const actual=p.locator('h3').filter({hasText:/^과거 관측$/});
  await actual.evaluate(n=>{const replacement=n.cloneNode(true);replacement.textContent='합성 변경 제목';n.replaceWith(replacement);});
  await sub.click();
  assert.equal(await hits.count(),0);
  assert.equal(await field.evaluate(n=>n===document.activeElement),true);
  await field.fill('합성 변경 제목');
  assert.equal(await hits.count(),1);
  await field.press('Enter');
  assert.equal(await p.evaluate(()=>document.activeElement.textContent),'합성 변경 제목');
  await p.locator('h3').filter({hasText:/^합성 변경 제목$/}).evaluate(n=>{n.textContent='과거 관측';});
  assert.deepEqual(await navState(),prior);
 }
 // Input navigation must not click, change selections, or expose typed values.
 const inputs=()=>content.locator('select,input,textarea').evaluateAll(ns=>ns.map(n=>n.value));
 const originalValues=await inputs();
 await openFinder.click();
 if(file==='long-risk-research.html'&&await p.locator('#rgTicker').evaluate(n=>n.closest('details:not([open])')!==null)){
  assert.equal(await finder.locator('[data-field="rgTicker"]').count(),0);
 }
 const only=finder.locator('.phase2-fields-only');
 if(await only.isVisible()){
  await only.click();
  assert.equal(await only.getAttribute('aria-pressed'),'true');
  assert.ok(await hits.count()>0,file);
  assert.ok(await hits.evaluateAll(ns=>ns.every(n=>{
   const el=document.getElementById(n.dataset.field);
   return el?.matches('select,textarea,input[type=date],input[type=search]')&&!el.closest('details:not([open])')&&!el.matches(':disabled,[readonly]')&&el.getClientRects().length;
  })),file);
  await field.press('ArrowDown');await hits.first().press('End');
  assert.ok(await hits.last().evaluate(n=>n===document.activeElement));
  await hits.last().press('Home');await hits.first().press('ArrowUp');
  assert.ok(await field.evaluate(n=>n===document.activeElement));
  const firstId=await hits.first().getAttribute('data-field');
  if(file==='knowledge-center.html'){
   await field.fill('간편등록 연구내용');
   assert.equal(await hits.count(),1);
   await field.press('Enter');
   assert.equal(await p.evaluate(()=>document.activeElement.id),'quickDraftBody');
  }else{
   if(width===320)await hits.first().tap();else await hits.first().click();
   assert.equal(await p.evaluate(()=>document.activeElement.id),firstId);
  }
  assert.equal(await finder.count(),0);
 }else{
  assert.equal(await finder.locator('button[data-field]').count(),0);
  await field.press('Escape');await finder.waitFor({state:'detached'});
 }
 assert.deepEqual(await inputs(),originalValues,file);
 assert.deepEqual(await navState(),prior,file);
 // Common alert entry uses the same synthetic controller on every actual module.
 const before=await p.evaluate(()=>JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()]));
 const destinationsByPage={
  'pattern-research.html':['caRegimeContext'],'long-risk-research.html':['caRegimeContext'],
  'market-inflection-research.html':['caEventReview','caRegimeContext'],
  'model-review.html':['caForecastChanges'],'knowledge-center.html':['caScheduledEvents']
 };
 const links=p.locator('[data-alert-review]');
 assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(n=>n.dataset.alertReview)),destinationsByPage[file]??[]);
 for(const id of destinationsByPage[file]??[]){
  const shortcut=p.locator('[data-alert-review="'+id+'"]');
  assert.ok(await shortcut.isVisible(),file+' '+id);
  const rect=await shortcut.boundingBox();
  assert.ok(rect.height>=(width<=650?48:44),file+' '+id+' '+width+'px '+JSON.stringify(rect));
  await shortcut.click();
  const dialog=p.locator('#commonAlertDialog');
  assert.equal(await dialog.locator('details[open]').first().getAttribute('id'),id);
  assert.ok(await dialog.locator('#'+id+' > summary').evaluate(n=>n===document.activeElement));
  assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),0);
  assert.equal(await dialog.locator('#caDailyPopup').count(),0);
  await dialog.locator('#caReviewBack').click();
  await dialog.waitFor({state:'detached'});
  assert.ok(await shortcut.evaluate(n=>n===document.activeElement));
 }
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


test('10 common range cancels gestures across portrait and landscape without losing zoom history',async()=>{
 const browser=await chromium.launch();
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'});
   const f=path.resolve(root,u.pathname.slice(1));
   if(!f.startsWith(root+path.sep)||!f.endsWith('.mjs'))return route.abort();
   return route.fulfill({contentType:'text/javascript',body:await readFile(f)});
  });
  const page=await ctx.newPage();await page.goto(origin+'/');
  await page.evaluate(async()=>{
   const {calendarRangeRows,mountEventRange}=await import('./src/ui/phase2-event-range-chart.mjs');
   mountEventRange(document.querySelector('main'),calendarRangeRows('2025-01-01','2025-01-31'),[],{},{
    renderChart:(surface,shown)=>{surface.style.height='100px';surface.textContent=shown.length+' days';}
   });
  });
  const surface=page.locator('.event-range-surface');
  const hit=name=>page.getByRole('button',{name,exact:true}).tap();
  const current=()=>page.locator('input[type=range]').getAttribute('aria-valuetext');
  const contact=(type,pointerId,clientX)=>surface.dispatchEvent(type,{pointerType:'touch',pointerId,clientX,clientY:40,button:0});
  const full=await current();
  await hit('확대 +');await hit('그래프 조작 켜기');
  const initial=await current();assert.notEqual(initial,full);
  await contact('pointerdown',1,260);
  await page.setViewportSize({width:844,height:390});
  await contact('pointerup',1,10);assert.equal(await current(),initial);
  await contact('pointerdown',1,30);await contact('pointerdown',2,150);
  await page.setViewportSize({width:390,height:844});
  await contact('pointerup',2,330);await contact('pointerup',1,30);
  assert.equal(await current(),initial);
  await hit('구간 되돌리기');assert.equal(await current(),full);
  await hit('구간 다시 실행');assert.equal(await current(),initial);
  await contact('pointerdown',1,260);
  await surface.evaluate(el=>el.style.height='160px');
  await contact('pointerup',1,90);
  assert.notEqual(await current(),initial);
 }finally{await browser.close();}
});
