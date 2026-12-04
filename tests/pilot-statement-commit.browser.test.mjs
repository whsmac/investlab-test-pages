import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const ROOT='https://whsmac.github.io/investlab-test-pages/';
const SITE=path.resolve('.');
const OWNER='11111111-1111-4111-8111-111111111111';
const TARGET='https://gopofxyezhwpfxbecrxd.supabase.co';
const initial={version:1,accounts:[{id:'a',name:'Synthetic A',type:'일반'},{id:'b',name:'Synthetic B',type:'ISA'}],entries:[{id:'cash',accountId:'a',date:'2026-11-23',created:1,type:'DEPOSIT',currency:'USD',amount:1000}],watchlist:['TSLA']};
function installMock(fixture){
 window.__fixture=fixture;
 let rev='2026-11-24T00:00:00Z';fixture.writes=0;fixture.bumpRevision=()=>{rev='2026-11-25T00:00:00Z';};
 window.supabase={createClient:()=>({
  auth:{getUser:async()=>({data:{user:{id:fixture.owner}}})},
  from(table){
   if(table!=='investlab_pilot_ledger_documents')throw Error('unexpected table');
   return {
    select:()=>({eq:(k,v)=>({maybeSingle:async()=>{if(k!=='user_id'||v!==fixture.owner)throw Error('owner mismatch');return {data:{payload:structuredClone(fixture.payload),updated_at:rev}};}})}),
    update:row=>({eq:(k,v)=>{
     if(k!=='user_id'||v!==fixture.owner)throw Error('owner mismatch');
     return {eq:(k2,v2)=>({select:async()=>{
      if(k2!=='updated_at'||v2!==rev)return {data:[]};
      fixture.writes++;fixture.payload=structuredClone(row.payload);rev=row.updated_at;return {data:[{updated_at:rev}]};
     }})};
    }})
   };
  }
 })};
}
async function setup(browser,viewport,payload,{enable=false}={}){
 const context=await browser.newContext({viewport,serviceWorkers:'block'});
 await context.addInitScript(url=>{
  localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url,key:'sb_publishable_synthetic_test_only'}));
 },TARGET);
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/@supabase/supabase-js')){
   await route.fulfill({contentType:'application/javascript',body:'('+installMock.toString()+')('+JSON.stringify({owner:OWNER,payload})+');'});return;
  }
  if(!u.href.startsWith(ROOT)){await route.abort('blockedbyclient');return;}
  const relative=decodeURIComponent(u.pathname.slice(new URL(ROOT).pathname.length)),dest=path.resolve(SITE,relative);
  if(!dest.startsWith(SITE+path.sep)){await route.abort();return;}
  try{let body=await readFile(dest);if(enable&&relative==='pilot-ledger.html'){const s=body.toString('utf8');assert.ok(s.includes('const STATEMENT_REGISTRATION_ENABLED=false;'));body=s.replace('const STATEMENT_REGISTRATION_ENABLED=false;','const STATEMENT_REGISTRATION_ENABLED=true;');}await route.fulfill({status:200,body,contentType:({'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'})[path.extname(dest)]||'application/octet-stream'});}
  catch{await route.fulfill({status:404,body:'not found'});}
 });
 const page=await context.newPage();
 page.on('dialog',d=>d.accept());
 await page.goto(ROOT+'pilot-ledger.html');
 await page.waitForFunction(()=>document.querySelector('#cloudStatus').textContent.includes('자동 불러오기 완료'),null,{timeout:15000});
 return {context,page};
}

const csv='reference,sequence,date,type,currency,postCash,page,amount,symbol,qty,price,settlementAmount,postQty,commissionUsd,toCurrency,toAmount,toPostCash\r\n1,1,2026-11-25,BUY,USD,899,1,,TSLA,2,50,101,2,,,,\r\n';
async function preview(page){
 await page.locator('#statementPanel > summary').click();
 await page.locator('#statementAccount').selectOption('a');
 await page.locator('#statementFile').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.locator('#statementVerified').check();
 await page.locator('#statementAnalyze').click();
 await page.locator('#statementResult').waitFor({state:'visible'});
 assert.match(await page.locator('#statementCounts').innerText(),/신규 1건/);
 assert.match(await page.locator('#statementCash').innerText(),/USD 1,000 → 899/);
 assert.equal(await page.locator('#statementCommit').isDisabled(),true);
 await page.locator('#statementFinalCheck').check();
}
test('public release stays locked; mock-only activation saves once on desktop/mobile; conflict blocks',async()=>{
 const browser=await chromium.launch();
 try{
  for(const [enable,race,viewport] of [[false,false,{width:390,height:844}],[true,false,{width:1280,height:850}],[true,false,{width:390,height:844}],[true,true,{width:390,height:844}]]){
   const {context,page}=await setup(browser,viewport,initial,{enable});
   try{
    await preview(page);
    assert.equal(await page.locator('#statementCommit').isDisabled(),!enable);
    assert.equal(await page.evaluate(()=>window.__fixture.writes),0);
    if(enable){
     if(race)await page.evaluate(()=>window.__fixture.bumpRevision());
     await page.locator('#statementCommit').click();
     if(race){
      await page.waitForFunction(()=>document.querySelector('#cloudStatus').textContent.includes('일괄등록 중단'));
      assert.equal(await page.evaluate(()=>window.__fixture.writes),0);
     }else{
      await page.waitForFunction(()=>document.querySelector('#cloudStatus').textContent.includes('서버 일괄등록 완료'));
      assert.equal(await page.evaluate(()=>window.__fixture.writes),1);
      const snapshot=await page.evaluate(()=>({remote:window.__fixture.payload,local:JSON.parse(localStorage.getItem('investlab_pilot_ledger_local_v1'))}));
      assert.deepEqual(snapshot.remote,snapshot.local);assert.equal(snapshot.remote.entries.length,2);assert.deepEqual(snapshot.remote.accounts,initial.accounts);assert.deepEqual(snapshot.remote.entries[0],initial.entries[0]);assert.equal(snapshot.remote.entries[1].settlementAmount,101);
      assert.match(await page.locator('#transactions').innerText(),/TSLA/);
      assert.equal(await page.locator('#statementCommit').isDisabled(),true);
     }
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
});
