import test from 'node:test';
import assert from 'node:assert/strict';
import {collectInventory,collectResearch} from '../scripts/phase15-chip-intake.mjs';
import {INVENTORY_INDEX,reportUrl,industryIndex,pressUrl} from '../src/market/phase15-account-inventory.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const now=new Date('2026-12-30T02:00:00.000Z'),indexAt=now.toISOString(),articleAt='2026-12-30T02:00:01.000Z',completedAt='2026-12-30T02:00:02.000Z';
const day='2026-12-29',inventoryArticle=reportUrl(day),researchArticle=pressUrl('1234567');
function fixture(indexUrl,index,article){
 const calls=[];
 return {calls,load:async url=>{calls.push(url);return {url,retrievedAt:url===indexUrl?indexAt:articleAt,body:Buffer.from(url===indexUrl?index:article)};}};
}
function projected(audit){return parseIntakeAuditPreview(projectIntakeAudit(audit,{completedAt}),Date.parse(completedAt)).sectionChecks.get('inventory');}
test('inventory source failures preserve exact index and report retrieval coordinates without inventing stock data',async()=>{
 const index='<link rel="canonical" href="'+INVENTORY_INDEX+'"><a href="'+inventoryArticle+'">';
 const f=fixture(INVENTORY_INDEX,index,'malformed report');
 const r=await collectInventory({now,load:f.load});
 assert.deepEqual(f.calls,[INVENTORY_INDEX,inventoryArticle]);assert.equal(r.documents.length,0);
 const rows=projected(r.audit);
 const failed=rows.find(r=>r.feed==='inventory'&&r.status==='retry'),checked=rows.find(r=>r.status==='index-checked');
 assert.deepEqual([failed.sourceUrl,failed.retrievedAt,failed.observation],[inventoryArticle,articleAt,null]);
 assert.deepEqual([checked.sourceUrl,checked.retrievedAt,checked.observation],[INVENTORY_INDEX,indexAt,null]);
 const invalid=fixture(INVENTORY_INDEX,'invalid','');
 const invalidRows=projected((await collectInventory({now,load:invalid.load})).audit);
 assert.equal(invalidRows[0].sourceUrl,INVENTORY_INDEX);assert.equal(invalidRows[0].retrievedAt,indexAt);
});
test('inventory research keeps report and source times for already known estimates and scope review',async()=>{
 const index='<h4 class="titles"><a href="/news/articleView.html?idxno=1234567">메모리 재고</a>';
 const body='<link rel="canonical" id="canonical" href="'+researchArticle+'"><meta property="article:published_time" content="2026-12-29T10:00:00+09:00"><article id="article-view-content-div"><p>삼성전자와 SK하이닉스, 미국 마이크론 등 글로벌 메모리 반도체 3사</p><p>삼성증권 연구원은 지난 28일 발간한 연구 보고서에서 메모리 3사의 재고가 현재 3주 내외</p><p>미국 하이퍼스케일러의 재고는 5~6주 수준</p><p>PC와 스마트폰 제조사들의 재고 주수가 상승하고 있다.</p></article>';
 const f=fixture(industryIndex,index,body),r=await collectResearch({load:f.load});
 assert.deepEqual(f.calls,[industryIndex,researchArticle]);assert.equal(r.documents.length,1);
 const g=fixture(industryIndex,index,body),reused=await collectResearch({load:g.load,seen:r.documents});
 assert.equal(reused.documents.length,0);assert.deepEqual(g.calls,f.calls);
 const rows=projected(reused.audit),existing=rows.find(x=>x.status==='existing'),checked=rows.find(x=>x.status==='index-checked');
 assert.deepEqual([existing.sourceUrl,existing.retrievedAt,existing.publishedOn,existing.reportDay,existing.kind,existing.observation],[researchArticle,articleAt,day,'2026-12-28','추정',null]);
 assert.deepEqual([checked.sourceUrl,checked.retrievedAt],[industryIndex,indexAt]);
 const bad=fixture(industryIndex,index,'invalid'),rejected=await collectResearch({load:bad.load});
 assert.equal(rejected.documents.length,0);
 const rejectedRow=projected(rejected.audit).find(x=>x.status==='scope-review');
 assert.deepEqual([rejectedRow.sourceUrl,rejectedRow.retrievedAt,rejectedRow.observation,rejectedRow.publishedOn],[researchArticle,articleAt,null,null]);
});

import {collectChips,CHIP_INDEX,HBM_INDEX} from '../scripts/phase15-chip-intake.mjs';
test('HBM and contract discovery preserve failed response source and distinguish the checked index from the article',async()=>{
 const article='https://www.trendforce.com/presscenter/news/20261230-20001.html';
 const index='<a class="title-link" href="'+new URL(article).pathname+'"><strong>DRAM SSD</strong></a>';
 const calls=[];
 const r=await collectChips({now,load:async url=>{
  calls.push(url);return {url,body:Buffer.from(url===CHIP_INDEX?index:'malformed'),retrievedAt:url===article?articleAt:indexAt};
 }});
 assert.deepEqual(calls,[HBM_INDEX,CHIP_INDEX,article]);assert.equal(r.documents.length,0);
 const audit=parseIntakeAuditPreview(projectIntakeAudit(r.audit,{completedAt}),Date.parse(completedAt));
 const hbm=audit.items.get('hbm_price').find(r=>r.feed==='lta'),contract=audit.sectionChecks.get('contracts_table');
 assert.deepEqual([hbm.status,hbm.sourceUrl,hbm.retrievedAt,hbm.observation],['retry',HBM_INDEX,indexAt,null]);
 assert.deepEqual(contract.map(x=>[x.status,x.sourceUrl,x.retrievedAt,x.observation]),[
  ['partial-retry',CHIP_INDEX,indexAt,null],['retry',article,articleAt,null]
 ]);
 const invalid=await collectChips({now,reuse:['hbm'],load:async url=>({url,body:Buffer.from('invalid'),retrievedAt:indexAt})});
 assert.equal(invalid.documents.length,0);
 const bad=parseIntakeAuditPreview(projectIntakeAudit(invalid.audit,{completedAt}),Date.parse(completedAt)).sectionChecks.get('contracts_table')[0];
 assert.deepEqual([bad.status,bad.sourceUrl,bad.retrievedAt],['retry',CHIP_INDEX,indexAt]);
});
