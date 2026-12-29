import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {collect,privateSql} from '../scripts/phase15-account-collect.mjs';
import {collectResearch} from '../scripts/phase15-chip-intake.mjs';
import {industryIndex,pressUrl} from '../src/market/phase15-account-inventory.mjs';
import {fredStatus,sentimentStatus} from '../scripts/phase15-source-timing.mjs';
import {DAILY,collectionBoundary,dailyUrl,identityOf} from '../src/market/phase15-account-daily.mjs';
import {readReleases,readAccountHistory} from '../src/market/phase15-account-history.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {FEARGREEDFLOW_POSTCLOSE} from '../src/market/phase15-nq-sentiment-local-history.mjs';
const now=new Date('2026-12-29T22:00:00Z'),retrievedAt=now.toISOString();
const response=(url,s)=>({url,body:Buffer.from(s),retrievedAt});
const fred='<link rel="canonical" href="https://fred.stlouisfed.org/series/BAMLH0A0HYM2">"alternateName": "BAMLH0A0HYM2", "dateModified": "2026-12-28T08:10:00-06:00" 2026-12-24: <span class="series-meta-observation-value">1.23</span><span class="updated-text text-link" title="Dec 29, 2026">';
test('FRED publication and next scheduled release cannot stand for an observation',async()=>{
 const cfg={now,feeds:['hy'],load:async(k,d)=>response(dailyUrl(k,d),'observation_date,BAMLH0A0HYM2\n2026-12-24,1.23')};
 const {audit:[a]}=await collect({...cfg,loadStatus:async url=>response(url,fred)});
 assert.equal(a.status,'source-through-prior-date');
 assert.equal(a.latest,'2026-12-24');assert.equal(a.publication.nextReleaseDate,'2026-12-29');
 const rows=[{date:a.latest,value:2}];
 assert.equal(fredStatus('hy',fred,rows,retrievedAt).alignment,'value-review');
 assert.throws(()=>fredStatus('vixfred',fred,rows,retrievedAt));
 assert.throws(()=>fredStatus('hy',fred,rows,'2026-12-25T00:00:00Z'));
 const fail=await collect({...cfg,loadStatus:async()=>{throw Error()}});
 assert.equal(fail.audit[0].metadataRetry,true);assert.deepEqual(fail.documents,(await collect(cfg)).documents);
});
test('FearGreedFlow parallel snapshot checks dates without promoting a provisional point',()=>{
 const day='2026-12-28',rows=[{date:day,value:61}];
 const data={dates:[day],values:[61],asOf:retrievedAt};
 const check=x=>sentimentStatus(JSON.stringify({...data,...x}),rows,retrievedAt);
 assert.equal(check({}).finalCloseConfirmed,false);assert.equal(check({values:[62]}).differences,1);
 for(const patch of [{dates:[day,day],values:[61,61]},{values:[null]},{asOf:'2027-01-01T00:00:00Z'}])
  assert.throws(()=>check(patch));
});
const account=docs=>({auth:{getUser:async()=>({data:{user:{id:'a'}}})},from(){return {
 select(){return this},eq(){return this},like(_,p){this.p=p.slice(0,-1);return this},order(){return this},
 range(){const data=docs.filter(d=>d.document_key.startsWith(this.p)).map(d=>({...d,user_id:'a',module:'research_reference',revision:1}));return {data,count:data.length}}
}}});
const run=(value,seen=[])=>collect({now,seen,feeds:['sentiment'],load:async(k,d)=>response(dailyUrl(k,d),
 'date,value,rating\n2026-12-28,47,Neutral\n2026-12-29,'+value+',Neutral')});
test('a held B188 last row cannot swallow the next close or become a plotted value',async()=>{
 const {historyLast,last}=FEARGREEDFLOW_POSTCLOSE.receipt;
 assert.equal(DAILY.sentiment.through,historyLast);assert.equal(collectionBoundary('sentiment'),last);
 const {documents}=await run(51);
 const releases=await readReleases(account(documents),()=>true,{now:+now});
 const chunk={key:'cnn-b188',proof:'exact-receipt',rows:[{date:historyLast,value:45}]};
 const view=overviewModel({...byId.get('cnn_fear_greed'),rows:[]},'1m',[chunk],releases);
 assert.deepEqual(view.points.map(r=>r.date),[historyLast,'2026-12-29']);
 assert.equal(view.points[1].breakBefore,true);
 assert.deepEqual((await run(51,documents)).documents,[]);
});
test('later revisions stay separate regardless of read order, duplicates do not reappend',async()=>{
 const base=(await run(50)).documents,next=await run(51,base);
 assert.equal(next.documents.length,1);assert.equal(next.audit[0].lastRevision,'2026-12-29');
 const all=[...base,...next.documents];
 for(const arr of [all,[...all].reverse()]){
  const releases=await readReleases(account(arr),()=>true,{now:+now});
  assert.equal(releases.length,3);assert.ok(releases.every(x=>x.state==='revision'));
 }
 const replay=await run(51,all);
 assert.equal(replay.audit[0].lastRevision,'2026-12-29');assert.equal(replay.documents.length,0);
});
test('a non-boundary observation disguised as a revision is rejected on restore',async()=>{
 const {documents:[d]}=await run(51);
 const p={...d.payload,asOf:'2026-12-29',value:50};
 const key=d.document_key.slice(0,-24).replace('20261228','20261229')+createHash('sha256').update(identityOf(p)).digest('hex').slice(0,24);
 let rejected=0;
 assert.deepEqual(await readReleases(account([{document_key:key,payload:p}]),()=>true,{now:+now,onInvalid:()=>rejected++}),[]);
 assert.equal(rejected,1);
});
const link=pressUrl('1234567');
const list='<h4 class="titles"><a href="/news/articleView.html?idxno=1234567">반도체 재고</a></h4>';
const article='<link rel="canonical" id="canonical" href="'+link+'"><meta property="article:published_time" content="2026-12-21T12:00:00+09:00"><article id="article-view-content-div">'+
 '<p>삼성전자와 SK하이닉스, 미국 마이크론 등 글로벌 메모리 반도체 3사</p><p>삼성증권 연구원은 지난 15일 발간한 별도 보고서에서 메모리 3사의 재고가 현재 7주 내외</p>'+
 '<p>미국 하이퍼스케일러의 재고는 8~9주 수준</p><p>PC와 스마트폰 제조사들은 재고 주수가 상승하고 있다.</p></article>';
