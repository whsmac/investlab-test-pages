import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {periods,runDue,schedule} from '../scripts/phase25-report-schedule.mjs';
const now=new Date('2026-03-03T00:00:00Z');
test('KST 09:00, Tuesday and month boundary, including year change',()=>{
 assert.deepEqual(periods(new Date(+now-1)),[]);
 assert.deepEqual(periods(now).map(p=>p.from),['2026-02-23','2026-02-01']);
 assert.equal(periods(new Date('2027-01-03T00:00:00Z')).at(-1).from,'2026-12-01');
});
test('parallel runs publish exactly once, ignore future periods and reject stale files',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'report25-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const observations=['SPX','NDX'].flatMap(ticker=>Array.from({length:50},(_,i)=>({
  ticker,source_symbol:ticker==='SPX'?'^GSPC':'^NDX',date:new Date(+now-(49-i)*86400000).toISOString().slice(0,10),
  unit:'index_points',currency:'USD',price_basis:'index_close',close:i>=48?99999:100+i
 })));
 const payload={mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',generated_on:'2026-03-03',
  database_writes:0,writes_performed:0,row_count:observations.length,observations};
 const file=join(dir,'market-index-benchmarks.json');
 await writeFile(file,JSON.stringify(payload));
 const runs=await Promise.all([runDue(dir,dir,now),runDue(dir,dir,now)]);
 assert.deepEqual(runs.flat().map(r=>r.status).sort(),['created','created','exists','exists']);
 for(const name of (await readdir(dir)).filter(f=>f.endsWith('.txt'))){
  const text=await readFile(join(dir,name),'utf8');
  assert.ok(!text.includes('99999')&&text.includes('미발송')&&text.includes('Yahoo Finance'));
 }
 await assert.rejects(runDue(dir,dir,new Date('2026-03-15T02:00Z')),/오래/);
 payload.observations=observations.filter(r=>r.ticker!=='NDX'||r.date<'2026-03-02');
 payload.row_count=payload.observations.length;
 await writeFile(file,JSON.stringify(payload));
 assert.equal((await runDue(dir,dir,now))[0].status,'waiting');
});
test('timer fires repeatedly but never overlaps',async()=>{
 let count=0,busy=0,peak=0;
 await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{stop();reject(Error('timer'));},2000);
  const stop=schedule(async()=>{
   peak=Math.max(peak,++busy);
   await new Promise(r=>setTimeout(r,15));busy--;
   if(++count===2){stop();clearTimeout(timeout);resolve();}
  },3);
 });
 assert.equal(peak,1);
});
