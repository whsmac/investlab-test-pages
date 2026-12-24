import test from 'node:test';import assert from 'node:assert/strict';import path from 'node:path';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
import {approvedSepArchiveRows,SEP_ARCHIVE_ID} from '../src/analysis/phase2-sep-revision-archive.mjs';
import {revisionInsertRows} from '../src/sync/event-revision-archive-store.mjs';
const origin='https://research.invalid',root=path.resolve('.');
test('approved official SEP comparison and collection, cutoff and private archive default closed',async()=>{
 const browser=await chromium.launch();try{for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});try{
   const errors=[],outside=[];let sdkLoads=0;await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0'&&q.request().method()==='GET'){sdkLoads++;return q.fulfill({body:'window.supabase=window.__sepMockSdk;',contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});}if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const file=path.resolve(root,u.pathname.slice(1));if(!file.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const mockRows=revisionInsertRows(await approvedSepArchiveRows(),'owner',SEP_ARCHIVE_ID);
   await c.addInitScript(({rows})=>{
    localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture_only'}));
    localStorage.setItem('investlab_shared_data_auth_v1','fixture-only');
    window.__sepReads=0;window.__sepBad=false;
    window.__sepMockSdk={createClient:()=>({auth:{
     getUser:async()=>({data:{user:{id:'owner',is_anonymous:false}}}),
     onAuthStateChange(cb){window.__sepAuth=cb;return {data:{subscription:{unsubscribe(){window.__sepAuth=null;}}}};}
    },from(table){
     if(table!=='investlab_phase2_event_revision_archive')throw Error('unexpected table');
     const f={};return {select(){return this;},eq(k,v){f[k]=v;return this;},order(){return this;},
      async limit(n){if(n!==3||f.user_id!=='owner'||f.archive_id!=='official-sep-table1')throw Error('query');window.__sepReads++;
       return {data:window.__sepBad?rows.slice(0,1):rows};}}
    }})};
   },{rows:mockRows});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
   const sep=p.locator('#institutionOfficialSep');await sep.waitFor();await sep.locator('input[type=text]').fill('2026-12-09T18:59:59Z');assert.equal(await sep.locator('[data-official-sep-release]').count(),1);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');assert.equal(await sep.locator('[data-official-sep-release]').count(),2);assert.equal(await sep.locator('[data-sep-metric]').count(),50);assert.match(await sep.innerText(),/위원회 확정 계획·주가지수 전망·실제 성과가 아닙니다/);
   const stored=sep.locator('#officialSepRevisionArchive');assert.equal(await p.evaluate(()=>window.__sepReads),0);assert.equal(sdkLoads,0);
   await stored.locator('summary').click();const accept=stored.locator('input[type=checkbox]'),load=stored.locator('button');
   assert.equal(await load.isDisabled(),true);await accept.check();await load.click();
   await stored.locator('[data-sep-verified=true]').waitFor();assert.equal(sdkLoads,1);
   assert.deepEqual(await stored.locator('[data-sep-stored-release]').allTextContents(),['2026-09-16 · 중앙값 4.1% · 직전 발표 대비 +0.5%p','2026-12-09 · 중앙값 4.6% · 직전 발표 대비 +0.5%p']);
   await sep.locator('input[type=text]').fill('2026-12-09T18:59:59Z');assert.equal(await stored.locator('[data-sep-verified]').count(),0);
   await load.click();await stored.locator('[data-sep-verified=true]').waitFor();assert.equal(await stored.locator('[data-sep-stored-release]').count(),1);
   await p.evaluate(()=>window.__sepAuth('SIGNED_OUT',null));assert.equal(await stored.locator('[data-sep-verified]').count(),0);assert.equal(await accept.isChecked(),false);
   await accept.check();await p.evaluate(()=>window.__sepBad=true);await load.click();
   await stored.getByText(/보존 판본 확인 실패/).waitFor();assert.equal(await stored.locator('[data-sep-verified]').count(),0);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');
   await p.locator('#institutionTab').selectOption('collection');assert.match(await sep.innerText(),/확보 2개 SEP 공식 발표/);
   await p.locator('#institutionTab').selectOption('performance');assert.match(await sep.innerText(),/실제 결과·동일 기준 평가표/);
   await p.locator('#institutionTab').selectOption('flows');assert.equal(await sep.isHidden(),true);
   await p.goto(origin+'/market-inflection-research.html');const archive=p.locator('#nbServerArchive');assert.equal(await archive.count(),1);assert.equal(await archive.locator('button').first().isDisabled(),true);assert.equal(await archive.locator('input[type=checkbox]').isChecked(),false);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});
