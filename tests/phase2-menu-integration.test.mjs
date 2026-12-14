import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const modules=['market-research-overview.html','pattern-research.html','long-risk-research.html','market-inflection-research.html','model-review.html','knowledge-center.html','institution-outlook.html'];
test('seven research menu destinations and legacy briefing route preserved',async()=>{for(const name of ['index.html',...modules]){const h=await readFile(name,'utf8');for(const dest of modules)assert.ok(h.includes(dest),name+' '+dest);assert.match(h,/14\. 기관 전망·투자동향/);assert.doesNotMatch(h,/>\s*(?:14\. 뉴스 브리핑|15\. 기관 전망·투자동향)\s*</);}
 const legacy=await readFile('news-briefing.html','utf8');assert.match(legacy,/knowledge-center\.html#knowledgeBriefing/);assert.doesNotMatch(legacy,/<script\b/);
 const overview=await readFile(modules[0],'utf8'),knowledge=await readFile(modules[5],'utf8');assert.match(overview,/id="dailyHeadlines"/);assert.match(overview,/knowledge-center\.html#knowledgeBriefing/);for(const id of ['knowledgeBriefing','sharedReportWorkspace','srArchive','srArchiveTransfer'])assert.ok(knowledge.includes('id="'+id+'"'),id);
});

test('home labels match approved investment management and market prediction groups',async()=>{const h=await readFile('index.html','utf8');assert.match(h,/<h2 id="investmentManagementHeading">투자관리<\/h2>/);assert.match(h,/<section class="grid" aria-labelledby="investmentManagementHeading">/);assert.match(h,/<section id="phase2PilotEntry" aria-label="시장예측 바로가기"[^>]*><h2>시장예측<\/h2>/);assert.doesNotMatch(h,/1단계 Pilot의 7개|2단계 Pilot · 투자연구/);});

test('each research nav contains exactly the approved seven ordered routes and one current page',async()=>{
 for(const file of modules){const h=await readFile(file,'utf8');const nav=h.match(/<nav\b[^>]*class="phase2-nav"[\s\S]*?<\/nav>/)?.[0];assert.ok(nav,file);
 const links=[...nav.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)];
 assert.deepEqual(links.map(m=>m[1]),modules);assert.deepEqual(links.filter(m=>m[2].includes('aria-current="page"')).map(m=>m[1]),[file]);
 assert.deepEqual(links.map(m=>m[3].slice(0,3)),['08.','09.','10.','11.','12.','13.','14.']);
 }
});
