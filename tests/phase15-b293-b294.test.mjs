import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectSources} from '../scripts/phase15-source-timing.mjs';
import {publicHttpFailure} from '../scripts/phase15-source-gate.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
const at='2026-12-30T12:00:00.000Z',day='2026-12-28';
const url='https://fred.stlouisfed.org/series/BAMLH0A0HYM2',csv=dailyUrl('hy','2026-12-29');
test('B293 source status attaches to actual CSV response and preserves prior peer-gap failure',async()=>{
 const record={feed:'hy',status:'peer-gap-retry',sourceUrl:csv,retrievedAt:at},prior={feed:'hy',status:'retry'};
 const entries=new Map([['hy@2026-12-29',{feed:'hy',rows:[{date:day,value:3.2}],meta:{url:csv,retrievedAt:at,end:'2026-12-29'}}]]);
 const audit=[prior,record];
 const page='<link rel="canonical" href="'+url+'">"alternateName": "BAMLH0A0HYM2" 2026-12-29: <span class="series-meta-observation-value">3.3</span> "dateModified": "2026-12-29T19:00:00-06:00" <span class="updated-text text-link" title="Dec 31, 2026">';
 await inspectSources(entries,audit,async u=>({url:u,retrievedAt:at,body:Buffer.from(page)}));
 assert.equal(record.status,'peer-gap-retry');assert.equal(prior.publication,undefined);assert.equal(record.publication.alignment,'csv-behind');
 const p=projectIntakeAudit(audit,{completedAt:at}),data=parseIntakeAuditPreview(p,Date.parse(at));
 const row=data.items.get('hy_spread').find(c=>c.role==='source-status');
 assert.equal(row.observation,null);assert.equal(row.sourceThrough,'2026-12-29');
 assert.match(intakeAuditSummary({view:()=>({data})},'hy_spread'),/별도 원천 상태 진단.*publication-csv-behind.*원천 갱신 2026-12-30T01:00:00.000Z.*다음 공표 예정 2026-12-31/);
 await inspectSources(entries,audit,async()=>{throw publicHttpFailure(429)});
 assert.equal(record.metadataIssue.httpStatus,429);assert.equal(record.metadataIssue.url,url);
 const p2=projectIntakeAudit(audit,{completedAt:at}),d2=parseIntakeAuditPreview(p2,Date.parse(at));
 assert.match(intakeAuditSummary({view:()=>({data:d2})},'hy_spread'),/metadata-retry.*HTTP 429/);
});
test('B294 comparisons remain distinct from Yahoo and intraday sentiment is not a final observation',()=>{
 const p=projectIntakeAudit([
 {feed:'yvix',status:'checked',latest:day,sourceUrl:dailyUrl('yvix','2026-12-29',day),retrievedAt:at,peers:[{source:'vix',common:10,different:[day]},{source:'vixfred',common:0,different:[]}]},
 {feed:'vix',status:'checked',latest:day,sourceUrl:dailyUrl('vix',day),retrievedAt:at},
 {feed:'vixfred',status:'checked',latest:day,sourceUrl:dailyUrl('vixfred',day),retrievedAt:at,publication:{url:'https://fred.stlouisfed.org/series/VIXCLS',day,alignment:'agree',modified:'2026-12-29T10:00:00-06:00',retrievedAt:at}},
 {feed:'sentiment',status:'checked',latest:day,snapshotReview:true,snapshot:{url:'https://feargreedflow.com/api/fear-greed',asOf:'2026-12-29T22:00:00Z',retrievedAt:at,tail:'2026-12-30',tailAhead:true,common:10,differences:1,latestAgrees:false,finalCloseConfirmed:false}}
 ],{completedAt:at});
 const d=parseIntakeAuditPreview(p,Date.parse(at)),v=d.items.get('vix');
 assert.equal(v.length,6);assert.equal(v[0].role,null);assert.equal(v[1].role,'comparison');assert.equal(v[5].role,'comparison-status');
 assert.equal(v.find(c=>c.status==='peer-differences').differenceCount,1);assert.equal(v.find(c=>c.status==='peer-no-overlap').overlapCount,0);
 assert.match(intakeAuditSummary({view:()=>({data:d})},'vix'),/비교 원천 공표 진단/);
 const s=d.items.get('cnn_fear_greed').find(x=>x.role==='source-status');
 assert.equal(s.observation,null);assert.equal(s.sourceThrough,null);assert.equal(s.reason,'tail-ahead-of-market-day');assert.equal(s.differenceCount,1);
 assert.equal(p.items.length,47);assert.equal(p.stored,false);
});
