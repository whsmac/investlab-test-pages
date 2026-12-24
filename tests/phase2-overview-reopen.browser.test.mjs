import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createOverviewCaseCollector} from '../src/analysis/overview-case-detail.mjs';

test('overview date link opens a local-only pattern search without forwarding data',async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({viewport:{width:390,height:850}});
  p.setDefaultTimeout(7000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='https://research.invalid')return r.abort();
   if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<details open id="chooser"></details>'});
   const f=path.resolve(u.pathname.slice(1));
   if(!f.startsWith(process.cwd()+path.sep))return r.abort();
   try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript'});}
   catch{return r.fulfill({status:404,body:'missing'});}
  });
  await p.goto('https://research.invalid/');
  const rows=Array.from({length:30},(_,i)=>({date:'2024-01-'+String(i+1).padStart(2,'0'),segment:0,close:100+i,ma:{},environment:{dailyDate:'2024-01-15',yieldPct:9.99}}));
  const collector=createOverviewCaseCollector(rows,rows);
  const match={start:rows[0].date,end:rows[4].date,outcomeEnd:rows[9].date,score:1,components:[0,1,0],futurePathPct:rows.slice(5,10).map(r=>100*(r.close/104-1))};
  const caseWindow=collector.collect({asOf:rows[29].date,window:5,horizon:5,models:{A:{matches:[match],matchCount:1}}});
  const snapshot={ticker:'NDX',asOf:rows[29].date,close:129,periods:[{id:'short',models:[{id:'A',count:1}],window:5,horizon:5,caseWindow}],caseEvidence:collector.evidence()};
  await p.evaluate(async s=>{
   const {renderOverviewCaseChooser}=await import('/src/ui/overview-case-detail-panel.mjs');
   renderOverviewCaseChooser(document.getElementById('chooser'),s,{profiles:[{id:'A',label:'A'}],period:'short'});
  },snapshot);
  await p.click('#moCaseOpen');
  const dialog=p.locator('#moCaseDialog');
  await dialog.waitFor();
  assert.equal(((await dialog.innerText()).match(/9\.99%/g)||[]).length,1);
  const comparison=dialog.locator('#moCaseComparison'),actual=dialog.locator('#moCaseActual');
  const point=dialog.locator('#moCasePoint'),link=await dialog.locator('#moCasePattern').getAttribute('href');
  assert.match(await point.textContent(),/^D0 .*2024-01-05.*2024-01-30/);
  const first=comparison.locator('select').first(),last=comparison.locator('select').last();
  const apply=comparison.getByRole('button',{name:'기간 적용'});
  await first.selectOption('D-1');await last.selectOption('D+2');await apply.click();
  assert.match(await point.textContent(),/^D0 .*2024-01-05.*2024-01-30/);
  await first.selectOption('D+1');await apply.click();
  assert.match(await point.textContent(),/^D\+2 .*2024-01-07.*관측 없음/);
  assert.equal(await actual.locator('input[type=date]').first().inputValue(),'2024-01-01');
  await actual.getByRole('button',{name:'확대 +',exact:true}).click();
  assert.equal(await first.inputValue(),'D+1');
  await comparison.getByRole('button',{name:'구간 되돌리기'}).click();
  assert.match(await point.textContent(),/^D0 /);
  assert.equal(await dialog.locator('#moCasePattern').getAttribute('href'),link);
  const volume=p.locator('#moCaseVolume');
  await volume.locator('summary').click();
  for(const label of ['자료 출처','거래량 정의','단위'])await volume.getByLabel(label).fill('fixture');
  await volume.locator('input[type=checkbox]').check();
  await volume.locator('input[type=file]').setInputFiles({name:'vol.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close,Volume\n2024-01-05,104,100\n2024-01-30,129,125')});
  await volume.getByText(/과거 대비 현재 변화율 25/).waitFor();
  assert.match(await dialog.locator('tr').filter({hasText:'거래량'}).innerText(),/100 fixture.*125 fixture/s);
  await volume.locator('input[type=checkbox]').uncheck();
  assert.doesNotMatch(await dialog.locator('tr').filter({hasText:'거래량'}).innerText(),/fixture/);
  const url=await p.locator('#moCasePattern').getAttribute('href');
  assert.ok(url.startsWith('pattern-research.html#patternCase='));
  await p.goto(new URL(url,p.url()).href);
  await p.waitForFunction(()=>document.getElementById('patternReopenApply'));
  assert.equal(await p.locator('#patternReopenApply').isDisabled(),true);
  assert.match(await p.locator('#patternReopenStatus').textContent(),/파일 선택 대기/);
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
