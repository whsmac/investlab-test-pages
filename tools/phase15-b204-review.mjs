// Read-only support for a dated comparison. Owner data stay in memory. No acceptance writes.
import assert from 'node:assert/strict';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {DAILY,collectionBoundary} from '../src/market/phase15-account-daily.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {validIratesCdxRow} from '../src/market/phase15-irates-cdx-policy.mjs';
import {diagnose} from './phase15-b202-review.mjs';
import {INDEPENDENT_CHIP_GLOSSARY} from '../src/market/phase15-independent-glossary.mjs';
import {H41_BASIS_REFERENCE} from '../src/market/phase15-h41-basis-reference.mjs';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export function cmeColumns(lines,date,contract){
 const [selected,heading,row]=lines;
 assert.ok(selected.trim().endsWith('Selected'+date));
 const split=s=>s.split('|').map(x=>x.trim());
 assert.deepEqual(split(heading),['Month','Open','High','Low','Last','Change','Settle','Est. Volume','Prior day OI']);
 const cells=split(row);
 assert.equal(cells[0],contract);assert.equal(cells.length,9);
 const values=cells.slice(1,7).map(x=>{assert.match(x,/^[+-]?\d+(?:\.\d+)?$/);return Number(x)});
 const [open,high,low,last,,settle]=values;
 assert.ok(low>0&&settle>0&&low<=Math.min(last,open)&&high>=Math.max(last,open));
 return {last,settle,open,high,low};
}
function reference(csv,symbol,date){
 const [head,...rows]=csv.trim().split(/\r?\n/);
 assert.equal(head,'observation_date,'+symbol);
 const hits=rows.map(r=>r.split(',')).filter(([d])=>d===date);
 assert.equal(hits.length,1);assert.match(hits[0][1],/^\d+(?:\.\d+)?$/);
 return Number(hits[0][1]);
}
export async function review204({dir,files,releases,history,cme,status,read}){
 const previous=await diagnose(dir);
 assert.equal(previous.slots,354);assert.equal(previous.review.length,26);
 const get=async name=>Buffer.from(await files.find(f=>f.name===name).arrayBuffer());
 const json=async name=>JSON.parse(await get(name));
 const source=name=>JSON.parse(readFileSync(join(dir,name+'.json')));
 const trend=source('market-trends-public-review').observations;
 const quote=(ticker,day)=>Number(trend.find(r=>r.ticker===ticker&&r.trading_date===day).close_price);
 const fx=name=>source(name).rows.find(r=>r.ticker==='USDKRW'&&r.date==='2026-12-24').close;
 const tn=reference(read('DGS10'),'DGS10','2026-12-21'),krw=reference(read('DEXKOUS'),'DEXKOUS','2026-12-24');
 const nq=cmeColumns(cme.nq,'Thursday, 24 Dec 2026','MAR 27'),cl=cmeColumns(cme.cl,'Wednesday, 23 Dec 2026','FEB 27');
 const oil=Number(quote('CL=F','2026-12-23').toFixed(2));
 const checks={us10y:{day:'2026-12-21',alternative:'DGS10',tnxMinusDgs10Bp:Number(((quote('^TNX','2026-12-21')-tn)*100).toFixed(3))},
  usdkrw:{day:'2026-12-24',primaryMatchesH10:fx('portfolio-public-history')===krw,yahooMatchesH10:fx('recent-usdkrw-history')===krw},
  wti:{day:'2026-12-23',contract:'FEB 27',matchesLast:oil===cl.last,matchesSettlement:oil===cl.settle}};
 const revisions={};
 for(const feed of ['sentiment','nq']){
  const spec=DAILY[feed],base=await get(spec.file);
  const archive=(await parseFeed(feed,base,'2026-12-28')).rows;
  const latest=await parseFeed(feed,Buffer.from(read(feed)),'2026-12-28');
  const map=new Map(archive.map(x=>[x.date,x.value]));
  const shared=latest.rows.filter(x=>map.has(x.date)),changes=shared.filter(x=>map.get(x.date)!==x.value);
  assert.equal(changes.length,1);
  const changed=changes[0];
  assert.equal(changed.date,collectionBoundary(feed));
  const held=releases.filter(r=>r.feed===feed&&r.asOf===changed.date);
  assert.equal(held.length,1);assert.equal(held[0].state,'revision');assert.equal(held[0].value,changed.value);
  const chunks=history.filter(r=>r.key===(feed==='nq'?'nq-b160':'cnn-b188'));
  assert.equal(chunks.length,1);
  const view=overviewModel({...byId.get(spec.id),rows:[]},'1m',chunks,releases);
  assert.ok(!view.points.some(r=>r.date===changed.date&&r.value===changed.value));
  revisions[feed]={shared:shared.length,changed:changes.length,day:changed.date,provisional:latest.pending,
   restoredAsRevision:true,revisionUsed:false,historyThrough:chunks[0].rows.at(-1).date,referenceThrough:view.view.latest.date};
  if(feed==='nq'){
   const [,open,,high,low]=base.toString().trim().split(/\r?\n/).at(-1).split(',');
   const other=await json('TradingCommodity_NQ_public_close_20261224.json');
   Object.assign(revisions.nq,{contract:'MAR 27',openHighLowMatch:[nq.open,nq.high,nq.low].every((v,i)=>v===Number([open,high,low][i])),
    archivedMatchesLast:map.get(changed.date)===nq.last,revisionMatchesSettle:changed.value===nq.settle,
    secondaryCloseMatchesSettle:other.rows.find(x=>x.date===changed.date).close===nq.settle,
    followingPointIsSeparate:view.points.at(-1).breakBefore===true});
  }
 }
 const annual=await json('FactSet_SP500_annual_margin_growth_20261218.json');
 const prior=await json('FactSet_SP500_CY2027_growth_prior_editions_20261229.json');
 const member=await json('FilingsReport_NDX_member_quarterly_20261223.json');
 const target=annual.rows.find(x=>x.year===2027);
 assert.ok(target.status==='estimate'&&Number.isFinite(target.revenueGrowthPct)&&Number.isFinite(target.netMarginPct));
 const forecast={sp500:{annualEdition:annual.reportDate,annualFields:['revenueGrowthPct','netMarginPct'],
  previousEarnings:prior.rows.filter(x=>x.metric==='earnings').length,previousRevenue:prior.rows.filter(x=>x.metric==='revenue').length},
  nasdaq100:{basis:member.basis,forecast:member.forecast,through:member.rows.at(-1).quarter,quarters:member.rows.length}};
 const rates=JSON.parse(read('rates'));
 const date=Object.keys(rates).filter(x=>rates[x]?.idx?.['CDX.NA.HY']?.['5y']).sort().at(-1);
 const row=rates[date].idx['CDX.NA.HY']['5y'];
 assert.ok(validIratesCdxRow('cdx_hy',[date,String(row.bp),row.exp,row.n,row.model]));
 const inventory=releases.filter(r=>r.id==='inventory');
 const research=inventory.find(r=>r.format==='P15_INVENTORY_RESEARCH_1');
 assert.ok(research&&research.asOf===null&&inventory.some(r=>r.format==='P15_INVENTORY_1'));
 const weekly=['tga','bank_reserves'].map(id=>{
  const w=releases.find(r=>r.id===id&&r.weekly).weekly;
  const a=w.find(r=>r.asOf===H41_BASIS_REFERENCE.observation);
  return {id,averageMatches:a.value===H41_BASIS_REFERENCE.rows[id].average,points:w.length};
 });
 return {formalResult:null,trackerCompared:false,slots:previous.slots,prior:previous.prior,review:previous.review,
  summaryDates:previous.briefing,checks,revisions,forecast,weekly,
  cdxHy:{date,model:row.model,expiry:row.exp,benchmark:false},
  inventory:{reportDay:research.reportDay,pressDay:research.published,groups:['supplier-approx','us-cloud-range','pc-smartphone-direction'],trackerEditionVerified:false},
  independentGlossary:new Set(INDEPENDENT_CHIP_GLOSSARY.map(t=>t.term)).size,
  status};
}
