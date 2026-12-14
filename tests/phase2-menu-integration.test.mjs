import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const modules=['market-research-overview.html','pattern-research.html','long-risk-research.html','market-inflection-research.html','model-review.html','knowledge-center.html','institution-outlook.html'];
test('seven research menu destinations and legacy briefing route preserved',async()=>{for(const name of ['index.html',...modules]){const h=await readFile(name,'utf8');for(const dest of modules)assert.ok(h.includes(dest),name+' '+dest);assert.match(h,/14\. 기관 전망·투자동향/);assert.doesNotMatch(h,/>\s*(?:14\. 뉴스 브리핑|15\. 기관 전망·투자동향)\s*</);}
 const legacy=await readFile('news-briefing.html','utf8');assert.match(legacy,/knowledge-center\.html#knowledgeBriefing/);assert.doesNotMatch(legacy,/<script\b/);
 const overview=await readFile(modules[0],'utf8'),knowledge=await readFile(modules[5],'utf8');assert.match(overview,/id="dailyHeadlines"/);assert.match(overview,/knowledge-center\.html#knowledgeBriefing/);for(const id of ['knowledgeBriefing','sharedReportWorkspace','srArchive','srArchiveTransfer'])assert.ok(knowledge.includes('id="'+id+'"'),id);
});
