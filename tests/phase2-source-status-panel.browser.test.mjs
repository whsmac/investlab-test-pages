import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {auditSourceBoundaries} from '../scripts/audit-phase2-source-boundaries.mjs';
test('source status is dated, read-only, consistent with reviewed evidence and independent of inventory filter',async()=>{
 const r=auditSourceBoundaries(),origin='https://research.invalid',root=path.resolve('.'),browser=await chromium.launch();
 try{for(const width of [320,390,1280]){const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const outside=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/market-inflection-research.html');
 await p.locator('#evtTab4').click();await p.locator('#riStudy > details > summary').click();const s=p.locator('#riLatestEvidence');await s.locator('summary').click();
 assert.match(await s.innerText(),/2026-12-15 기록/);
 assert.equal(await s.locator('#riLatestMacro').innerText(),'사용자 제공 파일 '+r.macro.userSuppliedFiles+'개 · 직접 자동 다운로드 원본 '+r.macro.directOriginalFiles+'개 · 명목·실질금리 공통 '+r.macro.pairedYieldDates+'일 · 실업률 유효 '+r.macro.numericUnemploymentMonths+'개월 · '+r.macro.missingMonths.join(', ')+' 결측.');
 assert.match(await s.locator('#riLatestRelease').innerText(),new RegExp('과거 예측 검증 사용 가능 '+r.macro.verifiedHistoricalReleaseValues+'개월'));
 assert.match(await s.locator('#riLatestIndex').innerText(),new RegExp(r.index.observedCommonDates.toLocaleString('en-US')+'일.*'+r.index.macroAlignedDates+'일'));
 const b=JSON.parse(await readFile('docs/phase2/bls-archive-vintage-review-20261215.json','utf8')),cal=JSON.parse(await readFile('docs/phase2/bls-bounded-calendar-rights-review-20261215.json','utf8'));
 assert.match(await s.locator('#riLatestRelease').innerText(),new RegExp(`발표문 ${b.counts.published}개 대조.*차이 ${b.counts.snapshotDifferences}개.*예정일·시각 ${b.counts.embargoHeadersReviewed}개 확인.*실제 최초 가용시점 검증 ${b.counts.verifiedFirstAvailable}개월`));
 assert.ok((await s.locator('#riLatestIndex').innerText()).includes(`${cal.scope.start}~${cal.scope.end} 공식 예정 거래일 각각 ${cal.calendar.expected}일 일치`));
 assert.equal(cal.rights.exactArchiveLicenseVerified,false);assert.match(await s.locator('#riLatestGate').innerText(),/개인 이용권한 확인 전 보류/);
 assert.match(await s.locator('#riLatestSec').innerText(),new RegExp('검토 '+r.sec.reviewedAccessions+'개.*비교 '+r.sec.statementComparisons+'개.*원본 '+r.sec.rawOriginals+'개'));
 assert.match(await s.locator('#riLatestGate').innerText(),/모델 반영 보류.*일회성 수집 승인 종료/);
 const before=await s.innerText();await p.locator('#riRecent').click();await p.locator('#riFilter').selectOption('prior-audit');assert.equal(await s.innerText(),before);
 assert.equal(await s.locator('input,button,a,form').count(),0);assert.equal(await s.evaluate(el=>el.getBoundingClientRect().right>innerWidth+1),false);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await browser.close();}
});
