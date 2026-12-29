import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {auditSourceDay,validAuditDate} from '../src/market/phase15-intake-audit-dates.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {beginReviewStateStore,inspectReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {planReviewReplay,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
const at='2026-12-29T15:05:00.000Z',later='2026-12-29T16:05:00.000Z',day='2026-12-30';
const kr='https://www.vlsi.kr/ko/daily-silicon-2026-12-30-ko/',tw='https://www.trendforce.com/presscenter/news/20261230-20001.html';
test('diagnostic source dates respect registered publication clocks but not future timestamps or unknown sources',()=>{
 assert.equal(auditSourceDay('lta',kr,at),day);
 assert.equal(auditSourceDay('inventory',tw,at),'2026-12-29');
 assert.equal(auditSourceDay('inventory',tw,later),day);
 assert.equal(validAuditDate(day,at,{feed:'lta',source:kr}),true);
 assert.equal(validAuditDate(day,at,{feed:'yvix',source:kr}),false);
 assert.equal(validAuditDate(day,at,{feed:'inventory',source:'https://www.vlsi.kr/unregistered'}),false);
 assert.equal(validAuditDate('2026-12-30T00:00:00+08:00',at,{feed:'inventory',source:tw}),false);
 assert.equal(validAuditDate('2026-12-30T00:00:00+08:00',later,{feed:'inventory',source:tw}),true);
});
test('collector projection and browser preview agree at midnight; HBM report day is not quote day',()=>{
 const rows=[{feed:'inventory-research',status:'estimate',published:day,url:kr},{feed:'contracts',status:'candidate',published:day,url:tw},{feed:'hbm',status:'no-new-quote',day:'2026-12-29',url:'https://semixclub.com/report/2026-12-29'}];
 const p=projectIntakeAudit(rows,{completedAt:at}),parsed=parseIntakeAuditPreview(p,Date.parse(at));
 assert.equal(p.items.length,47);
 assert.equal(parsed.sectionChecks.get('inventory')[0].publishedOn,day);
 assert.equal(parsed.sectionChecks.get('contracts_table')[0].publishedOn,null);
 assert.equal(parsed.items.get('hbm_price')[0].reportDay,'2026-12-29');
 assert.equal(parsed.items.get('hbm_price')[0].observation,null);
 const forged=structuredClone(p);forged.sections.find(x=>x.id==='contracts_table').checks[0].publishedOn=day;
 assert.throws(()=>parseIntakeAuditPreview(forged,Date.parse(at)));
});
test('checkpoint preflight reads only, does not remove locks or expose private paths',async()=>{
 const d=await mkdtemp(join(tmpdir(),'p15-b289-'));let s;
 try{
  const inspect=()=>inspectReviewStateStore(d,{now:new Date(at)});
  assert.equal((await inspectReviewStateStore()).status,'run-directory-only');
  assert.equal((await inspectReviewStateStore('relative')).status,'invalid-directory');
  assert.equal((await inspect()).status,'checkpoint-initial');assert.deepEqual(await readdir(d),[]);
  s=await beginReviewStateStore(d,{now:new Date(at)});
  const lock=await inspect();assert.equal(lock.status,'locked');assert.equal(lock.stored,false);assert.equal(lock.executed,false);assert.equal(lock.readOnly,true);assert.ok(!JSON.stringify(lock).includes(d));
  const finra={format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:at,publication:null,additions:[],revisions:[{month:F.rows[0][0],previous:F.rows[0][1],reported:1400000}],gap:false,stored:false};
  await s.save(reviewReplayState({finra:planReviewReplay('finra',finra).carry},new Date(at)));await s.release();
  const file=join(d,REVIEW_STATE_FILE),before=await readFile(file,'utf8'),st=await inspect();
  assert.equal(st.status,'checkpoint-reused');assert.equal(st.feeds,1);assert.equal(st.asOf,at);assert.equal(await readFile(file,'utf8'),before);
  assert.equal((await inspectReviewStateStore(d,{now:new Date('2026-12-28T00:00:00.000Z')})).status,'checkpoint-invalid');
  await writeFile(file,'bad',{mode:0o600});assert.equal((await inspect()).status,'checkpoint-invalid');assert.equal(await readFile(file,'utf8'),'bad');
 }finally{await s?.release();await rm(d,{recursive:true,force:true});}
});
