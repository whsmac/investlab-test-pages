import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {collectChips,CHIP_INDEX} from '../scripts/phase15-chip-intake.mjs';
const at='2027-01-12T12:00:00.000Z',old='https://www.trendforce.com/presscenter/news/20261229-13376.html',fresh='https://www.trendforce.com/presscenter/news/20270112-20001.html';
test('B286 contract and inventory sections show existing audit, not extra tracker slots or storage decisions',()=>{
 const audit=[
 {feed:'contracts',status:'checked',editions:[{url:old,status:'archive-reuse',published:'2026-12-29'},{url:fresh,status:'retry',httpStatus:403}]},
 {feed:'contracts',status:'candidate',kind:'전망',quarter:'2027-Q2',published:'2027-01-12',url:fresh,retrievedAt:at},
 {feed:'inventory-research',status:'estimate',reportDay:'2026-12-29',published:'2026-12-30',url:'https://news.einfomax.co.kr/news/articleView.html?idxno=1234567',retrievedAt:at},
 {feed:'inventory-quantity',status:'candidate',kind:'보고',quarter:'2026-Q4',published:'2027-01-12',url:fresh,retrievedAt:at}
 ];
 const p=projectIntakeAudit(audit,{completedAt:at}),parsed=parseIntakeAuditPreview(p,Date.parse(at));
 assert.equal(p.items.length,47);assert.equal(parsed.items.size,47);assert.equal(parsed.sectionChecks.size,3);
 const reader={view:()=>({data:parsed})};
 assert.match(intakeAuditSummary(reader,'contracts_table'),/archive-reuse.*2026-12-29.*HTTP 403.*전망.*2027-Q2/);
 assert.match(intakeAuditSummary(reader,'contracts_band'),/보고 대상 분기 2027-Q2/);
 assert.match(intakeAuditSummary(reader,'inventory'),/추정.*보고서 기준 2026-12-29.*보고 대상 분기 2026-Q4/);
 assert.ok(p.sections.every(r=>r.stored===false&&r.formalOutcome===null));
 const forged=structuredClone(p);forged.sections[0].id='vix';assert.throws(()=>parseIntakeAuditPreview(forged,Date.parse(at)));
});
test('B287 B229 archived TrendForce report is reused without reading it again; new publication remains eligible',async()=>{
 const calls=[];
 const r=await collectChips({now:new Date(at),reuse:['hbm'],load:async url=>{
  calls.push(url);assert.notEqual(url,old);
  const index=[old,fresh].map(u=>'<a class="title-link" href="'+new URL(u).pathname+'"><strong>DRAM SSD</strong></a>').join('');
  const page='<link rel="canonical" href="'+fresh+'">"datePublished": "2027-01-12T10:00:00+08:00"<article><p>Enterprise SSD prices are expected to rise by 3–6% QoQ in 1Q27.</p></article>';
  return {url,retrievedAt:at,body:Buffer.from(url===CHIP_INDEX?index:page)};
 }});
 assert.deepEqual(calls,[CHIP_INDEX,fresh]);assert.equal(r.documents.length,1);
 const oldAudit=r.audit.find(a=>a.editions).editions.find(e=>e.url===old);
 assert.equal(oldAudit.status,'archive-reuse');assert.equal(oldAudit.retrievedAt,undefined);
 const p=projectIntakeAudit(r.audit,{completedAt:at});
 assert.equal(p.sections.find(s=>s.id==='contracts_table').checks.find(c=>c.sourceUrl===old).retrievedAt,null);
});
