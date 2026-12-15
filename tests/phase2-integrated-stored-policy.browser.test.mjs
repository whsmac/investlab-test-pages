import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
test('integrated status extends existing coverage panel and exposes counts only, offline desktop/mobile',async()=>{
 const packet=JSON.parse(await readFile(new URL('../docs/phase2/integrated-stored-policy-review-20261215.json',import.meta.url),'utf8')),r=packet.result,cnt=r.counts;
 assert.equal(r.modelEligible,false);assert.equal(r.sharedPublicationAllowed,false);assert.equal(r.independentStatisticalSampleCount,null);
 const expected={unique:cnt.uniquePrimaryRecords+'건',memberships:cnt.studyRecordMemberships+'건',repeated:cnt.repeatedMemberships+'건',outcome:cnt.distinctOutcomeMetadata+'건',policy:cnt.matchedPolicyWindows+'건 · 동일 회의 기관·시장 기대 자료 미확보',actions:cnt.eligibleForecastActionPairs+'건 · 동일 의사결정 주체 및 보유종목 미검증',weekly:cnt.weeklyPositionPairs+'건 · 시장별 단일 관측일',empirical:cnt.actualEmpiricalStudies+'건 · 검증 보류'};
 const b=await chromium.launch();try{for(const width of [1280,390,320]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const origin='https://research.invalid',root=path.resolve('.'),outside=[],errors=[],requests=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.pathname);if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
 const section=p.locator('#storedPolicyConsensusCoverage');await section.locator('summary').click();const s=section.locator('#storedIntegratedResearchStatus');assert.equal(await s.count(),1);
 for(const [k,v] of Object.entries(expected))assert.equal(await s.locator('[data-integrated-status="'+k+'"]').innerText(),v);
 const txt=await s.innerText();assert.match(txt,/독립적인 통계 표본 수는 미확정/);assert.match(txt,/자료 이용권한 미확인/);assert.match(txt,/지수 수익률 산출 보류/);assert.match(txt,/공동 연구자료 자동 전달 없음/);
 for(const row of r.records.filter(x=>['institution-forecast','filing-metadata','tff-position'].includes(x.type)))assert.ok(!txt.includes(row.id));
 assert.equal(await s.locator('input,button,a,form').count(),0);assert.ok(!requests.some(x=>x.startsWith('/docs/')||x.endsWith('.json')));
 for(const tab of ['monetary','flows','performance','collection','comparison']){await p.locator('#institutionTab').selectOption(tab);assert.equal(await s.isVisible(),true);assert.equal(await s.locator('[data-integrated-status="unique"]').innerText(),expected.unique);}
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
