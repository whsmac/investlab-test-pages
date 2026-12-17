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
 const graph=p.locator('#itChart .it-chart-viewport');assert.equal(await graph.getAttribute('role'),'region');assert.equal(await graph.getAttribute('tabindex'),'0');await graph.focus();assert.equal(await graph.evaluate(x=>document.activeElement===x),true);const graphSize=await graph.evaluate(x=>({client:x.clientWidth,scroll:x.scrollWidth,svg:x.querySelector('svg').getBoundingClientRect().width}));if(width<650){assert.ok(graphSize.svg>=576);assert.ok(graphSize.scroll>graphSize.client);await graph.evaluate(x=>x.scrollLeft=x.scrollWidth);assert.ok(await graph.evaluate(x=>x.scrollLeft>0));assert.equal(await p.locator('#itChart .institution-scroll-hint').isVisible(),true);}assert.equal(await p.locator('#itRows tr').count(),2);assert.equal(await p.locator('#itRows .it-detail-button').count(),2);assert.match(await p.locator('#itRows').innerText(),/2098-06-28/);assert.equal(await p.locator('#institutionGroupRows tr').count(),1);assert.match(await p.locator('#institutionGroupRows').innerText(),/115 포인트/);
 for(const [selector,cols] of [['#itTimeline .it-table',5],['#institutionGroupSummary .institution-summary-scroll',9]]){
  const box=p.locator(selector);assert.equal(await box.getAttribute('role'),'region');assert.equal(await box.getAttribute('tabindex'),'0');assert.ok(await box.getAttribute('aria-label'));assert.equal(await box.locator('thead th').count(),cols);
  const before=await box.locator('tbody').innerText();await box.focus();assert.equal(await box.evaluate(x=>document.activeElement===x),true);
  const sizes=await box.evaluate(x=>({font:parseFloat(getComputedStyle(x.querySelector('table')).fontSize),client:x.clientWidth,scroll:x.scrollWidth}));
  if(width<650){assert.ok(sizes.font>=16);assert.ok(sizes.scroll>sizes.client);await box.evaluate(x=>x.scrollLeft=x.scrollWidth);assert.ok(await box.evaluate(x=>x.scrollLeft>0));}
  assert.equal(await box.locator('tbody').innerText(),before);
 }
 const button=p.locator('#itRows .it-detail-button').first();assert.ok(await button.count());if(width<650){const a=await button.evaluate(x=>({font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height}));assert.ok(a.font>=17&&a.height>=48);}
 await button.click();assert.match(await p.locator('#itDetail').innerText(),/fixture [AB]/i);const selectedId=await button.evaluate(n=>n.closest('tr').dataset.itRow);assert.equal(await p.locator('#itDetail').getAttribute('data-it-detail-id'),selectedId);assert.equal(await p.locator('[data-it-target="'+selectedId+'"]').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#itRows .it-row-selected').count(),1);assert.equal(await button.getAttribute('aria-pressed'),'true');const ids=await p.locator('[data-it-target]').evaluateAll(nodes=>nodes.map(n=>n.dataset.itTarget));const otherId=ids.find(id=>id!==selectedId);const point=p.locator('[data-it-target="'+otherId+'"]');await point.focus();await point.press('Enter');assert.equal(await p.locator('#itDetail').getAttribute('data-it-detail-id'),otherId);assert.equal(await p.locator('[data-it-row="'+otherId+'"] button').getAttribute('aria-pressed'),'true');assert.equal(await button.getAttribute('aria-pressed'),'false');assert.equal(await p.locator('[data-it-target][aria-pressed=true]').count(),1);await p.locator('#itNone').click();assert.equal(await p.locator('#itDetail').getAttribute('data-it-detail-id'),null);assert.equal(await p.locator('#itRows .it-row-selected').count(),0);await p.locator('#itAll').click();assert.equal(await p.locator('[data-it-target][aria-pressed=true]').count(),0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#institutionConsent').uncheck();assert.equal(await p.locator('#itRows tr').count(),0);assert.equal(await p.locator('#institutionGroupRows tr').count(),0);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});

test('27-6 revision chart displays comparable changes and units, not first or ambiguous comparisons',async()=>{
 const browser=await chromium.launch();try{for(const width of [320,390,1280]){
 const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await context.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const file=path.resolve(root,u.pathname.slice(1));if(!file.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 const entry=(id,day,value)=>({...a,id,publishedAt:'2024-01-'+String(day).padStart(2,'0')+'T12:00:00Z',value});
 const sample=[entry('first',1,100),entry('up',2,110),entry('down',3,105),entry('same',4,105),entry('amb-a',5,111),entry('amb-b',5,112),entry('after-amb',6,115),entry('again',7,120)];
 const pct=[entry('pct-first',1,10),entry('pct-up',2,12.5),entry('pct-down',3,9)].map(x=>({...x,unit:'return_pct',baseDate:'2023-12-29',baseValue:100}));
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'synthetic-revisions.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[...sample,...pct]}))});
 await p.locator('#institutionGroupSummary').waitFor({state:'visible'});await p.locator('#institutionGraphMode').selectOption('revision');
 const chart=p.locator('#institutionHistoryRows .institution-revision-chart');await chart.waitFor({state:'visible'});
 assert.equal(await chart.locator('[data-revision-point]').count(),8);
 assert.deepEqual(await chart.locator('[data-revision-value]').evaluateAll(ns=>ns.map(n=>[n.dataset.revisionValue,n.textContent])),sample.map(x=>[x.id,x.value+' 포인트']));
 assert.equal(await chart.locator('[data-revision-value="amb-a"]').getAttribute('fill'),'#f38b9e');
 assert.deepEqual(await chart.locator('[data-revision-change]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.revisionChange,n.textContent])),[['up','+10 포인트'],['down','-5 포인트'],['same','0 포인트'],['again','+5 포인트']]);
 assert.equal(await chart.locator('[data-revision-point="amb-a"]').getAttribute('cx'),await chart.locator('[data-revision-point="amb-b"]').getAttribute('cx'));
 assert.equal(await chart.getAttribute('tabindex'),'0');
 if(width<=390){assert.ok(await chart.evaluate(x=>x.scrollWidth>x.clientWidth));await chart.evaluate(x=>x.scrollLeft=x.scrollWidth);assert.ok(await chart.evaluate(x=>x.scrollLeft>0));}
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#institutionUnit').selectOption('return_pct');assert.deepEqual(await chart.locator('[data-revision-change]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.revisionChange,n.textContent])),[['pct-up','+2.5%p'],['pct-down','-3.5%p']]);
 assert.deepEqual(await chart.locator('[data-revision-value]').evaluateAll(ns=>ns.map(n=>[n.dataset.revisionValue,n.textContent])),[['pct-first','10%'],['pct-up','12.5%'],['pct-down','9%']]);assert.match(await p.locator('#institutionHistoryRows').innerText(),/원발표 수익률 기준: 2023-12-29 · 100 포인트 · 독립 검증 전/);
 await p.locator('#institutionConsent').uncheck();assert.equal(await chart.count(),0);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 }finally{await context.close();}}}finally{await browser.close();}
});

test('27-8 convert the same statement on an exact common prior close, keep original and block unavailable bases',async()=>{
 const browser=await chromium.launch();try{for(const width of [320,390,1280]){
 const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await context.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const file=path.resolve(root,u.pathname.slice(1));if(!file.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 const pct={...a,id:'pct',unit:'return_pct',value:20,baseDate:'2023-12-29',baseValue:100};
 const sample=[{...a,id:'point',value:120},pct,{...pct,id:'unmatched',baseValue:99},{...pct,id:'missing',baseDate:null,baseValue:null},{...pct,id:'same-day',baseDate:'2024-01-01'}];
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'synthetic-conversions.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:sample}))});
 await p.locator('#institutionGroupSummary').waitFor({state:'visible'});const section=p.locator('#institutionUnitConversion');assert.equal(await section.isHidden(),true);
 await p.locator('#institutionActualDetails summary').click();await p.locator('#institutionActualConsent').check();await p.locator('#institutionActualSource').fill('synthetic fixture');await p.locator('#institutionActualFile').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n2023-12-28,80\n2023-12-29,100\n2024-01-01,100\n')});
 await section.waitFor({state:'visible'});await p.locator('#institutionConversionDate').fill('2023-12-28');
 const at=id=>section.locator('[data-conversion-id="'+id+'"]'),v=id=>at(id).locator('[data-conversion-value]');
 assert.equal(await v('point').innerText(),'원발표 목표지수 120 포인트');assert.equal(await v('pct').innerText(),'로컬 환산 120 포인트');assert.match(await at('pct').innerText(),/원발표 20%/);assert.match(await at('pct').innerText(),/원발표 기준 2023-12-29 · 100 포인트/);assert.match(await v('unmatched').innerText(),/불일치/);assert.match(await v('missing').innerText(),/미제공/);assert.match(await v('same-day').innerText(),/당일/);
 const chart=section.locator('#institutionConversionChart'),ids=await chart.locator('[data-conversion-chart-id]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-conversion-chart-id')));
 assert.equal(ids.length,5);assert.equal(await chart.locator('[data-conversion-chart-point]').count(),2);assert.equal(await chart.locator('[data-conversion-chart-withheld]').count(),3);
 assert.equal(await chart.locator('[data-conversion-chart-value="point"]').textContent(),'120 포인트');assert.equal(await chart.locator('[data-conversion-chart-value="pct"]').textContent(),'120 포인트');assert.equal(await chart.locator('[data-conversion-chart-point="point"]').getAttribute('data-conversion-chart-origin'),'original');assert.equal(await chart.locator('[data-conversion-chart-point="pct"]').getAttribute('data-conversion-chart-origin'),'derived');assert.equal(await chart.locator('[data-conversion-chart-original-value="pct"]').textContent(),'원발표 20%');assert.equal(await chart.locator('[data-conversion-chart-original-base="pct"]').textContent(),'원발표 기준 2023-12-29 · 100 포인트');
 if(width<=390){const scroll=chart.locator('.institution-revision-chart');assert.ok(await scroll.evaluate(x=>x.scrollWidth>x.clientWidth));await scroll.evaluate(x=>x.scrollLeft=x.scrollWidth);assert.ok(await scroll.evaluate(x=>x.scrollLeft>0));}

 await p.locator('#institutionConversionUnit').selectOption('return_pct');assert.equal(await v('point').innerText(),'로컬 환산 50%');assert.equal(await v('pct').innerText(),'로컬 환산 50%');assert.match(await at('pct').innerText(),/원발표 20%/);
 assert.deepEqual(await chart.locator('[data-conversion-chart-id]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-conversion-chart-id'))),ids);assert.equal(await chart.locator('[data-conversion-chart-value="point"]').textContent(),'50%');assert.equal(await chart.locator('[data-conversion-chart-value="pct"]').textContent(),'50%');assert.equal(await chart.locator('[data-conversion-chart-point][data-conversion-chart-origin="original"]').count(),0);assert.equal(await chart.locator('[data-conversion-chart-original-value="pct"]').textContent(),'원발표 20%');

 await p.locator('#institutionConversionDate').fill('2024-01-01');assert.match(await v('point').innerText(),/발표일 이전이 아님/);
 await p.locator('#institutionConversionDate').fill('2023-12-27');assert.match(await v('point').innerText(),/종가 미확보/);
 assert.equal(await chart.locator('[data-conversion-chart-point]').count(),0);assert.equal(await chart.locator('[data-conversion-chart-withheld]').count(),5);

 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);

 const expanded=[...sample,...Array.from({length:10},(_,i)=>({...a,id:'page-'+i,publishedAt:'2024-01-'+String(i+2).padStart(2,'0')+'T12:00:00Z',value:130+i}))];
 await p.locator('#institutionFile').setInputFiles({name:'synthetic-many-conversions.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:expanded}))});
 await p.waitForFunction(()=>document.querySelector('#institutionReviewStatus')?.textContent.includes('사용자 입력 자료'));if(!await section.isVisible()){if(!await p.locator('#institutionActualConsent').isChecked())await p.locator('#institutionActualConsent').check();await p.locator('#institutionActualSource').fill('synthetic fixture');await p.locator('#institutionActualFile').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n2023-12-28,80\n2023-12-29,100\n2024-01-01,100\n')});}
 await section.waitFor({state:'visible'});await p.locator('#institutionConversionDate').fill('2023-12-28');
 assert.equal(await section.locator('[data-conversion-id]').count(),15);const firstIds=await chart.locator('[data-conversion-chart-id]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-conversion-chart-id')));assert.equal(firstIds.length,12);assert.equal(await chart.locator('[data-conversion-chart-change="page-0"]').textContent(),'+12.5%p');assert.equal(await chart.locator('[data-conversion-chart-change="page-0"]').getAttribute('data-conversion-previous'),'point');
 await chart.getByRole('button',{name:'다음 발표'}).click();const secondIds=await chart.locator('[data-conversion-chart-id]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-conversion-chart-id')));assert.equal(secondIds.length,3);assert.equal(new Set([...firstIds,...secondIds]).size,15);assert.equal(await chart.locator('[data-conversion-chart-change="page-9"]').textContent(),'+1.25%p');assert.equal(await chart.getByRole('button',{name:'다음 발표'}).isDisabled(),true);await chart.getByRole('button',{name:'이전 발표'}).click();assert.deepEqual(await chart.locator('[data-conversion-chart-id]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-conversion-chart-id'))),firstIds);
 await p.locator('#institutionActualConsent').uncheck();assert.equal(await section.isHidden(),true);assert.equal(await section.locator('[data-conversion-id]').count(),0);assert.equal(await p.locator('#institutionConversionDate').inputValue(),'');
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 }finally{await context.close();}}}finally{await browser.close();}
});


