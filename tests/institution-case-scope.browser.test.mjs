import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const p={id:'a',groupId:'g',institution:'Synthetic',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-12-31',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'Synthetic original title'};
const a={id:'v1',kind:'statement',previousId:null,revisionType:'initial-supplied',recordedAt:'2024-01-02T00:00:00Z',reference:'EXCLUDED_REFERENCE',payload:p};
const b={...a,id:'v2',previousId:'v1',revisionType:'declared-revision',recordedAt:'2024-03-02T00:00:00Z',payload:{...p,id:'b',publishedAt:'2024-03-01T12:00:00Z',value:110}};
const f={id:'f1',kind:'13f',previousId:null,revisionType:'original-supplied',recordedAt:'2024-05-02T00:00:00Z',reference:'EXCLUDED_REFERENCE',payload:{format:'INVESTLAB_13F_LOCAL_V1',cik:'0000000001',accession:'0000000001-24-000001',form:'13F-HR',period:'2024-03-31',acceptedAt:'2024-05-01T00:00:00Z',sourceIndexUrl:'https://www.sec.gov/Archives/edgar/data/1/000000000124000001/0000000001-24-000001-index.htm',identityVerified:false,firstAvailableVerified:false,modelEligible:false,limitations:['synthetic'],valueUnitDeclared:'USD',coverageDeclared:true,holdings:[{key:['123456789','COM','SH','NONE','SOLE',''],issuer:'EXCLUDED_HOLDING',quantity:'10',valueUsd:'100'}]}};
const archive=(...entries)=>({format:'INVESTLAB_INSTITUTION_ARCHIVE_LOCAL_V1',entries});

test('361 selected institution revision and 13F metadata preview equals private downloaded scope at three widths',async()=>{
 const browser=await chromium.launch(),root=path.resolve('.'),origin='https://research.invalid';
 try{for(const width of [1280,390,320]){
  const context=await browser.newContext({viewport:{width,height:850},acceptDownloads:true,serviceWorkers:'block'});
  try{
   const requests=[],errors=[];
   await context.route('**/*',async route=>{const u=new URL(route.request().url());requests.push(u.href);if(u.origin!==origin||route.request().method()!=='GET')return route.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'missing'});}});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/institution-outlook.html');
   await page.locator('#institutionTab').selectOption('comparison');
   await page.locator('#institutionArchivePanel > details > summary').click();
   await page.locator('#iaConsent').check();
   await page.locator('#iaFile').setInputFiles({name:'synthetic-archive.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(archive(a,b,f)))});
   await page.waitForFunction(()=>document.querySelector('#iaStatus').textContent.includes('보존 이력 3건'));
   const revision=page.locator('#iaResults article > details').filter({has:page.locator('button[data-case-entry="v2"]')});
   await revision.locator(':scope > summary').click();
   await revision.locator(':scope > details > summary').click();
   const preview=revision.locator(':scope > details');
   assert.match(await preview.innerText(),/선택 ID v2 · 최초 확보 ID v1 · 선행 ID v1/);
   assert.match(await preview.innerText(),/정성 원문, 원제목 및 자유텍스트 연결근거 제외/);
   assert.match(await preview.innerText(),/실제 공동 서버 전송 없음/);
   const download=async id=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('button[data-case-entry="'+id+'"]').click()]);assert.equal(d.suggestedFilename(),'investlab-institution-case.json');return JSON.parse(await readFile(await d.path(),'utf8'));};
   const rev=await download('v2');
   assert.equal(rev.case.archiveId,'v2');assert.equal(rev.case.rootId,'v1');assert.equal(rev.case.previousId,'v1');assert.equal(rev.case.source.value,110);
   assert.doesNotMatch(JSON.stringify(rev),/EXCLUDED|Synthetic original title|holdings/);
   const filing=page.locator('#iaResults article > details').filter({has:page.locator('button[data-case-entry="f1"]')});
   await filing.locator(':scope > summary').click();
   await filing.locator(':scope > details > summary').filter({hasText:'비공개 연구 사례 내보내기 범위 확인'}).click();
   const scope=filing.locator(':scope > details').filter({hasText:'비공개 연구 사례 내보내기 범위 확인'});
   assert.match(await scope.innerText(),/선택 ID f1/);assert.match(await scope.innerText(),/개별 보유항목, 수량 및 평가액 제외/);
   const filingCase=await download('f1');
   assert.equal(filingCase.case.archiveId,'f1');assert.equal(filingCase.case.source.reportedLineCount,1);
   assert.doesNotMatch(JSON.stringify(filingCase),/EXCLUDED|holdings|quantity|valueUsd/);
   await page.locator('#iaConsent').uncheck();
   assert.equal(await page.locator('#iaResults article').count(),0);
   assert.equal(await page.locator('#iaExport').isDisabled(),true);
   assert.equal(await page.locator('#iaFile').isDisabled(),true);
   assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4));
   assert.ok(requests.every(x=>x.startsWith(origin+'/')||x.startsWith('blob:'+origin+'/')));
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }}finally{await browser.close();}
});
