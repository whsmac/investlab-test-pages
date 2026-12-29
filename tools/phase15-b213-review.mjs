// Historical comparisons only. Includes no HTTP fetch, account write or decision change.
import {readFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {loadPhase15,phaseOneEvidence} from '../src/market/phase15-model.mjs';
import {reviewQueue} from './phase15-b210-review.mjs';
import {dependencies} from './phase15-b211-review.mjs';
import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
import {supplierReports,hyAnnex,hySettlement} from '../src/market/phase15-source-brief.mjs';
import {DAILY} from '../src/market/phase15-account-daily.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {pairIdentity,pairedSeries,rateWindows,NDX_DIGEST,RATE_BASE,RATE_START} from '../src/market/phase15-account-pairs.mjs';
const json=(dir,f)=>JSON.parse(readFileSync(join(dir,f),'utf8'));
const dates=['2026-12-23','2026-12-24','2026-12-28'];
const round=n=>Number(n.toFixed(4));
async function previousRows(pub,fred,cells){
 const state=await loadPhase15({origin:'http://127.0.0.1:8765/market-trends.html',today:new Date('2026-12-29T06:20:00Z'),fetcher:async url=>{
  const f=basename(new URL(url).pathname);
  return new Response(readFileSync(join(f.startsWith('fomc-')?'docs/phase2':pub,f)),{headers:{'content-type':'application/json'}});
 }});
 const inputs=new Map(phaseOneEvidence(state).map(({id,rows})=>[id,{rows,source:'Yahoo Finance · phase 1'}]));
 for(const k of ['djia','comp','sox']){
  const {rows}=await parseFeed(k,readFileSync(join(fred,k)),dates[2]);
  inputs.set(DAILY[k].id,{rows,source:DAILY[k].series});
 }
 const checks=cells.filter(c=>c.note?.includes('prior-visible-row-match')).map(({itemId:id,criterion})=>{
  assert.equal(criterion,'value_source');
  const {rows,source}=inputs.get(id);
  const v=dates.map(d=>{
   const matches=rows.filter(r=>r.date===d);
   assert.equal(matches.length,1);assert.ok(Number.isFinite(matches[0].value));return matches[0].value;
  });
  const rate=id==='us10y';
  const changes=a=>a.slice(1).map((b,i)=>round(rate?(b-a[i])*100:100*(b/a[i]-1)));
  const [prior,current]=changes(v);
  return {id,source,unit:rate?'bp':'%',prior,current,opposite:prior*current<0,
   ifLevelsRoundedFirst:changes(v.map(x=>Math.round(x*100)/100))};
 });
 assert.equal(new Set(checks.map(c=>c.id)).size,7);
 return {dates,kind:'reported observations, computed moves only',checks,opposite:checks.filter(r=>r.opposite).length};
}
function collisions(rows,group,field){
 const by=new Map();
 for(const r of rows){
  const k=group(r);
  if(!by.has(k))by.set(k,[]);
  by.get(k).push(r);
 }
 const mixed=[...by.values()].filter(g=>new Set(g.map(r=>r[field])).size>1);
 return {buckets:by.size,ambiguous:mixed.length,days:mixed.flat().length,example:mixed[0]??[]};
}
function credit(rates){
 const quotes=Object.entries(rates).flatMap(([date,r])=>{
  const q=r.idx?.['CDX.NA.HY']?.['5y'];
  if(q?.exp!==hySettlement.maturity||date>hySettlement.valuation)return [];
  assert.ok(Number.isFinite(q.price)&&Number.isFinite(q.bp));
  return [{date,price:q.price,bp:q.bp}];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 assert.equal(quotes.length,61);
 // Calendar partitions are not proof of the version actually traded.
 const before=quotes.filter(r=>r.date<hyAnnex.annex);
 return {source:'https://irates.today/credit.html',kind:'daily median / model bp',maturity:hySettlement.maturity,
  first:quotes[0].date,last:quotes.at(-1).date,observations:quotes.length,beforeAnnex:before.length,
  beforeAnnexPriceToBp:collisions(before,r=>r.price,'bp'),beforeAnnexRoundedBpToPrice:collisions(before,r=>Math.round(r.bp),'price'),
  fromAnnex:quotes.slice(before.length),versionConfirmed:false,closeConfirmed:false,missing:['RED','version','side','close time and zone']};
}
function members(d){
 assert.equal(d.forecast,false);
 const packet={feed:'ndx',membership:d.membershipAsOf,retrievedAt:d.retrievedAt,
  coverage:[d.coveredCompanies,d.totalCompanies,d.coveredCompanies,d.latestMarginCompanies,d.latestGrowthCompanies],
  rows:d.rows.map(r=>[r.quarter,r.revenueGrowthPct,r.netMarginPct])};
 assert.equal(createHash('sha256').update(pairIdentity(packet)).digest('hex'),NDX_DIGEST);
 const [s]=pairedSeries([packet]);
 const [,,n,m,g]=s.coverage;
 return {source:d.source,basis:d.basis,kind:d.status,periods:s.pair.length,last:s.pair.at(-1).quarter,
  series:s.series,commonSampleSizeBounds:[Math.max(0,m+g-n),Math.min(m,g)],membersIdentified:false,forecast:null};
}
export async function review213(pub,fred,cache,archive){
 const {cells}=json('docs','phase15-b192-live-acceptance-20261229.json'),q=reviewQueue(),work=dailyReviewWorklist();
 const deps=dependencies(cells,q.tasks),prior=json('docs','phase15-b211-review-20261229.json');
 assert.deepEqual(prior.tasks,q.tasks);assert.deepEqual(prior.remaining,deps);
 assert.deepEqual(q.decisions,{pass:75,fail:26,blocked:253});
 assert.equal(work.length,47);assert.equal(cells.length,59*6);
 const known=new Set(json(pub,'keys').map(r=>r.document_key));
 assert.deepEqual(rateWindows(known,RATE_BASE),[]);
 const windows=rateWindows(known,'2026-12-29');
 assert.deepEqual(windows,[{start:'2026-12-29',end:'2026-12-29'}]);
 const inventory=supplierReports.filter(r=>r.date==='2026-10-28');
 assert.equal(inventory.length,2);assert.deepEqual(quantitySeries(supplierReports),[]);
 return {batch:'B213',asOf:'2026-12-29',offline:true,liveReads:0,writes:0,trackerCompared:false,formalResult:null,
  indicators:work.length,slots:cells.length,decisions:q.decisions,accepted:0,review:'phase15-b211-review-20261229.json',
  tasksVerified:q.tasks.length,recheckBoth:q.tasks.filter(t=>t.next==='tracker-row-and-display').length,
  displayIfUnchanged:q.tasks.filter(t=>t.next==='same-edition-display-or-recheck-both').map(t=>t.item),
  previouslyVisible:await previousRows(pub,fred,cells),cdx:credit(json(cache,'rates')),
  ndx:members(json(archive,'FilingsReport_NDX_member_quarterly_20261223.json')),inventory,quantity:null,
  boundsPlanOnly:{reusedDays:1+(Date.parse(RATE_BASE)-Date.parse(RATE_START))/86400000,windows}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review213(...process.argv.slice(2)),null,2));