test('595 collection status on actual page distinguishes explicit input and missing acquisition',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');await p.locator('#institutionTab').selectOption('collection');await p.locator('#institutionCollectionReview > details > summary').click();await p.locator('#icConsent').check();
 const source={id:'fixture',groupId:'fixture-group',name:'synthetic',sourceUrl:'https://example.org/',cadence:'weekly',rights:'authorized',route:'official-feed',permissionRef:'synthetic permission',paid:false,paidApproved:false};
 const job={id:'one',sourceId:'fixture',documentKey:'r1',title:'fixture report one',publishedAt:null,sourceUrl:'https://example.org/report',needed:'PDF',purpose:'research',priority:'high'};
 const packet={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs:[job,{...job,id:'two',documentKey:'r2'},{...job,id:'three',documentKey:'r3'}],events:[{id:'e1',jobId:'one',at:'2024-01-02T00:00:00Z',kind:'explicit-nonpublication',reason:'synthetic',versionRef:null,evidence:{sourceUrl:job.sourceUrl,quote:'synthetic not published'}},{id:'e2',jobId:'two',at:'2024-01-02T00:00:00Z',kind:'no-new-release',reason:'synthetic',versionRef:null}]};
 await p.locator('#icFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.waitForFunction(()=>document.querySelector('[data-collection-job="one"]'));const status=p.locator('#icResults details').last();await status.locator('summary').click();
 const one=p.locator('[data-collection-job="one"]'),two=p.locator('[data-collection-job="two"]'),three=p.locator('[data-collection-job="three"]');assert.match(await one.innerText(),/미발표 명시 근거 입력 · 독립 검증 전/);assert.match(await one.innerText(),/synthetic not published/);assert.equal(await one.locator('a').getAttribute('href'),job.sourceUrl);assert.match(await two.innerText(),/미발표 확인 아님/);assert.match(await three.innerText(),/미발표 여부 단정 불가/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#icConsent').uncheck();assert.equal(await p.locator('[data-collection-job]').count(),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await b.close();}
});


test('597 original target precision and numeric value remain identical in graph, table and detail',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 const fixture=[{...a,id:'day',target:'2098-06-28',value:101.234567},{...a,id:'month',target:'2098-06',precision:'month',value:202.123456},{...a,id:'year',target:'2099',precision:'year',value:303.987654}];
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'synthetic-original.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:fixture}))});
 await p.locator('#itTimeline').waitFor({state:'visible'});assert.equal(await p.locator('#itRows tr').count(),3);
 for(const [id,label,value,span] of [['day','2098-06-28 (일 단위)','101.234567',null],['month','2098-06 (월 단위)','202.123456','2098-06-01 ~ 2098-06-30'],['year','2099 (연 단위)','303.987654','2099-01-01 ~ 2099-12-31']]){
  const node=p.locator('[data-it-target="'+id+'"]');assert.ok((await node.getAttribute('aria-label')).includes(label+' '+value));assert.ok((await node.locator('title').textContent()).includes(label+' · '+value));assert.equal(await node.locator(span?'line':'circle').count(),1);
  const tr=p.locator('#itRows tr').filter({hasText:label});assert.equal(await tr.count(),1);assert.equal(await tr.locator('td').nth(2).innerText(),value);await tr.locator('button').click();assert.equal(await tr.getAttribute('data-it-row'),id);assert.equal(await node.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#itDetail').getAttribute('data-it-detail-id'),id);assert.equal(await p.locator('#itRows .it-row-selected').count(),1);const detail=await p.locator('#itDetail').innerText();assert.ok(detail.includes(label));assert.ok(detail.includes(value));if(span){assert.ok(detail.includes(span));assert.ok(detail.includes('정확한 목표일 미제공'));}else assert.ok(!detail.includes('정확한 목표일 미제공'));
 }
 assert.equal(await p.locator('#itChart polyline').count(),0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#institutionConsent').uncheck();assert.equal(await p.locator('[data-it-target]').count(),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await b.close();}
});


test('600 different institutions share one date axis and retain original publication times',async()=>{
 const b=await chromium.launch();try{for(const width of [390,1280]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 const fixture=[{...a,id:'first',target:'2098-06-28',publishedAt:'2024-01-01T23:30:00-05:00'},{...a,id:'second',groupId:'g2',institution:'fixture B',target:'2098-09',precision:'month',publishedAt:'2024-01-20T09:15:00+09:00',value:120},{...a,id:'third',groupId:'g3',institution:'fixture C',target:'2099',precision:'year',publishedAt:'2024-01-31T12:00:00Z',value:150}];
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'synthetic-targets.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:fixture}))});
 await p.locator('#itTimeline').waitFor({state:'visible'});assert.equal(await p.locator('#itChart svg').count(),1);assert.equal(await p.locator('[data-it-target]').count(),3);assert.equal(await p.locator('[data-it-row]').count(),3);
 const geometry=await p.locator('#itChart svg').evaluate(g=>{const x=(id,attr)=>Number(g.querySelector('[data-it-target="'+id+'"] '+(id==='first'?'circle':'line')).getAttribute(attr));return [x('first','cx'),x('second','x1'),x('second','x2'),x('third','x1'),x('third','x2')];});assert.ok(geometry.every(Number.isFinite));assert.ok(geometry.every((v,i)=>i===0||v>geometry[i-1]));
 for(const item of fixture){const row=p.locator('[data-it-row="'+item.id+'"]');assert.equal(await row.locator('time').getAttribute('datetime'),item.publishedAt);assert.equal(await row.locator('time').innerText(),item.publishedAt);await row.locator('button').click();assert.ok((await p.locator('#itDetail').innerText()).includes(item.publishedAt));}
 await p.locator('#institutionTarget').selectOption('2098-09');assert.equal(await p.locator('[data-it-target]').count(),1);assert.equal(await p.locator('[data-it-target="second"]').count(),1);assert.equal(await p.locator('[data-it-row="second"]').count(),1);
 await p.locator('#institutionTarget').selectOption('');assert.equal(await p.locator('[data-it-target]').count(),3);assert.equal(await p.locator('#itChart polyline').count(),0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#institutionConsent').uncheck();assert.equal(await p.locator('[data-it-target]').count(),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});


test('601 publication, unknown availability, query cutoff and common comparison basis stay distinct',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 const fixture=[a,{...a,id:'pct',unit:'return_pct',value:10,baseDate:'2023-12-28',baseValue:100}];
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'synthetic-timing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:fixture}))});
 await p.locator('#itTimeline').waitFor({state:'visible'});await p.locator('#itRows button').first().click();assert.match(await p.locator('#itDetail').innerText(),/발표 2024-01-01T12:00:00Z/);assert.match(await p.locator('#itDetail').innerText(),/자료 최초 이용가능 시각 미확인/);assert.match(await p.locator('#itDetail').innerText(),/공통 수익률 비교 기준과 별개/);
 await p.locator('#institutionActualDetails summary').click();await p.locator('#institutionActualConsent').check();await p.locator('#institutionActualSource').fill('synthetic fixture');await p.locator('#institutionActualFile').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n2023-12-28,100\n2023-12-29,105\n')});
 await p.locator('#institutionUnitConversion').waitFor({state:'visible'});await p.locator('#institutionConversionDate').fill('2023-12-29');const card=p.locator('[data-conversion-id="pct"]');await card.waitFor({state:'visible'});assert.match(await card.innerText(),/원발표 기준 2023-12-28 · 100 포인트/);assert.match(await card.locator('[data-conversion-common-basis]').innerText(),/2023-12-29 · 105 포인트/);assert.match(await card.locator('[data-statement-availability]').innerText(),/최초 이용가능 시각 미확인/);
 await p.locator('#institutionActualConsent').uncheck();assert.equal(await p.locator('[data-conversion-common-basis]').count(),0);
 await p.locator('#institutionConsent').uncheck();assert.equal(await p.locator('[data-statement-availability]').count(),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await b.close();}
});


test('602 linked first availability evidence remains distinct and clears with local consent',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,{...a,id:'b',groupId:'g2'}]}))});await p.locator('#itTimeline').waitFor({state:'visible'});
 await p.locator('#institutionPremises > details > summary').click();await p.locator('#ipConsent').check();const n={statementId:a.id,sourceUrl:a.sourceUrl,publishedAt:a.publishedAt,availableAt:'2024-01-01T13:00:00Z',evidenceRef:'synthetic acquisition evidence'};
 await p.locator('#ipFile').setInputFiles({name:'synthetic-availability.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_AVAILABILITY_LOCAL_V1',notes:[n]}))});const row=p.locator('[data-availability-statement="a"]');await row.waitFor({state:'visible'});assert.match(await row.innerText(),/발표 2024-01-01T12:00:00Z/);assert.match(await row.innerText(),/최초 이용가능 시각 2024-01-01T13:00:00Z · 입력 선언 · 독립 검증 전/);assert.match(await p.locator('[data-availability-statement="b"]').innerText(),/최초 이용가능 시각 미확인/);assert.match(await p.locator('#ipStatus').innerText(),/독립 검증 0건/);
 await p.locator('#ipConsent').uncheck();assert.equal(await p.locator('[data-availability-statement]').count(),0);await p.locator('#institutionConsent').uncheck();assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await b.close();}
});