const get=(text=article,seen=[])=>collectResearch({seen,load:async url=>response(url,url===industryIndex?list:text)});
test('issuer estimate, customer range and directional commentary remain distinct on restore',async()=>{
 const {documents:[doc]}=await get();
 const [p]=await readReleases(account([doc]),()=>true,{now:+now});
 assert.deepEqual([p.supplierApprox,p.cloudLow,p.cloudHigh,p.consumerDirection],[7,8,9,'rising']);
 assert.equal(p.reportDay,'2026-12-15');assert.equal(p.published,'2026-12-21');
 assert.equal(p.asOf,null);assert.equal(p.value,undefined);
 assert.equal((await get(article,[doc])).documents.length,0);
 assert.equal((await get(article.replace('7주','4주'),[doc])).audit.at(-1).status,'revision-review');
 for(const patch of [{unit:'USD'},{supplierApprox:12},{consumerDirection:2},{asOf:p.published},{weekly:[]}]){
  const bad={...doc,payload:{...p,...patch}};
  assert.throws(()=>privateSql([bad]));
  assert.deepEqual(await readReleases(account([bad]),()=>true,{now:+now}),[]);
 }
});
test('scope, ambiguous dates and incomplete quotes hold, no guessed weekly levels',async()=>{
 for(const x of ['미국 하이퍼스케일러','8~9주','7주 내외','삼성증권','15일','미국 마이크론']){
  const r=await get(article.replace(x,''));
  assert.equal(r.documents.length,0);assert.equal(r.audit.at(-1).status,'scope-review');
 }
 const r=await collectResearch({reuse:['inventory'],load:()=>assert.fail()});
 assert.equal(r.audit[0].status,'phase1-reuse');
});
test('archive small capped pages recheck the account before every continuation',async()=>{
 let queries=0,checks=0;
 const c={auth:{getUser:async()=>({data:{user:{id:++checks>3?'other':'a'}}})},from(){return this},select(){return this},eq(){return this},
 in(_,keys){this.keys=keys;return this},limit(){queries++;return {data:this.keys.slice(0,2).map(document_key=>({document_key,user_id:'a',module:'research_reference',revision:1,payload:{body:'AA'}}))}}};
 await assert.rejects(readAccountHistory(c,()=>true));assert.equal(queries,3);
});
import {cmeColumns} from '../tools/phase15-b204-review.mjs';
test('CME last and settlement remain different fields and the date and contract must match',()=>{
 const day='Monday, 21 Dec 2026',row=['Selected'+day,'Month | Open | High | Low | Last | Change | Settle | Est. Volume | Prior day OI','MAR 27 | 10 | 14 | 9 | 13 | +1 | 12 | 365 | 40'];
 const r=cmeColumns(row,day,'MAR 27');
 assert.equal(r.last,13);assert.equal(r.settle,12);
 assert.throws(()=>cmeColumns(row,day,'JUN 27'));
 assert.throws(()=>cmeColumns(row,'Tuesday, 22 Dec 2026','MAR 27'));
 assert.throws(()=>cmeColumns([row[0],row[1].replace('Settle','Last'),row[2]],day,'MAR 27'));
});
test('offline review maps each prior mismatch once with no prices or acceptance in the output',async()=>{
 const {readFileSync}=await import('node:fs');
 const get=name=>JSON.parse(readFileSync(new URL('../docs/'+name,import.meta.url)));
 const r=get('phase15-b204-review-20261229.json'),b=get('phase15-b201-offline-evidence-20261229.json');
 const keys=a=>a.map(x=>x.itemId+'/'+x.criterion).sort();
 assert.deepEqual(keys(r.review),keys(b.cells.filter(x=>x.previous==='fail')));
 assert.equal(r.formalResult,null);assert.equal(r.trackerCompared,false);assert.equal(r.slots,354);
 assert.ok(!/"(value|user_id|price|document_key|payload|receipt)":/.test(JSON.stringify(r)));
 assert.ok(r.revisions.nq.archivedMatchesLast&&r.revisions.nq.revisionMatchesSettle);
 assert.ok(r.checks.wti.matchesSettlement&&!r.checks.wti.matchesLast);
 assert.ok(r.checks.usdkrw.primaryMatchesH10&&!r.checks.usdkrw.yahooMatchesH10);
 assert.ok(Object.values(r.revisions).every(x=>x.restoredAsRevision&&!x.revisionUsed));
});
