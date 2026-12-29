// Offline, non-decisional audit. Takes data already authorized and restored by the owner reader.
// Outputs counts, dates and definition checks only. No document bodies, session ids or prices.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewMap} from './phase15-b202-review.mjs';
import {DAILY} from '../src/market/phase15-account-daily.mjs';
import {parseFeed,compareIndexCloses} from '../scripts/phase15-account-collect.mjs';
import {H41_BASIS_REFERENCE as ref} from '../src/market/phase15-h41-basis-reference.mjs';
import {INDEPENDENT_CHIP_GLOSSARY as terms} from '../src/market/phase15-independent-glossary.mjs';
export async function reviewAccount({files,releases,load,end}){
 const prior=JSON.parse(readFileSync(new URL('../docs/phase15-b201-offline-evidence-20261229.json',import.meta.url)));
 const review=reviewMap(prior),history={},series={};
 const get=async name=>Buffer.from(await files.find(x=>x.name===name).arrayBuffer());
 assert.equal(new Set(files.map(f=>f.name)).size,41);
 for(const k of ['djia','comp','sox','hy','nq','sentiment','trader','vix','vixfred']){
  const base=(await parseFeed(k,await get(k==='vixfred'?'VIXCLS.csv':DAILY[k].file),end)).rows;
  const {rows,pending}=await parseFeed(k,await load(k),end);
  series[k]=rows;
  const known=new Map(base.map(x=>[x.date,x.value]));
  const common=rows.filter(r=>known.has(r.date));
  const revised=common.filter(r=>known.get(r.date)!==r.value);
  const candidates=releases.filter(r=>r.feed===k);
  history[k]={through:base.at(-1).date,sourceThrough:rows.at(-1).date,pending,common:common.length,
   changed:revised.map(r=>r.date),revisionRestored:revised.filter(x=>candidates.some(r=>r.asOf===x.date&&r.state==='revision'&&r.value===x.value)).length,
   restoredNew:rows.filter(x=>!known.has(x.date)&&candidates.some(r=>r.asOf===x.date&&r.state==='observation'&&r.value===x.value)).length};
 }
 const index={};
 for(const feed of ['comp','sox']){
  const {rows}=await parseFeed('giw'+feed,await get(DAILY['giw'+feed].file),end);
  index[feed]=compareIndexCloses(feed,series[feed],rows);
 }
 const ap=JSON.parse((await get('AP_DJIA_COMP_reported_closes_20261228.json')).toString());
 const reported=ap.rows.map(({id,close})=>({id,day:ap.observedOn,agrees:series[id==='dow'?'djia':'comp'].some(r=>r.date===ap.observedOn&&r.value===close)}));
 const vix=releases.filter(r=>r.feed==='vix');
 const last=state=>vix.filter(r=>r.state===state).map(r=>r.asOf).sort().at(-1)??null;
 const weekly={};
 for(const [id,e] of Object.entries(ref.rows)){
  const w=releases.find(x=>x.id===id&&x.weekly).weekly;
  const a=w.find(x=>x.asOf===ref.observation),prev=w.find(x=>Date.parse(a.asOf)-Date.parse(x.asOf)===604800000);
  weekly[id]={weeks:w.length,observation:a.asOf,averageMatches:a.value===e.average,
   weeklyChangeMatches:a.value-prev.value===e.averageWeeklyChange,differsFromWednesday:a.value!==e.wednesday};
 }
 const selected=review.filter(x=>['account-date','h41-different-column','glossary-recheck','inventory-quantity'].includes(x.reason));
 const inventory=releases.filter(r=>r.format==='P15_INVENTORY_1').map(r=>({month:r.month,published:r.published,range:true,observationDay:r.asOf}));
 return {formalResult:null,slots:prior.summary.slots,prior:prior.summary.prior,reviewed:selected,history,index,reported,
  vix:{matchedThrough:last('matched'),singleThrough:last('single')},weekly,inventory,
  glossary:{distinct:new Set(terms.map(r=>r.term)).size,defined:terms.filter(r=>r.definition.trim()).length,trackerEditionChecked:false}};
}