test('603 source allocation and industry text remain separate from original numeric outlook',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const root=path.resolve('.'),origin='https://research.invalid',outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,{...a,id:'b',groupId:'g2'}]}))});await p.locator('#itTimeline').waitFor({state:'visible'});
 const before=await p.locator('#itRows').innerText();
 await p.locator('#institutionPremises > details > summary').click();await p.locator('#ipConsent').check();const n={statementId:a.id,sourceUrl:a.sourceUrl,direction:null,directionQuote:null,basis:null,conditions:null,uncertainty:null,availableAt:'2024-01-01T11:00:00Z',allocationOutlook:'synthetic equity 60%',industryOutlook:'synthetic semiconductor outlook'};
 await p.locator('#ipFile').setInputFiles({name:'synthetic-direction.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_INSTITUTION_DIRECTION_LOCAL_V1',notes:[n]}))});const row=p.locator('[data-direction-statement="a"]');await row.waitFor({state:'visible'});assert.match(await row.innerText(),/방향 미분류/);assert.equal(await row.locator('[data-qualitative-allocation]').innerText(),'투자비중 원문: synthetic equity 60%');assert.equal(await row.locator('[data-qualitative-industry]').innerText(),'산업전망 원문: synthetic semiconductor outlook');assert.match(await p.locator('[data-direction-statement="b"]').innerText(),/투자비중 원문: 미확인/);assert.equal(await p.locator('#itRows').innerText(),before);assert.equal(await p.locator('#itChart polyline').count(),0);
 await p.locator('#ipConsent').uncheck();assert.equal(await p.locator('[data-qualitative-allocation]').count(),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await b.close();}
});
