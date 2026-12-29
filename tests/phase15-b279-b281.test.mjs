import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {dailyFngHandoff} from '../scripts/prepare-phase15-fng-intake.mjs';
import {planReviewReplay,reviewReplayState,priorReviewFile,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
import {renderPrimaryPublicReference} from '../src/ui/phase15-primary-public-reference.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
globalThis.document={createElement:t=>new Node(t)};
const now=new Date('2026-12-30T15:00:00.000Z'),stamp='2026-12-30T14:00:00.000Z';
const row=(day,v)=>[day,String(v),String(Date.parse(day)/1000),'Extreme Fear'];
const response=(url,day,v)=>({url,retrievedAt:stamp,body:Buffer.from(JSON.stringify({name:'Fear and Greed Index',metadata:{error:null},data:[{value:String(v),timestamp:row(day,v)[2],value_classification:'Extreme Fear'}]}))});
const handoff=async responses=>dailyFngHandoff({now,knownThrough:'2026-12-28',authorize:u=>u,cached:u=>responses.find(r=>r.url===u)});
const candidate=v=>({format:'P15_FNG_SOURCE_REVIEW_1',kind:'보고',stored:false,source:FNG_DEFAULT,status:'candidate-ready',asOf:'2026-12-29',retrievedAt:stamp,rows:[row('2026-12-29',v)],missingDays:0});
test('B279 saved reference plus two shared responses retains all three, then rolling history survives fourth and repeat',async()=>{
 const first=await handoff([response(FNG_DEFAULT,'2026-12-29',14),response(FNG_DEFAULT+'?limit=1','2026-12-29',15)]);
 const a=planReviewReplay('fng-source',first.pending);
 const p=parseReviewPreview(a.carry,'fng-source',+now);
 assert.equal(p.previousRows[0][1],'12');assert.equal(p.previousRetrievedAt,null);
 assert.equal(p.additionalReports[0].rows[0][1],'15');assert.equal(p.additionalReports[0].source,FNG_DEFAULT+'?limit=1');
 const b=planReviewReplay('fng-source',candidate(16),a.carry);
 const q=parseReviewPreview(b.carry,'fng-source',+now);
 assert.equal(b.carry.writeInput,null);assert.equal(q.previousRetrievedAt,null);
 assert.deepEqual([q.rows[0][1],q.previousRows[0][1],...q.additionalReports.map(r=>r.rows[0][1])],['16','12','15','14']);
 for(const v of [12,14,15,16]){
  const r=planReviewReplay('fng-source',candidate(v),b.carry);
  assert.equal(r.pending,null);assert.equal(r.audit.status,'unresolved-same-date-conflict');
 }
 const ui=renderPrimaryPublicReference({id:'fear_greed'},'1m',{reviewReader:{view:()=>({status:'ready',data:q})}});
 for(const v of [12,14,15,16])assert.match(ui.textContent,new RegExp(v+' 포인트'));
 assert.match(ui.textContent,/정확한 조회시각 미확인/);assert.match(ui.textContent,/자동 적용 보류/);
 assert.throws(()=>parseReviewPreview({...b.carry,additionalReports:[...b.carry.additionalReports,b.carry.additionalReports[0]]},'fng-source',+now));
});
test('B279 bounded rolling history stages overflow separately and retains previous alternatives',()=>{
 let prior=planReviewReplay('fng-source',candidate(0)).carry;
 for(let v=1;v<=16;v++)prior=planReviewReplay('fng-source',candidate(v),prior).carry;
 assert.equal(parseReviewPreview(prior,'fng-source',+now).additionalReports.length,15);
 const result=planReviewReplay('fng-source',candidate(17),prior);
 assert.equal(result.audit.status,'same-date-conflict-capacity');assert.equal(result.carry,prior);
 assert.equal(result.pending.writeInput,null);assert.equal(parseReviewPreview(result.pending,'fng-source',+now).rows[0][1],'17');
});
const finra=(additions,at)=>({format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:at,publication:null,additions,revisions:[],gap:false,stored:false});
test('B280 stale FINRA edition cannot overwrite staged newer months; older revisions remain explicit delta',async()=>{
 const at='2027-02-22T15:00:00.000Z',later='2027-02-23T15:00:00.000Z';
 const first=planReviewReplay('finra',finra([['2027-01',1500000],['2026-12',1400000]],at));
 const same=planReviewReplay('finra',finra([['2026-12',1400000]],later),first.carry);
 assert.equal(same.pending,null);assert.equal(same.audit.status,'source-behind-staged');
 const change=planReviewReplay('finra',finra([['2026-12',1401000]],later),first.carry);
 assert.equal(change.audit.status,'older-edition-review');assert.deepEqual(change.carry.additions,first.carry.additions);assert.equal(change.carry.retrievedAt,first.carry.retrievedAt);assert.equal(change.carry.olderReports.length,1);
 assert.equal(parseReviewPreview(change.pending,'finra',Date.parse(later)).additions[0][1],1401000);
 const dir=await mkdtemp(join(tmpdir(),'p15-b280-'));
 try{
  await writeFile(join(dir,'finra-pending.json'),JSON.stringify(change.pending),{mode:0o600});
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({finra:change.carry},new Date(later))),{mode:0o600});
  assert.deepEqual((await priorReviewFile(dir,'finra')).additions,first.carry.additions);
 }finally{await rm(dir,{recursive:true,force:true});}
});

import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {IRATES_CDX_SOURCE} from '../src/market/phase15-irates-cdx-policy.mjs';
test('B281 exact CDX lane and FNG replay diagnostics are visible, source remains allowlisted and non-receipt',()=>{
 const data=projectIntakeAudit([
  {feed:'cdx_ig',status:'retry',httpStatus:403,source:IRATES_CDX_SOURCE},
  {feed:'cdx_hy',status:'candidate-review',asOf:'2026-12-29'},
  {feed:'fng-source',status:'unresolved-same-date-conflict'},
  {feed:'unknown_lane',status:'retry'},
 ],{completedAt:now.toISOString()});
 const parsed=parseIntakeAuditPreview(data,+now);
 assert.equal(parsed.items.size,47);
 assert.deepEqual(parsed.items.get('cdx_ig').map(r=>[r.feed,r.scope,r.httpStatus,r.sourceUrl]),[['cdx_ig','indicator',403,IRATES_CDX_SOURCE]]);
 assert.equal(parsed.items.get('cdx_hy')[0].kind,'보고/환산 추정');
 assert.equal(parsed.items.get('fear_greed')[0].status,'unresolved-same-date-conflict');
 const reader={view:()=>({data:parsed})};
 assert.match(intakeAuditSummary(reader,'cdx_ig'),/출처 https:\/\/irates.today\/cds_series.json.*HTTP 403/);
 const forged=structuredClone(data);forged.items.find(r=>r.id==='cdx_ig').checks[0].sourceUrl='https://irates.today/cds_series.json?secret=hidden';
 assert.equal(parseIntakeAuditPreview(forged,+now).items.get('cdx_ig')[0].sourceUrl,null);
 assert.ok(data.items.every(r=>r.stored===false&&r.formalOutcome===null));
});
