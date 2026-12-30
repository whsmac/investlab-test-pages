import test from 'node:test';
import assert from 'node:assert/strict';
import {collectGpu,collectPairs,reviewHbm} from '../scripts/phase15-account-collect.mjs';
import {gpuUrl} from '../src/market/phase15-account-gpu.mjs';
import {QUARTERS} from '../src/market/phase15-account-pairs.mjs';
import {hbmReport} from '../src/market/phase15-hbm-freshness.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {publicHttpFailure} from '../scripts/phase15-source-gate.mjs';
const now=new Date('2026-12-30T21:00:00.000Z'),at=now.toISOString();
test('GPU, HBM and quarter definition failure retains requested source but no unverified observation day or report date',async()=>{
 for(const http of [false,true]){
  const calls=[],load=async url=>{calls.push(url);if(http)throw publicHttpFailure(403);return {url,retrievedAt:at,body:Buffer.from('invalid report')};};
  const gpu=await collectGpu({now,load}),pairs=await collectPairs({now,load,reuse:['bounds']}),hbm=await reviewHbm({now,load});
  assert.equal(gpu.documents.length+pairs.documents.length,0);
  assert.deepEqual(calls,[gpuUrl('2026-12'),QUARTERS.ndx.url,QUARTERS.spx.url,hbmReport('2026-12-30')]);
  const parsed=parseIntakeAuditPreview(projectIntakeAudit([...gpu.audit,...pairs.audit,hbm],{completedAt:at}),+now);
  const rows=[['gpu_price','gpu',calls[0]],['nasdaq100_growth_margin','ndx',calls[1]],['sp500_growth_margin','spx',calls[2]],['hbm_price','hbm',calls[3]]];
  for(const [id,feed,url] of rows){
   const r=parsed.items.get(id).find(x=>x.feed===feed);
   assert.deepEqual([r.status,r.sourceUrl,r.retrievedAt,r.observation,r.reportDay,r.publishedOn,r.httpStatus],['retry',url,http?null:at,null,null,null,http?403:null]);
  }
 }
});
test('validated HBM no-quote report still retains date and does not create a price',async()=>{
 const url=hbmReport('2026-12-30'),body='<link rel="canonical" href="'+url+'">SEMIX-MR-20261230-01<tr><td>HBM3E Chip</td><td>posted</td><td>No Record</td></tr>';
 const r=await reviewHbm({now,load:async()=>({url,retrievedAt:at,body:Buffer.from(body)})});
 const row=parseIntakeAuditPreview(projectIntakeAudit([r],{completedAt:at}),+now).items.get('hbm_price').find(x=>x.feed==='hbm');
 assert.deepEqual([row.status,row.reportDay,row.observation,row.candidates],['no-new-quote','2026-12-30',null,0]);
});
