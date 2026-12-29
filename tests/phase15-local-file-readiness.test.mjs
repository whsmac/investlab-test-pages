import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {fileReadiness} from '../tools/phase15-local-file-readiness.mjs';
import {createPhase15LocalReaders} from '../src/market/phase15-local-readers.mjs';
import {LOCAL_BATCH_GROUPS} from '../src/market/phase15-local-file-batch.mjs';
const asOf='2026-12-29',temp=async fn=>{const d=mkdtempSync(join(tmpdir(),'phase15-ready-'));try{return await fn(d);}finally{rmSync(d,{recursive:true,force:true});}};
const disposition=(r,n)=>r.files.find(f=>f.name===n).state;
const dow='DJIA.csv',valid='observation_date,DJIA\n2026-12-21,100\n2026-12-22,101\n';
test('B167 shared real adapter covers all 38 browser routes; no network needed for batch',()=>{
 const {readers}=createPhase15LocalReaders({now:()=>new Date(asOf),fetcher:()=>{throw Error('offline');}});
 assert.deepEqual(Object.keys(readers).sort(),Object.keys(LOCAL_BATCH_GROUPS).sort());
 assert.ok(Object.values(readers).every(r=>r.status()==='idle'));
});
test('B167 only exact named files in selected folder, missing and nonregular distinguished',()=>temp(async d=>{
 writeFileSync(join(d,'unrelated-private.csv'),'secret');mkdirSync(join(d,dow));
 let r=await fileReadiness(d,{asOf});assert.equal(r.status,'no-files');assert.equal(r.counts.missing,41);assert.equal(disposition(r,dow),'not-regular-file');
 assert.doesNotMatch(JSON.stringify(r),/unrelated-private|secret/);assert.ok(!JSON.stringify(r).includes(d));
 // Symlink test only where permitted by the host.
 try{symlinkSync(join(d,'unrelated-private.csv'),join(d,'NASDAQCOM.csv'));}catch(e){if(!['EPERM','EACCES','ENOSYS'].includes(e.code))throw e;return;}
 r=await fileReadiness(d,{asOf});assert.equal(disposition(r,'NASDAQCOM.csv'),'not-regular-file');
}));
test('B167 real reader rejects malformed fresh edition, accepts opt-in valid edition, no values or exact claim',()=>temp(async d=>{
 writeFileSync(join(d,dow),valid);
 let r=await fileReadiness(d,{asOf});assert.equal(disposition(r,dow),'size-mismatch');assert.equal(r.openedFiles,0);
 r=await fileReadiness(d,{asOf,allowNewEditions:true});assert.equal(disposition(r,dow),'new-edition-opened');assert.equal(r.openedFiles,1);assert.equal(r.openedGroups,1);assert.doesNotMatch(JSON.stringify(r),/2026-12-21|2026-12-22|,100|,101/);
 writeFileSync(join(d,dow),'invalid');r=await fileReadiness(d,{asOf,allowNewEditions:true});assert.equal(disposition(r,dow),'reader-rejected');assert.equal(r.openedFiles,0);
}));
test('B167 fresh Nasdaq still needs fixed TXT; NQ not eligible; incomplete VIX pair not opened',()=>temp(async d=>{
 writeFileSync(join(d,'NASDAQCOM.csv'),'observation_date,NASDAQCOM\n2026-12-22,123\n');
 writeFileSync(join(d,'Yahoo_NQ_daily_20261224.csv'),'date,close\n2026-12-22,123\n');
 writeFileSync(join(d,'VIX_History.csv'),'DATE,OPEN,HIGH,LOW,CLOSE\n12/22/2026,10,12,9,11\n');
 const r=await fileReadiness(d,{asOf,allowNewEditions:true});
 assert.equal(disposition(r,'NASDAQCOM.csv'),'nasdaq-pair-required');assert.equal(disposition(r,'Yahoo_NQ_daily_20261224.csv'),'size-mismatch');assert.equal(disposition(r,'VIX_History.csv'),'pair-required');assert.equal(r.openedFiles,0);
}));
test('B167 paired valid VIX uses live parser but never exact or formal status',()=>temp(async d=>{
 writeFileSync(join(d,'VIX_History.csv'),'DATE,OPEN,HIGH,LOW,CLOSE\n12/07/2026,10,12,9,11\n12/08/2026,11,13,10,12\n');
 writeFileSync(join(d,'VIXCLS.csv'),'observation_date,VIXCLS\n2026-12-07,11\n2026-12-08,12\n');
 const r=await fileReadiness(d,{asOf});assert.equal(r.counts['pair-opened'],2);assert.equal(r.openedGroups,1);assert.match(r.warning,/수용 판정 아님/);
}));

test('B191 indicator readiness reports new editions and incomplete pairs separately, not graph or acceptance',()=>temp(async d=>{
 writeFileSync(join(d,dow),valid);
 writeFileSync(join(d,'VIX_History.csv'),'DATE,OPEN,HIGH,LOW,CLOSE\n12/07/2026,10,12,9,11\n');
 const r=await fileReadiness(d,{asOf,allowNewEditions:true}),g=id=>r.indicators.find(i=>i.id===id);
 assert.deepEqual(g('dow').newEditionOpened,[dow]);assert.equal(g('dow').hasOpenedReference,true);assert.equal(g('dow').exactOpened.length,0);
 assert.equal(g('vix').hasOpenedReference,false);assert.deepEqual(g('vix').otherNotOpened,[{name:'VIX_History.csv',state:'pair-required'},{name:'VIXCLS.csv',state:'missing'}]);
 assert.equal(r.indicatorCounts.withOpenedReference,1);assert.equal(r.indicatorCounts.listed,r.indicatorCounts.withOpenedReference+r.indicatorCounts.withoutOpenedReference);
 assert.equal(g('contracts_table').hasOpenedReference,false);assert.equal(g('contracts_band').hasOpenedReference,false);assert.match(r.warning,/장기 이력·동일 정의·필수 자료 충족을 보장하지 않음/);
}));

test('B195 both new GIW routes start idle, no base and malformed candidate cannot report ready',async()=>{
 const {readers}=createPhase15LocalReaders({now:()=>new Date(asOf),fetcher:()=>{throw Error('offline');}});
 for(const key of ['giw_nasdaq_next','giw_sox_next']){
  await readers[key].open(new Blob(['invalid']));
  assert.equal(readers[key].status(),'idle');
 }
});

test('B196 GIW worksheet fallback requires paired original and rejects invalid archive even with opt-in',()=>temp(async d=>{
 for(const symbol of ['COMP','SOX']){
  const prefix='Nasdaq_GIW_'+symbol+'_EOD_20231215_202612',n=prefix+'28.xlsx';
  writeFileSync(join(d,n),'invalid');
  const result=await fileReadiness(d,{asOf,allowNewEditions:true});
  assert.equal(disposition(result,n),'giw-base-required');
  assert.equal(result.openedFiles,0);
 }
}));
