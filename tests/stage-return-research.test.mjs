import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {validateReturnResearch} from '../src/analysis/return-research-schema.mjs';
import {TICKERS} from '../src/analysis/research-dashboard.mjs';
const baseline=JSON.parse(await readFile(new URL('../research/research-summary.json',import.meta.url),'utf8'));
test('verified published return snapshot; legacy archive is not rewritten; invalid newer archive rejected',async()=>{
 validateReturnResearch(baseline.returnResearch,baseline.observedThrough);
 const dir=await mkdtemp(path.join(tmpdir(),'research-stage-')),out=path.join(dir,'baseline.json'),old='a'.repeat(40),next='b'.repeat(40);
 try{
  const original=structuredClone(baseline),legacy={...structuredClone(baseline),sourceRun:999,modelCommit:old,historicalMetricAsOf:baseline.observedThrough,historicalMetricSourceRun:baseline.sourceRun};delete legacy.returnResearch;
  const progress={format:'INVESTLAB_SHADOW_PROGRESS_V1',latestSession:baseline.observedThrough,recordCount:1,notificationsEnabled:false,overlappingWindows:true,byTicker:Object.fromEntries(TICKERS.map(k=>[k,{recorded:1,matured:0}]))};
  const json=v=>JSON.stringify(v);
  await writeFile(out,json(original));await writeFile(path.join(dir,'research-summary.json'),json(legacy));await writeFile(path.join(dir,'monitoring.json'),json(progress));
  const invoke=()=>spawnSync(process.execPath,['scripts/stage_daily_research_summary.mjs',dir,out,next,old],{encoding:'utf8'});
  const pass=invoke();assert.equal(pass.status,0,pass.stderr);const merged=JSON.parse(await readFile(out,'utf8'));assert.deepEqual(merged.returnResearch,original.returnResearch);assert.equal(merged.shadowProgress.recordCount,1);assert.equal(JSON.parse(await readFile(path.join(dir,'research-summary.json'),'utf8')).returnResearch,undefined);
  await writeFile(out,json(original));const invalid={...legacy,modelCommit:next,returnResearch:structuredClone(original.returnResearch)};invalid.returnResearch.sourceRun=999;invalid.returnResearch.series.NDX.performance['20'].similar.mae+=1;
  await writeFile(path.join(dir,'research-summary.json'),json(invalid));assert.notEqual(invoke().status,0);assert.deepEqual(JSON.parse(await readFile(out,'utf8')),original);
 }finally{await rm(dir,{recursive:true,force:true});}
});
